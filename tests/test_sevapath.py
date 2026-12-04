"""Unit and HTTP integration tests for SevaPath."""

from __future__ import annotations

import json
import threading
import unittest
import urllib.request

from app.chat_engine import answer_chat_query
from app.data_loader import load_jurisdictions, load_services_dataset, write_client_bundle
from app.engine import recommend_services, search_services
from app.privacy import inspect_and_sanitize_text
from server import create_server

EXPECTED_SAHAYAK_IDS = {
    "pm-kisan",
    "pmuy",
    "ab-pm-jay",
    "pm-svanidhi",
    "pm-usp-csss",
    "anna-bhagya-ahara",
    "shakti-bus-travel",
    "gruha-jyothi",
    "gruha-lakshmi",
    "yuva-nidhi",
}


class TestDatasetAndTrustGrounding(unittest.TestCase):
    def test_merged_dataset_has_25_services_and_all_sahayak_schemes(self) -> None:
        dataset = load_services_dataset()
        services = dataset["services"]
        self.assertEqual(len(services), 25)
        ids = {s["id"] for s in services}
        self.assertTrue(EXPECTED_SAHAYAK_IDS.issubset(ids))

        for svc in services:
            self.assertTrue(svc.get("isDemoData"), f"{svc['id']} must be marked isDemoData")
            self.assertIn(svc.get("jurisdictionId"), {"karnataka-in", "india-central"})
            self.assertIn(svc.get("governmentLevel"), {"Central", "State — Karnataka"})
            self.assertTrue(svc.get("issuingDepartment"), f"{svc['id']} missing issuingDepartment")
            self.assertTrue(svc.get("ageIncomeRequirements"), f"{svc['id']} missing ageIncomeRequirements")
            self.assertTrue(svc.get("officialSources"), f"{svc['id']} missing officialSources")
            self.assertTrue(svc.get("lifeStages"), f"{svc['id']} missing lifeStages")
            self.assertIn(
                svc.get("verificationStatus"),
                {
                    "verified",
                    "partially_verified",
                    "needs_verification",
                    "verify_current_rules_before_public_display",
                },
            )
            for lang in ("en", "hi", "kn"):
                self.assertTrue(svc["title"].get(lang), f"{svc['id']} missing title.{lang}")
                self.assertTrue(svc["summary"].get(lang), f"{svc['id']} missing summary.{lang}")
                self.assertTrue(svc["nextAction"].get(lang), f"{svc['id']} missing nextAction.{lang}")

            for claim in svc["eligibilityClaims"]:
                src = claim.get("source", {})
                self.assertTrue(src.get("title"), f"Claim {claim['id']} missing source.title")
                self.assertTrue(src.get("url", "").startswith("https://"), f"Claim {claim['id']} invalid url")

    def test_client_bundle_generation(self) -> None:
        out = write_client_bundle()
        self.assertTrue(out.exists())
        text = out.read_text(encoding="utf-8")
        self.assertIn("window.SEVAPATH_BUNDLE", text)
        self.assertIn("pm-kisan", text)


class TestPrivacyGuardrail(unittest.TestCase):
    def test_redacts_aadhaar_and_pan_in_en_and_hi(self) -> None:
        res = inspect_and_sanitize_text("My Aadhaar is 1234 5678 9012 and PAN ABCDE1234F, need scholarship", "hi")
        self.assertTrue(res["detected"])
        self.assertIn("गोपनीयता सूचना", res["warning"])
        self.assertNotIn("1234 5678 9012", res["sanitizedText"])
        self.assertNotIn("ABCDE1234F", res["sanitizedText"])


class TestRecommendationAndFilters(unittest.TestCase):
    def test_directory_filters_for_guarantees_and_govt_level(self) -> None:
        guarantees = search_services(jurisdiction_id="karnataka-in", category="karnataka_guarantees")
        self.assertEqual(guarantees["total"], 5)

        central_only = search_services(jurisdiction_id="karnataka-in", government_level="Central")
        self.assertEqual(central_only["total"], 15)

        karnataka_only = search_services(jurisdiction_id="karnataka-in", government_level="Karnataka")
        self.assertEqual(karnataka_only["total"], 10)

    def test_farmer_and_vendor_guided_match(self) -> None:
        res = recommend_services(
            {
                "jurisdictionId": "india-central",
                "query": "I am a small farmer and street vendor looking for PM-KISAN or PM SVANidhi loan",
                "language": "en",
            }
        )
        self.assertEqual(res["status"], "matched")
        ids = [r["service"]["id"] for r in res["recommendations"]]
        self.assertIn("pm-kisan", ids)
        self.assertIn("pm-svanidhi", ids)

    def test_age_26_to_59_excludes_cds_but_keeps_upsc_cse(self) -> None:
        res = recommend_services(
            {
                "jurisdictionId": "india-central",
                "query": "I want to prepare for UPSC civil services or CDS exam",
                "profile": {"ageGroup": "26_59", "role": "job_seeker"},
                "language": "en",
            }
        )
        self.assertEqual(res["status"], "matched")
        ids = [r["service"]["id"] for r in res["recommendations"]]
        self.assertIn("upsc-cse-exam", ids)
        self.assertNotIn("upsc-cds-exam", ids)

    def test_vague_query_asks_follow_up(self) -> None:
        res = recommend_services({"jurisdictionId": "india-central", "query": "I need help", "language": "en"})
        self.assertEqual(res["status"], "needs_clarification")


class TestHTTPServerIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = create_server(host="127.0.0.1", port=0)
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()

    def test_api_endpoints_cors_and_bundle(self) -> None:
        base = f"http://127.0.0.1:{self.port}"
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

        for path in ("/", "/schemes_bundle.js", "/images/hero-civic.jpg", "/api/health", "/health"):
            with opener.open(f"{base}{path}") as resp:
                self.assertEqual(resp.status, 200)
                if path.endswith("health"):
                    self.assertEqual(resp.headers.get("Access-Control-Allow-Origin"), "*")

        with opener.open(f"{base}/api/services?jurisdiction=karnataka-in&category=karnataka_guarantees") as resp:
            self.assertEqual(resp.status, 200)
            data = json.loads(resp.read().decode("utf-8"))
            self.assertEqual(data["total"], 5)

        req = urllib.request.Request(
            f"{base}/api/recommend",
            data=json.dumps({"jurisdictionId": "karnataka-in", "query": "pm-kisan farmer"}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with opener.open(req) as resp:
            self.assertEqual(resp.status, 200)
            rec = json.loads(resp.read().decode("utf-8"))
            self.assertEqual(rec["status"], "matched")
            self.assertEqual(rec["recommendations"][0]["service"]["id"], "pm-kisan")

        chat_req = urllib.request.Request(
            f"{base}/api/chat",
            data=json.dumps({"message": "What documents do I need for Gruha Lakshmi?"}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with opener.open(chat_req) as resp:
            self.assertEqual(resp.status, 200)
            chat = json.loads(resp.read().decode("utf-8"))
            self.assertEqual(chat["status"], "ok")
            self.assertEqual(chat["intent"], "required_documents")
            self.assertEqual(chat["cards"][0]["schemeId"], "gruha-lakshmi")


class TestChatEngine(unittest.TestCase):
    def test_specific_field_lookups_and_age_match(self) -> None:
        docs_res = answer_chat_query({"message": "What documents do I need for Gruha Lakshmi?"})
        self.assertEqual(docs_res["intent"], "required_documents")
        self.assertEqual(docs_res["cards"][0]["schemeId"], "gruha-lakshmi")
        self.assertTrue(any("Ration Card" in b for b in docs_res["cards"][0]["bullets"]))

        elig_res = answer_chat_query({"message": "Am I eligible for PM-KISAN?"})
        self.assertEqual(elig_res["intent"], "eligibility")
        self.assertEqual(elig_res["cards"][0]["schemeId"], "pm-kisan")

        senior_health = answer_chat_query({"message": "I am 72 years old, is there any health scheme?"})
        ids = [c["schemeId"] for c in senior_health["cards"]]
        self.assertIn("ab-pm-jay", ids)

        bus_res = answer_chat_query({"message": "Free bus for women in Karnataka"})
        self.assertEqual(bus_res["cards"][0]["schemeId"], "shakti-bus-travel")

        yn_res = answer_chat_query({"message": "How to apply for Yuva Nidhi?"})
        self.assertEqual(yn_res["intent"], "application_process")
        self.assertEqual(yn_res["cards"][0]["schemeId"], "yuva-nidhi")

    def test_follow_up_context_resolution(self) -> None:
        follow = answer_chat_query(
            {"message": "what is the official website for it?", "lastSchemeId": "pm-kisan"}
        )
        self.assertEqual(follow["status"], "ok")
        self.assertEqual(follow["intent"], "official_sources")
        self.assertEqual(follow["cards"][0]["schemeId"], "pm-kisan")
        self.assertEqual(follow["cards"][0]["officialSources"][0]["url"], "https://pmkisan.gov.in")

    def test_unknown_scheme_returns_honest_fallback(self) -> None:
        res = answer_chat_query({"message": "Tell me about Mars Colonization Grant"})
        self.assertEqual(res["status"], "not_found")
        self.assertEqual(res["cards"], [])
        self.assertGreaterEqual(len(res["fallbackLinks"]), 2)

    def test_sensitive_id_redaction_in_chat(self) -> None:
        res = answer_chat_query(
            {"message": "My Aadhaar is 1234 5678 9012, what documents for Gruha Lakshmi?"}
        )
        self.assertIsNotNone(res["privacyWarning"])
        self.assertEqual(res["cards"][0]["schemeId"], "gruha-lakshmi")
        self.assertNotIn("1234 5678 9012", json.dumps(res))


if __name__ == "__main__":
    unittest.main()
