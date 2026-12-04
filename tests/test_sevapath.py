"""Unit and HTTP integration tests for SevaPath."""

from __future__ import annotations

import json
import threading
import unittest
import urllib.request

from app.data_loader import load_jurisdictions, load_services_dataset
from app.engine import recommend_services, search_services
from app.privacy import inspect_and_sanitize_text
from server import create_server


class TestDatasetAndTrustGrounding(unittest.TestCase):
    def test_every_service_has_complete_source_grounding_and_trilingual_copy(self) -> None:
        dataset = load_services_dataset()
        self.assertTrue(dataset["datasetNotice"].get("isDemoData"))
        services = dataset["services"]
        self.assertEqual(len(services), 20)

        for svc in services:
            self.assertTrue(svc.get("isDemoData"), f"{svc['id']} must be marked isDemoData")
            self.assertIn(svc.get("jurisdictionId"), {"karnataka-in", "india-central"})
            self.assertTrue(svc.get("lifeStages"), f"{svc['id']} missing lifeStages")
            self.assertIn(
                svc.get("verificationStatus"),
                {"verified", "partially_verified", "needs_verification"},
            )
            for lang in ("en", "hi", "kn"):
                self.assertTrue(svc["title"].get(lang), f"{svc['id']} missing title.{lang}")
                self.assertTrue(svc["summary"].get(lang), f"{svc['id']} missing summary.{lang}")
                self.assertTrue(svc["nextAction"].get(lang), f"{svc['id']} missing nextAction.{lang}")

            self.assertTrue(svc.get("officialLinks"), f"{svc['id']} missing officialLinks")
            self.assertTrue(svc.get("eligibilityClaims"), f"{svc['id']} missing eligibilityClaims")
            self.assertTrue(svc.get("documents"), f"{svc['id']} missing documents")
            self.assertTrue(svc.get("applicationSteps"), f"{svc['id']} missing applicationSteps")

            for claim in svc["eligibilityClaims"]:
                src = claim.get("source", {})
                self.assertTrue(src.get("title"), f"Claim {claim['id']} missing source.title")
                self.assertTrue(src.get("organization"), f"Claim {claim['id']} missing source.organization")
                self.assertTrue(src.get("url", "").startswith("https://"), f"Claim {claim['id']} invalid url")
                self.assertTrue(src.get("lastVerified"), f"Claim {claim['id']} missing lastVerified")

    def test_jurisdictions_include_central_karnataka_and_unsupported(self) -> None:
        jurisdictions = load_jurisdictions()
        ids = {j["id"]: j["status"] for j in jurisdictions}
        self.assertEqual(ids.get("india-central"), "pilot_active")
        self.assertEqual(ids.get("karnataka-in"), "pilot_active")
        self.assertEqual(ids.get("other-region"), "unsupported_demo")


class TestPrivacyGuardrail(unittest.TestCase):
    def test_redacts_aadhaar_and_pan_in_en_and_hi(self) -> None:
        res = inspect_and_sanitize_text("My Aadhaar is 1234 5678 9012 and PAN ABCDE1234F, need scholarship", "hi")
        self.assertTrue(res["detected"])
        self.assertIn("गोपनीयता सूचना", res["warning"])
        self.assertNotIn("1234 5678 9012", res["sanitizedText"])
        self.assertNotIn("ABCDE1234F", res["sanitizedText"])

    def test_clean_query_passes_without_warning(self) -> None:
        res = inspect_and_sanitize_text("I am a college student looking for a scholarship in Karnataka.")
        self.assertFalse(res["detected"])
        self.assertIsNone(res["warning"])


class TestRecommendationEngine(unittest.TestCase):
    def test_vague_query_asks_follow_up_instead_of_guessing(self) -> None:
        res = recommend_services({"jurisdictionId": "india-central", "query": "I need help", "language": "en"})
        self.assertEqual(res["status"], "needs_clarification")
        self.assertGreaterEqual(len(res["followUpQuestions"]), 1)

    def test_central_india_excludes_karnataka_state_schemes(self) -> None:
        res = search_services(jurisdiction_id="india-central")
        ids = {s["id"] for s in res["services"]}
        self.assertIn("pulse-polio-uwin", ids)
        self.assertIn("upsc-cds-exam", ids)
        self.assertNotIn("gruha-lakshmi", ids)

    def test_early_childhood_matches_polio_and_sukanya(self) -> None:
        res = recommend_services(
            {
                "jurisdictionId": "india-central",
                "query": "My 2-year-old daughter needs polio drops, Baal Aadhaar, and Sukanya Samriddhi",
                "profile": {"ageGroup": "0_5", "role": "parent_child"},
                "language": "hi",
            }
        )
        self.assertEqual(res["status"], "matched")
        ids = [r["service"]["id"] for r in res["recommendations"]]
        self.assertIn("pulse-polio-uwin", ids)
        self.assertIn("sukanya-samriddhi", ids)
        self.assertIn("baal-aadhaar-mbu", ids)
        self.assertNotIn("upsc-cds-exam", ids)

    def test_age_18_to_25_matches_cds_and_driving_licence(self) -> None:
        res = recommend_services(
            {
                "jurisdictionId": "india-central",
                "query": "I am 22 looking for UPSC CDS defence exam and driving licence",
                "profile": {"ageGroup": "18_25"},
                "language": "en",
            }
        )
        self.assertEqual(res["status"], "matched")
        ids = [r["service"]["id"] for r in res["recommendations"]]
        self.assertIn("upsc-cds-exam", ids)
        self.assertIn("parivahan-driving-licence", ids)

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

    def test_unsupported_jurisdiction_blocked_cleanly(self) -> None:
        res = recommend_services({"jurisdictionId": "other-region", "query": "college scholarship"})
        self.assertEqual(res["status"], "unsupported_jurisdiction")
        self.assertEqual(res["recommendations"], [])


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

    def test_api_endpoints_and_original_images(self) -> None:
        base = f"http://127.0.0.1:{self.port}"

        for path in ("/", "/images/hero-civic.jpg", "/images/civic-milestones.jpg", "/api/health"):
            with urllib.request.urlopen(f"{base}{path}") as resp:
                self.assertEqual(resp.status, 200)

        with urllib.request.urlopen(f"{base}/api/services?jurisdiction=india-central&lifeStage=0_5") as resp:
            self.assertEqual(resp.status, 200)
            data = json.loads(resp.read().decode("utf-8"))
            self.assertEqual(data["total"], 3)

        req = urllib.request.Request(
            f"{base}/api/recommend",
            data=json.dumps({"jurisdictionId": "karnataka-in", "query": "unemployed graduate support"}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req) as resp:
            self.assertEqual(resp.status, 200)
            rec = json.loads(resp.read().decode("utf-8"))
            self.assertEqual(rec["status"], "matched")
            self.assertEqual(rec["recommendations"][0]["service"]["id"], "yuva-nidhi")


if __name__ == "__main__":
    unittest.main()
