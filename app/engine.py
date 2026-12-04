"""Deterministic, source-grounded recommendation and directory engine for SevaPath."""

from __future__ import annotations

import re
from typing import Any

from app.data_loader import load_jurisdictions, load_services_dataset
from app.privacy import inspect_and_sanitize_text

GENERIC_TOKENS = {
    "i", "me", "my", "we", "our", "am", "is", "are", "was", "in", "on", "at", "for", "to",
    "of", "and", "or", "the", "a", "an", "need", "want", "looking", "help", "support",
    "scheme", "schemes", "service", "services", "benefit", "benefits", "government",
    "karnataka", "bengaluru", "bangalore", "mysuru", "mysore", "india", "please", "tell",
    "find", "apply", "eligible", "eligibility", "money", "financial", "assistance", "info",
    "information", "can", "get", "check", "some", "any", "live", "living", "stay", "family",
}

ROLE_TO_CATEGORIES = {
    "parent_child": ["early_childhood", "civic_documents"],
    "student": ["education", "civic_documents", "youth_employment"],
    "woman_head": ["women_family", "food_security", "utilities"],
    "senior": ["senior_pension", "healthcare"],
    "job_seeker": ["youth_employment"],
    "farmer_vendor": ["agriculture_farmers", "utilities", "food_security"],
    "person_with_disability": ["disability", "civic_documents"],
    "tenant": ["utilities"],
}

SITUATION_TO_CATEGORIES = {
    "early_childhood": ["early_childhood"],
    "women_family": ["women_family"],
    "education": ["education", "civic_documents"],
    "agriculture_farmers": ["agriculture_farmers"],
    "senior_pension": ["senior_pension"],
    "healthcare": ["healthcare"],
    "utilities": ["utilities"],
    "youth_employment": ["youth_employment"],
    "food_security": ["food_security"],
    "disability": ["disability", "civic_documents"],
    "civic_documents": ["civic_documents"],
}

AGE_BAND_BOUNDS = {
    "0_5": (0, 5),
    "6_17": (6, 17),
    "under_18": (0, 17),
    "18_25": (18, 25),
    "26_59": (26, 59),
    "60_64": (60, 64),
    "60_plus": (60, 120),
    "65_plus": (65, 120),
}

AGE_BAND_STAGE_MAP = {
    "0_5": "0_5",
    "6_17": "6_17",
    "under_18": "6_17",
    "18_25": "18_25",
    "26_59": "26_59",
    "60_64": "60_plus",
    "60_plus": "60_plus",
    "65_plus": "60_plus",
}


def _tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", text.lower())


def _bilingual(value: dict[str, str] | str, lang: str) -> str:
    if isinstance(value, dict):
        return value.get(lang) or value.get("en") or ""
    return str(value)


def _allowed_jurisdictions(jurisdiction: dict[str, Any] | None, jurisdiction_id: str) -> set[str]:
    if not jurisdiction:
        return {jurisdiction_id}
    included = jurisdiction.get("includeJurisdictions")
    if isinstance(included, list):
        return set(included)
    return {jurisdiction_id}


def search_services(
    jurisdiction_id: str = "karnataka-in",
    query: str = "",
    category: str = "",
    verification_status: str = "",
    life_stage: str = "",
    government_level: str = "",
) -> dict[str, Any]:
    """Filter services for the searchable service directory."""
    jurisdictions = load_jurisdictions()
    jurisdiction = next((j for j in jurisdictions if j["id"] == jurisdiction_id), None)
    dataset = load_services_dataset()

    allowed = _allowed_jurisdictions(jurisdiction, jurisdiction_id)
    services = [s for s in dataset["services"] if s.get("jurisdictionId") in allowed]

    q_clean = inspect_and_sanitize_text(query).get("sanitizedText", "").strip().lower()
    tokens = [t for t in _tokenize(q_clean) if t not in {"the", "a", "an", "for", "and", "of", "in"}]

    filtered: list[dict[str, Any]] = []
    for svc in services:
        if category and category != "all":
            if category == "karnataka_guarantees":
                if svc.get("id") not in {"gruha-lakshmi", "gruha-jyothi", "shakti-bus-travel", "yuva-nidhi", "anna-bhagya-ahara"}:
                    continue
            elif svc.get("category") != category:
                continue
        if verification_status and verification_status != "all":
            if verification_status == "needs_verification":
                if svc.get("verificationStatus") not in {"needs_verification", "verify_current_rules_before_public_display"}:
                    continue
            elif svc.get("verificationStatus") != verification_status:
                continue
        if life_stage and life_stage != "all" and life_stage not in svc.get("lifeStages", []):
            continue
        if government_level and government_level != "all":
            if government_level == "Central" and svc.get("governmentLevel") != "Central":
                continue
            if government_level == "Karnataka" and svc.get("governmentLevel") == "Central":
                continue

        if tokens:
            searchable = " ".join(
                [
                    svc.get("title", {}).get("en", ""),
                    svc.get("title", {}).get("hi", ""),
                    svc.get("title", {}).get("kn", ""),
                    svc.get("summary", {}).get("en", ""),
                    svc.get("benefitHighlight", {}).get("en", ""),
                    svc.get("issuingDepartment", ""),
                    " ".join(svc.get("matchingRules", {}).get("tags", [])),
                ]
            ).lower()
            if not any(tok in searchable for tok in tokens):
                continue

        filtered.append(svc)

    return {
        "jurisdiction": jurisdiction,
        "datasetNotice": dataset["datasetNotice"],
        "total": len(filtered),
        "services": filtered,
    }


def _build_clarification_response(
    reason_key: str,
    lang: str,
    privacy_check: dict[str, Any],
    jurisdiction: dict[str, Any],
) -> dict[str, Any]:
    if reason_key == "ambiguous_pension":
        questions = [
            {
                "id": "pension_type",
                "prompt": {
                    "en": "Which pension or monthly support situation fits best?",
                    "hi": "आपके लिए कौन सी पेंशन या मासिक सहायता स्थिति सबसे उपयुक्त है?",
                    "kn": "ಯಾವ ಪಿಂಚಣಿ ಅಥವಾ ಮಾಸಿಕ ನೆರವಿನ ಪರಿಸ್ಥಿತಿ ನಿಮಗೆ ಅನ್ವಯಿಸುತ್ತದೆ?",
                },
                "options": [
                    {
                        "label": {
                            "en": "Senior citizen aged 65+ (Sandhya Suraksha)",
                            "hi": "65+ वर्ष के वरिष्ठ नागरिक (संध्या सुरक्षा)",
                            "kn": "65+ ವಯಸ್ಸಿನ ಹಿರಿಯ ನಾಗರಿಕರು (ಸಂಧ್ಯಾ ಸುರಕ್ಷಾ)",
                        },
                        "situation": "senior_pension",
                        "role": "senior",
                        "ageGroup": "65_plus",
                    },
                    {
                        "label": {
                            "en": "Retirement savings for age 18–40 (Atal Pension / PM-SYM)",
                            "hi": "18–40 वर्ष के लिए पेंशन बचत (अटल पेंशन / PM-SYM)",
                            "kn": "18–40 ವಯಸ್ಸಿನವರಿಗೆ ಪಿಂಚಣಿ (ಅಟಲ್ ಪಿಂಚಣಿ / PM-SYM)",
                        },
                        "situation": "senior_pension",
                        "ageGroup": "26_59",
                    },
                    {
                        "label": {
                            "en": "Person with a certified disability",
                            "hi": "प्रमाणित दिव्यांग व्यक्ति",
                            "kn": "ಪ್ರಮಾಣೀಕೃತ ಅಂಗವೈಕಲ್ಯ ಹೊಂದಿರುವವರು",
                        },
                        "situation": "disability",
                        "role": "person_with_disability",
                    },
                    {
                        "label": {
                            "en": "Woman head of household (Gruha Lakshmi)",
                            "hi": "परिवार की महिला मुखिया (गृह लक्ष्मी)",
                            "kn": "ಕುಟುಂಬದ ಮುಖ್ಯಸ್ಥೆ ಮಹಿಳೆ (ಗೃಹ ಲಕ್ಷ್ಮಿ)",
                        },
                        "situation": "women_family",
                        "role": "woman_head",
                    },
                ],
            }
        ]
        message = {
            "en": "You mentioned pension or monthly support, which maps to different schemes by age and role. Please choose one option below so we do not guess.",
            "hi": "आपने पेंशन या मासिक सहायता का उल्लेख किया है, जो आयु और स्थिति के अनुसार अलग-अलग योजनाओं से जुड़ी है। कृपया नीचे एक विकल्प चुनें।",
            "kn": "ನೀವು ಪಿಂಚಣಿ ಅಥವಾ ಆರ್ಥಿಕ ನೆರವು ಎಂದು ತಿಳಿಸಿದ್ದೀರಿ. ತಪ್ಪಾಗಿ ಊಹಿಸುವುದನ್ನು ತಪ್ಪಿಸಲು ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಒಂದು ಆಯ್ಕೆಯನ್ನು ಆರಿಸಿ.",
        }
    else:
        questions = [
            {
                "id": "life_situation",
                "prompt": {
                    "en": "Which age group or support area fits your situation?",
                    "hi": "आपकी स्थिति किस आयु वर्ग या सहायता क्षेत्र से जुड़ी है?",
                    "kn": "ನಿಮ್ಮ ಪರಿಸ್ಥಿತಿಗೆ ಯಾವ ವಯೋಮಾನ ಅಥವಾ ಸೇವಾ ವಿಭಾಗ ಸರಿಹೊಂದುತ್ತದೆ?",
                },
                "options": [
                    {
                        "label": {
                            "en": "Early childhood (0–5 yrs: Polio, U-WIN, Baal Aadhaar, Sukanya)",
                            "hi": "प्रारंभिक बचपन (0–5 वर्ष: पोलियो, बाल आधार, सुकन्या)",
                            "kn": "ಬಾಲ್ಯ (0–5 ವರ್ಷ: ಪೋಲಿಯೋ, ಬಾಲ್ ಆಧಾರ್, ಸುಕನ್ಯಾ)",
                        },
                        "situation": "early_childhood",
                        "role": "parent_child",
                        "ageGroup": "0_5",
                    },
                    {
                        "label": {
                            "en": "Youth & 18+ IDs (Age 10–20: Biometric update, PAN, Driving Licence, Scholarship)",
                            "hi": "किशोर व 18+ पहचान पत्र (10–20 वर्ष: आधार अपडेट, पैन, ड्राइविंग लाइसेंस, छात्रवृत्ति)",
                            "kn": "ಯುವಜನ ಮತ್ತು 18+ ಗುರುತು (ಆಧಾರ್ ನವೀಕರಣ, ಪ್ಯಾನ್, ಡಿಎಲ್, ವಿದ್ಯಾರ್ಥಿವೇತನ)",
                        },
                        "situation": "civic_documents",
                        "ageGroup": "18_25",
                    },
                    {
                        "label": {
                            "en": "Central govt jobs & exams (CDS 19–25, UPSC CSE, SSC)",
                            "hi": "केंद्र सरकारी नौकरी व परीक्षाएं (CDS 19–25, UPSC CSE, SSC)",
                            "kn": "ಕೇಂದ್ರ ಸರ್ಕಾರಿ ಉದ್ಯೋಗ ಪರೀಕ್ಷೆಗಳು (CDS, UPSC, SSC)",
                        },
                        "situation": "youth_employment",
                        "role": "job_seeker",
                        "ageGroup": "18_25",
                    },
                    {
                        "label": {
                            "en": "Women, household, electricity or ration support",
                            "hi": "महिला, परिवार, बिजली या राशन सहायता",
                            "kn": "ಮಹಿಳೆ, ಕುಟುಂಬ, ವಿದ್ಯುತ್ ಅಥವಾ ಪಡಿತರ ನೆರವು",
                        },
                        "situation": "women_family",
                        "role": "woman_head",
                    },
                    {
                        "label": {
                            "en": "Senior citizen pension (65+) or hospital coverage",
                            "hi": "वरिष्ठ नागरिक पेंशन (65+) या अस्पताल उपचार सहायता",
                            "kn": "ಹಿರಿಯ ನಾಗರಿಕರ ಪಿಂಚಣಿ (65+) ಅಥವಾ ಆಸ್ಪತ್ರೆ ರಕ್ಷಣೆ",
                        },
                        "situation": "senior_pension",
                        "role": "senior",
                        "ageGroup": "65_plus",
                    },
                ],
            }
        ]
        message = {
            "en": "We need a little more context before recommending services. Pick an age milestone or describe who needs support.",
            "hi": "सेवाएं सुझाने से पहले हमें थोड़ा और संदर्भ चाहिए। कृपया नीचे एक आयु वर्ग चुनें या बताएं कि किसे सहायता चाहिए।",
            "kn": "ಸೂಕ್ತ ಸೇವೆಗಳನ್ನು ಶಿಫಾರಸು ಮಾಡುವ ಮೊದಲು ನಮಗೆ ಸ್ವಲ್ಪ ಹೆಚ್ಚಿನ ಮಾಹಿತಿ ಬೇಕಾಗುತ್ತದೆ. ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಆಯ್ಕೆಯನ್ನು ಆರಿಸಿ.",
        }

    return {
        "status": "needs_clarification",
        "mode": "deterministic_demo",
        "jurisdiction": jurisdiction,
        "privacyWarning": privacy_check["warning"],
        "sanitizedQuery": privacy_check["sanitizedText"],
        "message": _bilingual(message, lang),
        "followUpQuestions": questions,
        "recommendations": [],
    }


def _age_compatible(svc: dict[str, Any], age_group: str) -> int:
    """Return +4 if age aligns cleanly, -12 if strictly out of age range, else 0."""
    if not age_group or age_group not in AGE_BAND_BOUNDS:
        return 0
    user_min, user_max = AGE_BAND_BOUNDS[age_group]
    rules = svc.get("matchingRules", {})
    svc_min = int(rules.get("ageMin", 0))
    svc_max = int(rules.get("ageMax", 120))

    # Check interval overlap between user's age band and service's age range
    if user_max < svc_min or user_min > svc_max:
        return -12
    stage = AGE_BAND_STAGE_MAP.get(age_group)
    if stage and stage in svc.get("lifeStages", []):
        return 4
    return 1


def recommend_services(payload: dict[str, Any]) -> dict[str, Any]:
    """Evaluate intake context and return grounded, cited recommendations or follow-up questions."""
    lang = payload.get("language", "en")
    if lang not in {"en", "hi", "kn"}:
        lang = "en"

    jurisdiction_id = payload.get("jurisdictionId", "karnataka-in")
    jurisdictions = load_jurisdictions()
    jurisdiction = next((j for j in jurisdictions if j["id"] == jurisdiction_id), None)

    raw_query = str(payload.get("query") or "")
    privacy_check = inspect_and_sanitize_text(raw_query, language=lang)
    clean_query = privacy_check["sanitizedText"]

    if not jurisdiction or jurisdiction.get("status") != "pilot_active":
        fallback = jurisdiction or {
            "id": jurisdiction_id,
            "name": {"en": "Other Region", "hi": "अन्य क्षेत्र", "kn": "ಇತರ ಪ್ರದೇಶ"},
            "status": "unsupported_demo",
        }
        msg_map = {
            "en": "SevaPath currently covers All-India Central services and Karnataka State services. We do not apply Karnataka schemes to other states; switch to 'All India' or check myScheme.",
            "hi": "सेवापथ अभी अखिल भारतीय केंद्रीय सेवाओं और कर्नाटक राज्य की सेवाओं को कवर करता है। अन्य राज्यों के लिए 'अखिल भारतीय' चुनें या myScheme देखें।",
            "kn": "ಸೇವಾಪಥ್ ಪ್ರಸ್ತುತ ಅಖಿಲ ಭಾರತ ಮತ್ತು ಕರ್ನಾಟಕ ರಾಜ್ಯ ಸೇವೆಗಳನ್ನು ಮಾತ್ರ ಒಳಗೊಂಡಿದೆ. ಇತರ ರಾಜ್ಯಗಳಿಗಾಗಿ 'ಅಖಿಲ ಭಾರತ' ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ myScheme ನೋಡಿ.",
        }
        return {
            "status": "unsupported_jurisdiction",
            "mode": "deterministic_demo",
            "jurisdiction": fallback,
            "privacyWarning": privacy_check["warning"],
            "sanitizedQuery": clean_query,
            "message": msg_map[lang],
            "recommendations": [],
        }

    situations: list[str] = [str(s) for s in (payload.get("situations") or []) if s]
    profile: dict[str, str] = payload.get("profile") or {}
    age_group = str(profile.get("ageGroup") or "")
    household_type = str(profile.get("householdType") or "")
    role = str(profile.get("role") or "")

    query_tokens = _tokenize(clean_query)
    meaningful_tokens = [t for t in query_tokens if t not in GENERIC_TOKENS and not t.startswith("redacted")]
    query_lower = clean_query.lower()

    has_profile_signal = bool(situations or role or age_group or (household_type and household_type not in {"", "unsure"}))

    if not has_profile_signal and len(meaningful_tokens) == 0:
        return _build_clarification_response("insufficient_info", lang, privacy_check, jurisdiction)

    if (
        not situations
        and not role
        and not age_group
        and meaningful_tokens
        and set(meaningful_tokens).issubset({"pension", "pensions", "allowance", "monthly", "grant"})
    ):
        return _build_clarification_response("ambiguous_pension", lang, privacy_check, jurisdiction)

    dataset = load_services_dataset()
    allowed = _allowed_jurisdictions(jurisdiction, jurisdiction_id)
    services = [s for s in dataset["services"] if s.get("jurisdictionId") in allowed]

    scored_results: list[dict[str, Any]] = []
    for svc in services:
        score = 0
        reasons: dict[str, list[str]] = {"en": [], "hi": [], "kn": []}
        missing: dict[str, list[str]] = {"en": [], "hi": [], "kn": []}

        category = svc.get("category", "")
        rules = svc.get("matchingRules", {})
        tags = [t.lower() for t in rules.get("tags", [])]
        svc_id = svc.get("id", "")

        # 1. Quick-select situation matches
        for sit in situations:
            mapped_cats = SITUATION_TO_CATEGORIES.get(sit, [sit])
            if category in mapped_cats:
                score += 6
                reasons["en"].append(f"Matches your selected focus area ({sit.replace('_', ' ')}).")
                reasons["hi"].append("आपके चुने गए सेवा क्षेत्र से मेल खाता है।")
                reasons["kn"].append("ನೀವು ಆಯ್ಕೆ ಮಾಡಿದ ಸೇವಾ ವಿಭಾಗಕ್ಕೆ ಹೊಂದಿಕೆಯಾಗುತ್ತದೆ.")

        # 2. Conversational keyword / phrase matching
        matched_tags: list[str] = []
        for tag in tags:
            if " " in tag:
                if tag in query_lower:
                    matched_tags.append(tag)
            elif tag in meaningful_tokens:
                matched_tags.append(tag)

        for tok in meaningful_tokens:
            for tag in tags:
                if len(tok) >= 4 and (tok.startswith(tag) or tag.startswith(tok)) and tag not in matched_tags:
                    matched_tags.append(tag)

        if matched_tags:
            unique_tags = sorted(set(matched_tags))[:4]
            score += min(len(unique_tags) * 3, 9)
            tag_str = ", ".join(unique_tags)
            reasons["en"].append(f"Matches details in your description ({tag_str}).")
            reasons["hi"].append(f"आपके विवरण के शब्दों से मेल खाता है ({tag_str})।")
            reasons["kn"].append(f"ನಿಮ್ಮ ವಿವರಣೆಯಲ್ಲಿನ ಪದಗಳಿಗೆ ಹೊಂದಿಕೆಯಾಗುತ್ತದೆ ({tag_str}).")

        # 3. Role matching
        if role and category in ROLE_TO_CATEGORIES.get(role, []):
            score += 5
            reasons["en"].append(f"Relevant to your selected profile role ({role.replace('_', ' ')}).")
            reasons["hi"].append("आपकी चुनी गई भूमिका के लिए उपयुक्त है।")
            reasons["kn"].append("ನೀವು ಆಯ್ಕೆ ಮಾಡಿದ ಪಾತ್ರಕ್ಕೆ ಸೂಕ್ತವಾಗಿದೆ.")

        # 4. Age-group alignment & hard out-of-range guardrails
        age_delta = _age_compatible(svc, age_group)
        if age_delta != 0:
            score += age_delta
            if age_delta > 0:
                reasons["en"].append(f"Eligible within your selected age group ({age_group.replace('_', '–')}).")
                reasons["hi"].append("आपके चुने गए आयु वर्ग के भीतर पात्र है।")
                reasons["kn"].append("ನೀವು ಆಯ್ಕೆ ಮಾಡಿದ ವಯೋಮಾನಕ್ಕೆ ಹೊಂದಿಕೆಯಾಗುತ್ತದೆ.")

        # 5. Household ration/income context
        if household_type == "bpl_aay" and svc_id in {
            "anna-bhagya-ahara", "ab-ark-health", "gruha-lakshmi", "sandhya-suraksha", "disability-pension"
        }:
            score += 2
            reasons["en"].append("BPL / Antyodaya card status directly supports core eligibility.")
            reasons["hi"].append("BPL / अंत्योदय कार्ड पात्रता में सहायक है।")
            reasons["kn"].append("ಬಿಪಿಎಲ್ / ಅಂತ್ಯೋದಯ ಕಾರ್ಡ್ ಸ್ಥಿತಿಯು ಅರ್ಹತೆಗೆ ಪೂರಕವಾಗಿದೆ.")
        elif household_type == "apl":
            if svc_id == "gruha-lakshmi":
                score += 1
                reasons["en"].append("APL ration cards are eligible unless excluded by Income Tax/GST/govt employment rules.")
                reasons["hi"].append("यदि आयकर/GST/सरकारी नौकरी अपवाद न हो, तो APL कार्ड धारक भी पात्र हैं।")
                reasons["kn"].append("ತೆರಿಗೆ/GST/ಸರ್ಕಾರಿ ಉದ್ಯೋಗ ನಿಯಮಗಳಿಗೆ ಒಳಪಡದಿದ್ದರೆ ಎಪಿಎಲ್ ಕಾರ್ಡ್‌ದಾರರೂ ಅರ್ಹರು.")
            elif svc_id == "ab-ark-health":
                score += 1
                reasons["en"].append("APL residents receive tertiary care coverage on a co-payment basis.")
                reasons["hi"].append("APL निवासियों को सह-भुगतान आधार पर तृतीयक उपचार सहायता मिलती है।")
                reasons["kn"].append("ಎಪಿಎಲ್ ನಿವಾಸಿಗಳಿಗೆ ಸಹ-ಪಾವತಿ ಆಧಾರದಲ್ಲಿ ಚಿಕಿತ್ಸೆ ಲಭ್ಯ.")

        # 6. Service-specific missing information notes
        if svc_id == "upsc-cds-exam":
            missing["en"].append("Confirm exact academy age cap (19–24 for IMA/INA, 20–24 for AFA, 19–25 for OTA) and unmarried marital status in the active UPSC notice.")
            missing["hi"].append("सक्रिय UPSC अधिसूचना में अकादमी के अनुसार आयु सीमा (19–24 / 20–24 / 19–25) और अविवाहित स्थिति की पुष्टि करें।")
            missing["kn"].append("ಅಧಿಸೂಚನೆಯಲ್ಲಿ ಅಕಾಡೆಮಿ ವಯೋಮಿತಿ (19–24 / 19–25) ಪರಿಶೀಲಿಸಿ.")
        elif svc_id == "upsc-cse-exam":
            missing["en"].append("Confirm your category upper-age limit (32 Gen/EWS, 35 OBC, 37 SC/ST) and remaining attempts on upsc.gov.in.")
            missing["hi"].append("upsc.gov.in पर अपनी श्रेणी की अधिकतम आयु सीमा (32 सामान्य, 35 OBC, 37 SC/ST) और शेष प्रयास जांचें।")
            missing["kn"].append("upsc.gov.in ನಲ್ಲಿ ನಿಮ್ಮ ವರ್ಗದ ವಯೋಮಿತಿ (32/35/37) ಪರಿಶೀಲಿಸಿ.")
        elif svc_id == "ssc-cgl-chsl":
            missing["en"].append("Confirm whether you are applying under 10+2 (CHSL, 18–27) or Graduate (CGL, 18–27/30/32) plus category relaxations.")
            missing["hi"].append("जांचें कि आप 12वीं स्तर (CHSL, 18–27) या स्नातक (CGL, 18–32) पद के लिए आवेदन कर रहे हैं।")
            missing["kn"].append("CHSL (18–27) ಅಥವಾ CGL (18–32) ಹುದ್ದೆಗಳ ವಯೋಮಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.")
        elif svc_id == "gruha-lakshmi":
            if not household_type or household_type == "unsure":
                missing["en"].append("Confirm a woman is listed as head of family on the ration card and no member/spouse pays Income Tax or files GST.")
                missing["hi"].append("पुष्टि करें कि राशन कार्ड में महिला मुखिया है और परिवार में कोई आयकर/GST दाता नहीं है।")
                missing["kn"].append("ಪಡಿತರ ಚೀಟಿಯಲ್ಲಿ ಮಹಿಳೆ ಮುಖ್ಯಸ್ಥೆಯಾಗಿರುವುದನ್ನು ಮತ್ತು ತೆರಿಗೆ/GST ಪಾವತಿದಾರರಿಲ್ಲ ಎಂಬುದನ್ನು ದೃಢಪಡಿಸಿ.")
        elif svc_id == "sandhya-suraksha" and age_group != "65_plus":
            missing["en"].append("Confirm that the applicant is aged 65 years or older and meets current Nadakacheri income/deposit limits.")
            missing["hi"].append("पुष्टि करें कि आवेदक की आयु 65 वर्ष या अधिक है और आय सीमा के भीतर है।")
            missing["kn"].append("ಅರ್ಜಿದಾರರಿಗೆ 65+ ವರ್ಷ ತುಂಬಿರುವುದನ್ನು ದೃಢಪಡಿಸಿ.")
        elif svc_id == "ssp-scholarship":
            missing["en"].append("Confirm category, annual family income against your department's cutoff, and Nadakacheri RD number.")
            missing["hi"].append("अपने विभाग की आय सीमा और नाडकचेरी RD नंबर की पुष्टि करें।")
            missing["kn"].append("ನಿಮ್ಮ ಇಲಾಖೆಯ ಆದಾಯ ಮಿತಿ ಮತ್ತು ನಾಡಕಚೇರಿ RD ಸಂಖ್ಯೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.")

        if score >= 3:
            confidence = "strong" if score >= 6 else "possible"
            scored_results.append(
                {
                    "service": svc,
                    "score": score,
                    "confidence": confidence,
                    "matchReasons": reasons,
                    "missingInformation": missing,
                    "isPrerequisite": False,
                }
            )

    scored_results.sort(key=lambda item: item["score"], reverse=True)

    # Surface Nadakacheri certificates as prerequisite if applicable in Karnataka
    top_ids = {item["service"]["id"] for item in scored_results}
    prereq_needed = any(
        "nadakacheri-certificates" in item["service"].get("prerequisiteServiceIds", [])
        for item in scored_results[:3]
    )
    if prereq_needed and "nadakacheri-certificates" not in top_ids:
        nk_svc = next((s for s in services if s["id"] == "nadakacheri-certificates"), None)
        if nk_svc:
            scored_results.append(
                {
                    "service": nk_svc,
                    "score": 2,
                    "confidence": "prerequisite",
                    "matchReasons": {
                        "en": ["Recommended as a prerequisite if you need an updated Caste or Income Certificate (15-digit RD number) for the services above."],
                        "hi": ["यदि आपको ऊपर दी गई सेवाओं के लिए नया जाति या आय प्रमाणपत्र (RD नंबर) चाहिए, तो यह प्रारंभिक कदम है।"],
                        "kn": ["ಮೇಲಿನ ಸೇವೆಗಳಿಗೆ ಅಗತ್ಯವಿರುವ ಜಾತಿ ಅಥವಾ ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ (RD ಸಂಖ್ಯೆ) ಪಡೆಯಲು ಪೂರ್ವಭಾವಿ ಸೇವೆಯಾಗಿ ಶಿಫಾರಸು ಮಾಡಲಾಗಿದೆ."],
                    },
                    "missingInformation": {
                        "en": ["Skip this if you already hold a valid, unexpired Nadakacheri RD number."],
                        "hi": ["यदि आपके पास पहले से मान्य RD नंबर है, तो इसे छोड़ सकते हैं।"],
                        "kn": ["ನಿಮ್ಮ ಬಳಿ ಈಗಾಗಲೇ ಮಾನ್ಯವಾದ ನಾಡಕಚೇರಿ RD ಸಂಖ್ಯೆ ಇದ್ದರೆ ಇದನ್ನು ಬಿಟ್ಟುಬಿಡಬಹುದು."],
                    },
                    "isPrerequisite": True,
                }
            )

    if not scored_results:
        no_match_msg = {
            "en": "No services in the selected jurisdiction matched your exact criteria. Try broadening your age/category filters or browsing the full directory.",
            "hi": "चयनित क्षेत्र में आपके सटीक विवरण से कोई सेवा मेल नहीं खाई। कृपया आयु/श्रेणी फ़िल्टर बढ़ाएं या सेवा निर्देशिका देखें।",
            "kn": "ನಿಮ್ಮ ವಿವರಗಳಿಗೆ ಸರಿಹೊಂದುವ ಸೇವೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ದಯವಿಟ್ಟು ಫಿಲ್ಟರ್ ಬದಲಿಸಿ ಅಥವಾ ಸೇವಾ ಕೋಶವನ್ನು ಪರಿಶೀಲಿಸಿ.",
        }
        return {
            "status": "no_matches",
            "mode": "deterministic_demo",
            "jurisdiction": jurisdiction,
            "datasetNotice": dataset["datasetNotice"],
            "privacyWarning": privacy_check["warning"],
            "sanitizedQuery": clean_query,
            "message": no_match_msg[lang],
            "recommendations": [],
        }

    matched_msg = {
        "en": f"Found {len(scored_results)} relevant service(s) grounded in official sources. Final eligibility is always decided by the issuing authority.",
        "hi": f"आधिकारिक स्रोतों पर आधारित {len(scored_results)} प्रासंगिक सेवाएं मिली हैं। अंतिम पात्रता निर्णय संबंधित प्राधिकरण द्वारा किया जाता है।",
        "kn": f"ಅಧಿಕೃತ ಮೂಲಗಳ ಆಧಾರದಲ್ಲಿ {len(scored_results)} ಸೂಕ್ತ ಸೇವೆಗಳು ಕಂಡುಬಂದಿವೆ. ಅಂತಿಮ ಅರ್ಹತೆಯನ್ನು ಸಂಬಂಧಿತ ಪ್ರಾಧಿಕಾರವೇ ನಿರ್ಧರಿಸುತ್ತದೆ.",
    }
    return {
        "status": "matched",
        "mode": "deterministic_demo",
        "jurisdiction": jurisdiction,
        "datasetNotice": dataset["datasetNotice"],
        "privacyWarning": privacy_check["warning"],
        "sanitizedQuery": clean_query,
        "message": matched_msg[lang],
        "recommendations": scored_results,
    }
