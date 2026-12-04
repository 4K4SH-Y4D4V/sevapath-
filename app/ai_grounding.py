"""Optional server-side AI grounding helper.

Never runs in the browser and never sends sensitive identifiers. When no API key is
configured, SevaPath runs completely in deterministic demo mode.
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from typing import Any


def get_ai_status() -> dict[str, Any]:
    """Return whether an optional server-side AI provider key is configured."""
    if os.environ.get("GEMINI_API_KEY"):
        return {"configured": True, "provider": "gemini"}
    if os.environ.get("OPENAI_API_KEY"):
        return {"configured": True, "provider": "openai"}
    return {"configured": False, "provider": "deterministic_demo"}


def maybe_enhance_summary(
    sanitized_query: str,
    recommendations: list[dict[str, Any]],
    language: str = "en",
) -> dict[str, Any] | None:
    """Optionally generate a short grounded overview using a server-side AI key.

    Strictly grounded in the retrieved recommendation titles, citations, and uncertainties.
    Returns None if no API key is configured or if the request fails/times out.
    """
    if not recommendations:
        return None

    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    openai_key = os.environ.get("OPENAI_API_KEY", "").strip()
    if not gemini_key and not openai_key:
        return None

    grounded_facts = []
    for item in recommendations[:4]:
        svc = item["service"]
        grounded_facts.append(
            {
                "id": svc["id"],
                "title": svc["title"]["en"],
                "verificationStatus": svc["verificationStatus"],
                "officialUrls": [lnk["url"] for lnk in svc.get("officialLinks", [])],
                "uncertainties": [u["en"] for u in svc.get("uncertainties", [])],
            }
        )

    lang_label = {"hi": "Hindi", "kn": "Kannada"}.get(language, "English")
    system_prompt = (
        "You are SevaPath, a civic navigation assistant. Summarize ONLY the provided retrieved "
        "public services in 2-3 calm sentences. Never invent eligibility rules, fees, deadlines, "
        "or URLs. Never guarantee eligibility. Mention that final decisions rest with the authority. "
        f"Respond in {lang_label}."
    )
    user_prompt = json.dumps({"userSituation": sanitized_query, "retrievedServices": grounded_facts})

    try:
        if gemini_key:
            model = os.environ.get("SEVAPATH_AI_MODEL", "gemini-2.5-flash")
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={gemini_key}"
            body = json.dumps(
                {
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                    "generationConfig": {"temperature": 0.2, "maxOutputTokens": 220},
                }
            ).encode("utf-8")
            req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=8) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
            return {"provider": "gemini", "text": text}

        if openai_key:
            model = os.environ.get("SEVAPATH_AI_MODEL", "gpt-4o-mini")
            body = json.dumps(
                {
                    "model": model,
                    "temperature": 0.2,
                    "max_tokens": 220,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                }
            ).encode("utf-8")
            req = urllib.request.Request(
                "https://api.openai.com/v1/chat/completions",
                data=body,
                headers={"Content-Type": "application/json", "Authorization": f"Bearer {openai_key}"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=8) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            text = data["choices"][0]["message"]["content"].strip()
            return {"provider": "openai", "text": text}
    except (urllib.error.URLError, KeyError, IndexError, ValueError, TimeoutError):
        return None

    return None
