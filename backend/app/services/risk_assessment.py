
import ipaddress
import re
from urllib.parse import urlsplit


SHORTENER_DOMAINS = {
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "is.gd",
    "ow.ly",
    "rb.gy",
    "shorturl.at",
}


def check_url_indicators(url: str) -> list[str]:
    """Identify URL characteristics that deserve additional attention."""

    indicators = []

    try:
        parsed = urlsplit(url.strip())
        hostname = parsed.hostname

        if not hostname:
            return ["The URL does not contain a valid hostname."]

        if parsed.scheme == "http":
            indicators.append(
                "The URL uses HTTP instead of encrypted HTTPS."
            )

        if parsed.username or parsed.password:
            indicators.append(
                "The URL contains embedded username or password information."
            )

        if "@" in parsed.netloc:
            indicators.append(
                "The URL contains an @ symbol in its network address."
            )

        if hostname.startswith("xn--") or ".xn--" in hostname:
            indicators.append(
                "The domain uses internationalized encoding (punycode)."
            )

        try:
            ipaddress.ip_address(hostname)
            indicators.append(
                "The URL uses an IP address instead of a domain name."
            )
        except ValueError:
            pass

        if hostname.lower() in SHORTENER_DOMAINS:
            indicators.append(
                "The URL uses a known URL-shortening service."
            )

    except ValueError:
        indicators.append("The URL could not be parsed reliably.")

    return indicators


def get_ai_risk_level(ai_result: dict) -> str:
    """Read the preliminary risk category from Gemini's response."""

    if ai_result.get("status") != "success":
        return "unknown"

    analysis = ai_result.get("analysis", "").lower()

    match = re.search(
        r"risk assessment\s*:\s*(.*?)(?:recommended action\s*:|$)",
        analysis,
        re.IGNORECASE | re.DOTALL,
    )

    if not match:
        return "unknown"

    section = match.group(1)

    if "high concern" in section:
        return "high"

    if "needs caution" in section:
        return "medium"

    if "insufficient information" in section:
        return "unknown"

    if "low concern" in section:
        return "low"

    return "unknown"


def assess_risk(
    content_type: str,
    ai_result: dict,
    web_risk_result: dict,
    url_indicators: list[str],
) -> dict:
    """Combine AI, URL indicators, and Web Risk results."""

    ai_level = get_ai_risk_level(ai_result)
    web_status = web_risk_result.get("status", "unavailable")
    threat_types = web_risk_result.get("threat_types", [])

    reasons = []

    # A confirmed Web Risk match is the strongest signal.
    if web_status == "malicious" and threat_types:
        reasons.append(
            "Google Web Risk identified a known security threat."
        )
        return {
            "risk_level": "high",
            "risk_summary": "A known security threat was detected.",
            "risk_reasons": reasons,
        }

    # Gemini's preliminary assessment.
    if ai_level == "high":
        reasons.append(
            "Gemini identified potentially serious security concerns."
        )

    elif ai_level == "medium":
        reasons.append(
            "Gemini identified indicators that deserve caution."
        )

    # Additional URL characteristics.
    reasons.extend(url_indicators)

    if ai_level == "high":
        level = "high"
        summary = "The QR content has potentially serious security concerns."

    elif ai_level == "medium" or url_indicators:
        level = "medium"
        summary = "The QR content contains indicators that deserve attention."

    elif ai_level == "unknown":
        level = "unknown"
        summary = "There is not enough reliable information to assess this QR content."

    elif content_type == "url" and web_status != "no_known_threats_detected":
        level = "unknown"
        summary = "The URL could not be fully checked against known threats."

    elif ai_level == "low":
        level = "low"
        summary = "No obvious security concerns were identified by the available checks."

    else:
        level = "unknown"
        summary = "The available checks could not establish a reliable risk level."

    if content_type == "url" and web_status == "unavailable":
        reasons.append(
            "Google Web Risk could not complete its reputation check."
        )

    if not reasons:
        reasons.append(
            "No obvious suspicious indicators were identified."
        )

    return {
        "risk_level": level,
        "risk_summary": summary,
        "risk_reasons": reasons,
    }
