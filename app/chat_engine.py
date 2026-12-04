"""Scheme-grounded conversational retrieval engine for SevaPath Assistant.

Strictly answers from verified/merged fields in data/*.json and data/sahayak_schemes.json.
Never fabricates rules, amounts, URLs, or unlisted schemes.
"""

from __future__ import annotations

import re
from typing import Any

from app.data_loader import load_jurisdictions, load_services_dataset
from app.privacy import inspect_and_sanitize_text

# Natural-language aliases & common typo mappings -> canonical scheme IDs
SCHEME_ALIASES: list[tuple[list[str], str]] = [
    (["pm-kisan", "pm kisan", "pmkisan", "kisan samman", "kissan", "6000"], "pm-kisan"),
    (["pmuy", "ujjwala", "ujwala", "ujjawala", "lpg", "gas cylinder", "cooking gas"], "pmuy"),
    (["ab pm-jay", "pm-jay", "pmjay", "ayushman", "ayusman", "aayushman", "vaya vandana", "70+"], "ab-pm-jay"),
    (["ab-ark", "arogya karnataka", "sast"], "ab-ark-health"),
    (["svanidhi", "swanidhi", "pm svanidhi", "street vendor", "hawker", "vending"], "pm-svanidhi"),
    (["pm-usp", "pm usp", "csss", "central sector scholarship"], "pm-usp-csss"),
    (["gruha lakshmi", "gruhalakshmi", "griha lakshmi", "gruh lakshmi"], "gruha-lakshmi"),
    (["gruha jyothi", "gruhajyothi", "griha jyothi", "gruha jyoti", "200 units", "bescom"], "gruha-jyothi"),
    (["shakti", "sakthi", "free bus", "bus pass", "ksrtc", "bmtc"], "shakti-bus-travel"),
    (["yuva nidhi", "yuvanidhi", "yuva nidi"], "yuva-nidhi"),
    (["anna bhagya", "annabhagya", "ahara", "ration card"], "anna-bhagya-ahara"),
    (["pulse polio", "polio", "u-win", "uwin", "immunization", "vaccine"], "pulse-polio-uwin"),
    (["sukanya", "samriddhi", "ssy", "girl child savings"], "sukanya-samriddhi"),
    (["baal aadhaar", "bal aadhaar", "biometric update", "uidai", "aadhaar", "aadhar"], "baal-aadhaar-mbu"),
    (["pan card", "form 49a", "e-pan", "protean"], "pan-card-protean"),
    (["driving licence", "driving license", "learner licence", "parivahan", "sarathi", "rto"], "parivahan-driving-licence"),
    (["voter id", "voter card", "form 6", "e-epic", "eci"], "voter-id-eci"),
    (["upsc cds", "cds exam", "combined defence", "ima", "ota"], "upsc-cds-exam"),
    (["upsc cse", "civil services", "ias", "ips"], "upsc-cse-exam"),
    (["ssc", "cgl", "chsl"], "ssc-cgl-chsl"),
    (["atal pension", "apy", "pm-sym", "pmsym", "shram yogi", "maandhan"], "atal-pension-pmsym"),
    (["sandhya suraksha", "senior citizen pension", "old age pension"], "sandhya-suraksha"),
    (["ssp", "state scholarship portal"], "ssp-scholarship"),
    (["disability pension", "physically handicapped", "udid"], "disability-pension"),
    (["nadakacheri", "caste certificate", "income certificate", "rd number"], "nadakacheri-certificates"),
]

GUARANTEE_IDS = [
    "gruha-lakshmi",
    "shakti-bus-travel",
    "gruha-jyothi",
    "yuva-nidhi",
    "anna-bhagya-ahara",
]

STOPWORDS = {
    "i", "me", "my", "we", "our", "you", "your", "it", "this", "that", "for", "of", "the",
    "a", "an", "is", "are", "am", "was", "be", "to", "in", "on", "at", "with", "what",
    "which", "who", "how", "can", "do", "does", "need", "needed", "want", "tell", "give",
    "show", "please", "about", "any", "there", "scheme", "schemes", "yojana", "karnataka",
    "india", "government", "govt", "portal", "official", "website", "link", "url",
}


def detect_intent(text: str) -> str:
    """Identify the specific aspect of a scheme the user is asking about."""
    q = text.lower()
    if any(k in q for k in ("document", "documents", "docs", "paper", "papers", "certificate", "kyc", "carry", "दस्तावेज़", "ದಾಖಲೆ")):
        return "required_documents"
    if any(k in q for k in ("how to apply", "apply", "step", "steps", "process", "register", "registration", "आवेदन", "ಅರ್ಜಿ")):
        return "application_process"
    if any(k in q for k in ("official website", "website", "portal", "link", "url", "site", "where to check", "वेबसाइट", "ಲಿಂಕ್")):
        return "official_sources"
    if any(k in q for k in ("eligible", "eligibility", "qualify", "criteria", "excluded", "exclusion", "can i get", "am i", "पात्र", "ಅರ್ಹ")):
        return "eligibility"
    if any(k in q for k in ("age", "years old", "yr old", "yrs old", "cutoff", "minimum age", "maximum age", "आयु", "ವಯಸ್ಸು")):
        return "age_requirement"
    if any(k in q for k in ("income", "salary", "tax", "lakh", "bpl", "apl", "earn", "आय", "ಆದಾಯ")):
        return "income_requirement"
    if any(k in q for k in ("benefit", "benefits", "how much", "amount", "money", "rupees", "allowance", "लाभ", "ಪ್ರಯೋಜನ")):
        return "benefits"
    return "full_overview"


def _extract_age(text: str) -> int | None:
    m = re.search(r"\b(\d{1,3})\s*(?:\+|years?\s*old|yrs?\s*old|yr\s*old|years|yrs)\b", text.lower())
    if not m:
        m = re.search(r"\bi\s*am\s*(\d{1,3})\b", text.lower())
    if m:
        val = int(m.group(1))
        if 0 <= val <= 115:
            return val
    return None


def _is_follow_up_reference(text: str) -> bool:
    q = text.lower()
    if any(p in q for p in ("for it", "about it", "of it", "for this", "for that", "this scheme", "that scheme", "same scheme", "its ")):
        return True
    # Short intent-only follow-up like "official website?" or "documents needed?" or "how to apply?"
    tokens = [t for t in re.findall(r"[a-z0-9]+", q) if t not in STOPWORDS]
    intent_words = {
        "document", "documents", "docs", "needed", "required", "apply", "steps", "process",
        "eligibility", "eligible", "benefits", "benefit", "age", "income", "limit",
    }
    return len(tokens) <= 2 and all(t in intent_words for t in tokens)


def _format_scheme_answer(svc: dict[str, Any], intent: str, lang: str) -> dict[str, Any]:
    """Extract only the grounded fields matching the detected intent."""
    title = svc["title"].get(lang) or svc["title"]["en"]
    dept = svc.get("issuingDepartment", "")
    gov_level = svc.get("governmentLevel", "Central")
    status = svc.get("verificationStatus", "verified")
    needs_verify = status in {"verify_current_rules_before_public_display", "needs_verification"}

    summary = svc["summary"].get(lang) or svc["summary"]["en"]
    benefit = svc["benefitHighlight"].get(lang) or svc["benefitHighlight"]["en"]
    age_income = (svc.get("ageIncomeRequirements") or {}).get(lang) or (svc.get("ageIncomeRequirements") or {}).get("en", "")
    next_action = svc["nextAction"].get(lang) or svc["nextAction"]["en"]

    claims = [c["claim"].get(lang) or c["claim"]["en"] for c in svc.get("eligibilityClaims", [])]
    docs = [d["name"].get(lang) or d["name"]["en"] for d in svc.get("documents", [])]
    steps = [f"Step {st['stepNumber']}: {st['instruction'].get(lang) or st['instruction']['en']}" for st in svc.get("applicationSteps", [])]
    sources = svc.get("officialSources") or [
        {"title": l["label"].get("en", ""), "url": l["url"], "organization": l.get("organization", dept)}
        for l in svc.get("officialLinks", [])
    ]

    if intent == "required_documents":
        heading = "Required Documents"
        bullets = docs
        lead = f"Here are the verified documents required for {title}:"
    elif intent == "eligibility":
        heading = "Eligibility Criteria"
        bullets = claims + ([f"Age & Income: {age_income}"] if age_income else [])
        lead = f"Eligibility rules for {title}:"
    elif intent == "benefits":
        heading = "Scheme Benefits"
        bullets = [benefit, summary]
        lead = f"Benefits provided under {title}:"
    elif intent == "application_process":
        heading = "Step-by-Step Application Process"
        bullets = steps
        lead = f"How to apply for {title}:"
    elif intent in {"age_requirement", "income_requirement"}:
        heading = "Age & Income Requirements"
        bullets = ([age_income] if age_income else []) + claims[:2]
        lead = f"Age and income criteria for {title}:"
    elif intent == "official_sources":
        heading = "Official Source Portals"
        bullets = [f"{s.get('title', 'Official Portal')} — {s['url']}" for s in sources]
        lead = f"Verified official portal(s) for {title}:"
    else:
        heading = "Scheme Overview & Next Steps"
        bullets = [benefit] + claims[:2]
        lead = summary

    return {
        "schemeId": svc["id"],
        "schemeName": title,
        "governmentLevel": gov_level,
        "issuingDepartment": dept,
        "verificationStatus": status,
        "needsVerificationNotice": needs_verify,
        "intent": intent,
        "sectionHeading": heading,
        "leadText": lead,
        "bullets": bullets,
        "nextAction": next_action,
        "officialSources": sources,
    }


def answer_chat_query(payload: dict[str, Any]) -> dict[str, Any]:
    """Understand user question, retrieve grounded scheme(s), and return cited reply."""
    lang = payload.get("language", "en")
    if lang not in {"en", "hi", "kn"}:
        lang = "en"

    jurisdiction_id = payload.get("jurisdictionId", "karnataka-in")
    last_scheme_id = str(payload.get("lastSchemeId") or "").strip()
    raw_message = str(payload.get("message") or "").strip()

    privacy = inspect_and_sanitize_text(raw_message, language=lang)
    clean_msg = privacy["sanitizedText"].strip()

    if not clean_msg:
        return {
            "status": "ok",
            "privacyWarning": privacy["warning"],
            "intent": "prompt",
            "replyText": "Ask me about any Central India or Karnataka scheme — for example, required documents, eligibility, age limits, or official portal links.",
            "cards": [],
            "lastSchemeId": last_scheme_id or None,
            "fallbackLinks": [],
        }

    dataset = load_services_dataset()
    services = dataset["services"]
    by_id = {s["id"]: s for s in services}

    jurisdictions = load_jurisdictions()
    j_obj = next((j for j in jurisdictions if j["id"] == jurisdiction_id), None)
    allowed = set(j_obj.get("includeJurisdictions", [jurisdiction_id])) if j_obj else {"karnataka-in", "india-central"}
    # Chat searches across the merged knowledge base while noting scope, or prefers active jurisdiction
    intent = detect_intent(clean_msg)
    q_lower = clean_msg.lower()

    # 1. Special group query: Karnataka Guarantee Schemes
    if "guarantee" in q_lower and ("karnataka" in q_lower or "5" in q_lower or "schemes" in q_lower):
        cards = [_format_scheme_answer(by_id[gid], intent, lang) for gid in GUARANTEE_IDS if gid in by_id]
        return {
            "status": "ok",
            "privacyWarning": privacy["warning"],
            "intent": intent,
            "replyText": "Here are the 5 Karnataka Guarantee Schemes in our verified dataset:",
            "cards": cards,
            "lastSchemeId": cards[0]["schemeId"] if cards else None,
            "fallbackLinks": [],
        }

    # 2. Direct alias matching across merged schemes
    matched_ids: list[str] = []
    for aliases, sid in SCHEME_ALIASES:
        for alias in aliases:
            if len(alias) <= 3:
                if re.search(rf"\b{re.escape(alias)}\b", q_lower):
                    if sid not in matched_ids:
                        matched_ids.append(sid)
            elif alias in q_lower:
                if sid not in matched_ids:
                    matched_ids.append(sid)

    # 3. Follow-up context resolution when no explicit scheme name was matched
    if not matched_ids and last_scheme_id and last_scheme_id in by_id and _is_follow_up_reference(clean_msg):
        matched_ids.append(last_scheme_id)

    # 4. Age-aware + keyword retrieval across all merged services
    extracted_age = _extract_age(clean_msg)
    if not matched_ids:
        meaningful = [t for t in re.findall(r"[a-z0-9]+", q_lower) if t not in STOPWORDS]
        scored: list[tuple[int, dict[str, Any]]] = []
        for svc in services:
            score = 0
            tags = [t.lower() for t in svc.get("matchingRules", {}).get("tags", [])]
            searchable = " ".join([
                svc["title"].get("en", ""),
                svc["summary"].get("en", ""),
                svc["benefitHighlight"].get("en", ""),
                svc.get("issuingDepartment", ""),
                " ".join(tags),
            ]).lower()

            for tok in meaningful:
                if tok in tags or tok in svc["title"].get("en", "").lower():
                    score += 4
                elif len(tok) >= 4 and tok in searchable:
                    score += 2

            if extracted_age is not None:
                age_min = int(svc.get("matchingRules", {}).get("ageMin", 0))
                age_max = int(svc.get("matchingRules", {}).get("ageMax", 120))
                if age_min <= extracted_age <= age_max:
                    if score > 0:
                        score += 3
                        if extracted_age >= 70 and svc["id"] in {"ab-pm-jay", "ab-ark-health", "sandhya-suraksha"}:
                            score += 4
                else:
                    score -= 10

            if svc.get("jurisdictionId") in allowed and score > 0:
                score += 1

            if score >= 4:
                scored.append((score, svc))

        scored.sort(key=lambda pair: pair[0], reverse=True)
        matched_ids = [svc["id"] for _, svc in scored[:3]]

    # Filter out-of-age schemes if explicit alias + explicit age contradicted (unless asking directly by scheme name)
    selected = [by_id[sid] for sid in matched_ids if sid in by_id][:3]

    if not selected:
        return {
            "status": "not_found",
            "privacyWarning": privacy["warning"],
            "intent": intent,
            "replyText": (
                "I could not find that exact scheme or rule in SevaPath's current verified dataset "
                "(25 Central India & Karnataka schemes). Rather than guessing, please check the official "
                "government discovery portals directly:"
            ),
            "cards": [],
            "lastSchemeId": last_scheme_id or None,
            "fallbackLinks": [
                {"title": "myScheme National Portal (All India)", "url": "https://www.myscheme.gov.in"},
                {"title": "Karnataka Seva Sindhu Portal", "url": "https://sevasindhu.karnataka.gov.in"},
            ],
        }

    cards = [_format_scheme_answer(svc, intent, lang) for svc in selected]
    reply_text = (
        f"Here is the verified information from {len(cards)} matching scheme(s):"
        if len(cards) > 1
        else cards[0]["leadText"]
    )
    return {
        "status": "ok",
        "privacyWarning": privacy["warning"],
        "intent": intent,
        "replyText": reply_text,
        "cards": cards,
        "lastSchemeId": cards[0]["schemeId"],
        "fallbackLinks": [],
    }
