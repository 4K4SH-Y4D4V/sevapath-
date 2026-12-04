"""Load, merge, and normalize SevaPath jurisdiction, service, and Sahayak datasets."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
STATIC_DIR = Path(__file__).resolve().parent.parent / "static"


def load_jurisdictions(data_dir: Path = DATA_DIR) -> list[dict[str, Any]]:
    path = data_dir / "jurisdictions.json"
    with path.open("r", encoding="utf-8") as fh:
        payload = json.load(fh)
    return payload.get("jurisdictions", [])


def _normalize_existing_service(svc: dict[str, Any]) -> dict[str, Any]:
    """Ensure every service record exposes unified detail-view and Sahayak fields."""
    svc = dict(svc)
    j_id = svc.get("jurisdictionId", "india-central")
    if "governmentLevel" not in svc:
        svc["governmentLevel"] = "Central" if j_id == "india-central" else "State — Karnataka"

    if "issuingDepartment" not in svc:
        orgs = [lnk.get("organization") for lnk in svc.get("officialLinks", []) if lnk.get("organization")]
        svc["issuingDepartment"] = orgs[0] if orgs else (
            "Government of India" if j_id == "india-central" else "Government of Karnataka"
        )

    if "ageIncomeRequirements" not in svc:
        rules = svc.get("matchingRules", {})
        age_min = rules.get("ageMin", 0)
        age_max = rules.get("ageMax", 120)
        age_str = f"Ages {age_min}–{age_max}+" if age_max >= 100 else f"Ages {age_min}–{age_max} years"
        svc["ageIncomeRequirements"] = {
            "en": f"{age_str}; check scheme-specific income/category rules on the official portal.",
            "hi": f"आयु {age_min}–{age_max} वर्ष; आय व श्रेणी नियम आधिकारिक पोर्टल पर जांचें।",
            "kn": f"ವಯಸ್ಸು {age_min}–{age_max} ವರ್ಷ; ಆದಾಯ ಮತ್ತು ವರ್ಗ ನಿಯಮಗಳನ್ನು ಅಧಿಕೃತ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.",
        }

    if "officialSources" not in svc:
        svc["officialSources"] = [
            {
                "title": (lnk.get("label", {}).get("en") if isinstance(lnk.get("label"), dict) else lnk.get("label", "")),
                "url": lnk.get("url", ""),
                "organization": lnk.get("organization", svc["issuingDepartment"]),
            }
            for lnk in svc.get("officialLinks", [])
        ]

    return svc


def _convert_sahayak_scheme(item: dict[str, Any], last_verified: str) -> dict[str, Any]:
    """Convert a sahayak_schemes.json record into the unified SevaPath schema."""
    sid = item["scheme_id"]
    j_id = item.get("jurisdiction_id", "india-central")
    dept = item.get("issuing_department", "Government of India")
    sources = item.get("official_sources", [])
    primary_url = sources[0]["url"] if sources else "https://www.myscheme.gov.in"
    primary_title = sources[0]["title"] if sources else item["scheme_name"]

    title_obj = {
        "en": item["scheme_name"],
        "hi": item.get("scheme_name_hi", item["scheme_name"]),
        "kn": item.get("scheme_name_kn", item["scheme_name"]),
    }
    overview_obj = {
        "en": item["overview"],
        "hi": item.get("overview_hi", item["overview"]),
        "kn": item.get("overview_kn", item["overview"]),
    }
    benefits_obj = {
        "en": item["benefits"],
        "hi": item.get("benefits_hi", item["benefits"]),
        "kn": item.get("benefits_kn", item["benefits"]),
    }

    claims = [
        {
            "id": f"{sid}-c{idx+1}",
            "claim": {"en": crit, "hi": crit, "kn": crit},
            "verificationStatus": "needs_verification"
            if item.get("verification_status") == "verify_current_rules_before_public_display"
            else "verified",
            "source": {
                "title": primary_title,
                "organization": dept,
                "url": primary_url,
                "lastVerified": last_verified,
                "sourceLanguage": "en",
            },
        }
        for idx, crit in enumerate(item.get("eligibility_criteria", []))
    ]

    docs = [
        {
            "id": f"{sid}-d{idx+1}",
            "name": {"en": doc, "hi": doc, "kn": doc},
            "notes": {"en": "", "hi": "", "kn": ""},
            "required": True,
            "verificationStatus": "verified",
            "source": {
                "title": primary_title,
                "organization": dept,
                "url": primary_url,
                "lastVerified": last_verified,
                "sourceLanguage": "en",
            },
        }
        for idx, doc in enumerate(item.get("required_documents", []))
    ]

    steps = [
        {
            "stepNumber": idx + 1,
            "instruction": {"en": step, "hi": step, "kn": step},
            "source": {
                "title": primary_title,
                "organization": dept,
                "url": primary_url,
                "lastVerified": last_verified,
                "sourceLanguage": "en",
            },
        }
        for idx, step in enumerate(item.get("application_process", []))
    ]

    official_links = [
        {
            "label": {"en": src["title"], "hi": src["title"], "kn": src["title"]},
            "url": src["url"],
            "organization": src.get("organization", dept),
            "isPrimary": idx == 0,
        }
        for idx, src in enumerate(sources)
    ]

    return {
        "id": sid,
        "jurisdictionId": j_id,
        "governmentLevel": item.get("government_level", "Central"),
        "issuingDepartment": dept,
        "isDemoData": True,
        "isSahayakMerged": True,
        "category": item.get("category", "general"),
        "lifeStages": item.get("life_stages", ["18_25", "26_59"]),
        "verificationStatus": item.get("verification_status", "verify_current_rules_before_public_display"),
        "lastVerified": last_verified,
        "translatedFrom": "en",
        "title": title_obj,
        "summary": overview_obj,
        "benefitHighlight": benefits_obj,
        "ageIncomeRequirements": {
            "en": item.get("age_income_requirements", ""),
            "hi": item.get("age_income_requirements", ""),
            "kn": item.get("age_income_requirements", ""),
        },
        "eligibilityClaims": claims,
        "documents": docs,
        "feeInfo": {
            "text": {
                "en": "Check official portal for any centre/service fee rules.",
                "hi": "किसी भी सेवा शुल्क नियम के लिए आधिकारिक पोर्टल देखें।",
                "kn": "ಸೇವಾ ಶುಲ್ಕ ನಿಯಮಗಳಿಗೆ ಅಧಿಕೃತ ಪೋರ್ಟಲ್ ನೋಡಿ.",
            },
            "verificationStatus": "needs_verification",
            "source": {
                "title": primary_title,
                "organization": dept,
                "url": primary_url,
                "lastVerified": last_verified,
                "sourceLanguage": "en",
            },
        },
        "deadlineInfo": {
            "text": {
                "en": "Verify active registration windows and latest guidelines on the official portal.",
                "hi": "आधिकारिक पोर्टल पर सक्रिय पंजीकरण तिथि व नवीनतम नियम सत्यापित करें।",
                "kn": "ಅಧಿಕೃತ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಪ್ರಸ್ತುತ ನೋಂದಣಿ ದಿನಾಂಕಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.",
            },
            "verificationStatus": "needs_verification",
            "source": {
                "title": primary_title,
                "organization": dept,
                "url": primary_url,
                "lastVerified": last_verified,
                "sourceLanguage": "en",
            },
        },
        "applicationSteps": steps,
        "nextAction": {
            "en": f"Gather the required documents above and visit {primary_url} to verify current eligibility and apply.",
            "hi": f"ऊपर दिए आवश्यक दस्तावेज़ तैयार रखें और {primary_url} पर वर्तमान पात्रता जांचकर आवेदन करें।",
            "kn": f"ಅಗತ್ಯ ದಾಖಲೆಗಳನ್ನು ಸಿದ್ಧಪಡಿಸಿಕೊಂಡು {primary_url} ನಲ್ಲಿ ಅರ್ಹತೆ ಪರಿಶೀಲಿಸಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.",
        },
        "officialLinks": official_links,
        "officialSources": sources,
        "uncertainties": [
            {
                "en": "Verify current rules, income caps, and portal circulars before public reliance or application submission.",
                "hi": "आवेदन से पहले आधिकारिक पोर्टल पर वर्तमान नियम व आय सीमा की पुष्टि अवश्य करें।",
                "kn": "ಅರ್ಜಿ ಸಲ್ಲಿಸುವ ಮೊದಲು ಅಧಿಕೃತ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಪ್ರಸ್ತುತ ನಿಯಮಗಳನ್ನು ದೃಢಪಡಿಸಿಕೊಳ್ಳಿ.",
            }
        ],
        "prerequisiteServiceIds": [],
        "matchingRules": {
            "tags": item.get("tags", []),
            "targetGroups": ["general_resident"],
            "genderHint": "women" if item.get("category") == "women_family" else "any",
            "ageMin": 18,
            "ageMax": 120,
        },
    }


def load_services_dataset(data_dir: Path = DATA_DIR) -> dict[str, Any]:
    services_by_id: dict[str, dict[str, Any]] = {}
    notices: list[dict[str, Any]] = []

    for filename in ("services.json", "central_services.json"):
        path = data_dir / filename
        if not path.exists():
            continue
        with path.open("r", encoding="utf-8") as fh:
            payload = json.load(fh)
        if payload.get("datasetNotice"):
            notices.append(payload["datasetNotice"])
        for svc in payload.get("services", []):
            norm = _normalize_existing_service(svc)
            services_by_id[norm["id"]] = norm

    # Merge sahayak_schemes.json without losing existing detailed bilingual records
    sahayak_path = data_dir / "sahayak_schemes.json"
    if sahayak_path.exists():
        with sahayak_path.open("r", encoding="utf-8") as fh:
            sahayak = json.load(fh)
        last_verified = sahayak.get("last_verified", "2026-12-04")
        for item in sahayak.get("schemes", []):
            sid = item["scheme_id"]
            if sid in services_by_id:
                existing = services_by_id[sid]
                existing["issuingDepartment"] = item.get("issuing_department", existing.get("issuingDepartment"))
                existing["governmentLevel"] = item.get("government_level", existing.get("governmentLevel"))
                existing["isSahayakMerged"] = True
                if item.get("age_income_requirements"):
                    existing["ageIncomeRequirements"] = {
                        "en": item["age_income_requirements"],
                        "hi": existing["ageIncomeRequirements"].get("hi", item["age_income_requirements"]),
                        "kn": existing["ageIncomeRequirements"].get("kn", item["age_income_requirements"]),
                    }
                if item.get("official_sources"):
                    existing["officialSources"] = item["official_sources"]
                if item.get("verification_status") == "verify_current_rules_before_public_display":
                    existing["verificationStatus"] = "verify_current_rules_before_public_display"
            else:
                services_by_id[sid] = _convert_sahayak_scheme(item, last_verified)

    return {
        "datasetNotice": notices[0] if notices else {"isDemoData": True},
        "services": list(services_by_id.values()),
    }


def get_service_by_id(service_id: str, data_dir: Path = DATA_DIR) -> dict[str, Any] | None:
    dataset = load_services_dataset(data_dir)
    for service in dataset["services"]:
        if service.get("id") == service_id:
            return service
    return None


def write_client_bundle(data_dir: Path = DATA_DIR, static_dir: Path = STATIC_DIR) -> Path:
    """Generate static/schemes_bundle.js so the frontend runs 100% resiliently offline."""
    bundle = {
        "jurisdictions": load_jurisdictions(data_dir),
        **load_services_dataset(data_dir),
    }
    out_path = static_dir / "schemes_bundle.js"
    js_content = (
        "/* Auto-generated offline/fallback bundle synced with data/*.json */\n"
        f"window.SEVAPATH_BUNDLE = {json.dumps(bundle, ensure_ascii=False)};\n"
    )
    out_path.write_text(js_content, encoding="utf-8")
    return out_path
