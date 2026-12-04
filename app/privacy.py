"""Privacy guardrails to detect and redact sensitive personal identifiers."""

from __future__ import annotations

import re
from typing import Any

AADHAAR_PATTERN = re.compile(r"\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b")
PAN_PATTERN = re.compile(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b", re.IGNORECASE)
IFSC_PATTERN = re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b", re.IGNORECASE)
BANK_OR_CARD_DIGITS = re.compile(r"\b\d{9,18}\b")
SENSITIVE_KEYWORD_PATTERN = re.compile(
    r"\b(password|passcode|otp|cvv|pin\s*number|bank\s*account|ifsc|aadhaar\s*number|aadhar\s*number)\b",
    re.IGNORECASE,
)


def inspect_and_sanitize_text(text: str, language: str = "en") -> dict[str, Any]:
    """Detect sensitive identifiers in free text and return a sanitized copy + warning."""
    if not text or not text.strip():
        return {"sanitizedText": "", "detected": False, "reasons": [], "warning": None}

    reasons: list[str] = []
    sanitized = text

    if AADHAAR_PATTERN.search(sanitized):
        reasons.append("12-digit ID / Aadhaar-like number")
        sanitized = AADHAAR_PATTERN.sub("[REDACTED_ID]", sanitized)

    if PAN_PATTERN.search(sanitized):
        reasons.append("PAN-like identifier")
        sanitized = PAN_PATTERN.sub("[REDACTED_PAN]", sanitized)

    if IFSC_PATTERN.search(sanitized):
        reasons.append("IFSC code")
        sanitized = IFSC_PATTERN.sub("[REDACTED_IFSC]", sanitized)

    if BANK_OR_CARD_DIGITS.search(sanitized):
        reasons.append("long account/card number")
        sanitized = BANK_OR_CARD_DIGITS.sub("[REDACTED_NUMBER]", sanitized)

    if SENSITIVE_KEYWORD_PATTERN.search(sanitized) and not reasons:
        reasons.append("sensitive credential/account reference")

    detected = len(reasons) > 0
    warning = None
    if detected:
        if language == "hi":
            warning = (
                "गोपनीयता सूचना: सेवापथ आधार संख्या, बैंक खाता विवरण, पैन, OTP या पासवर्ड नहीं "
                "मांगता और न ही स्वीकार करता है। संवेदनशील संख्याएं मेमोरी में हटा दी गई हैं और कहीं "
                "भी सहेजी या भेजी नहीं जाती हैं।"
            )
        elif language == "kn":
            warning = (
                "ಗೌಪ್ಯತೆ ಎಚ್ಚರಿಕೆ: ದಯವಿಟ್ಟು ಆಧಾರ್ ಸಂಖ್ಯೆ, ಬ್ಯಾಂಕ್ ಖಾತೆ ವಿವರಗಳು, ಪಾಸ್‌ವರ್ಡ್, "
                "OTP ಅಥವಾ PAN ಸಂಖ್ಯೆಗಳನ್ನು ನಮೂದಿಸಬೇಡಿ. ಸೂಕ್ಷ್ಮ ಸಂಖ್ಯೆಗಳನ್ನು ತೆಗೆದುಹಾಕಲಾಗಿದೆ "
                "ಮತ್ತು ಅವುಗಳನ್ನು ಎಲ್ಲಿಯೂ ಸಂಗ್ರಹಿಸಲಾಗುವುದಿಲ್ಲ."
            )
        else:
            warning = (
                "Privacy notice: SevaPath does not ask for or accept Aadhaar numbers, bank account "
                "details, PAN, OTPs, or passwords. Any sensitive numbers were redacted in memory and "
                "are never stored or sent externally."
            )

    return {
        "sanitizedText": sanitized,
        "detected": detected,
        "reasons": reasons,
        "warning": warning,
    }
