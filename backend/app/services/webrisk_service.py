
import asyncio
import json
import logging
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

from app.core.config import get_settings

logger = logging.getLogger("qrguard.webrisk")

API_URL = "https://webrisk.googleapis.com/v1/uris:search"

THREAT_TYPES = [
    "MALWARE",
    "SOCIAL_ENGINEERING",
    "UNWANTED_SOFTWARE",
]


def _lookup_url(url: str, api_key: str) -> list[str]:
    params = [
        ("uri", url),
        *[("threatTypes", threat) for threat in THREAT_TYPES],
        ("key", api_key),
    ]

    request_url = f"{API_URL}?{urlencode(params)}"
    request = Request(request_url, method="GET")

    with urlopen(request, timeout=15) as response:
        data = json.loads(response.read().decode("utf-8"))

    return data.get("threat", {}).get("threatTypes", [])


async def check_url_reputation(url: str) -> dict:
    settings = get_settings()

    if not settings.web_risk_api_key:
        return {
            "status": "unavailable",
            "threat_types": [],
            "error": "Google Web Risk API key is not configured.",
        }

    url = url.strip()
    parsed = urlsplit(url)

    if (
        parsed.scheme not in {"http", "https"}
        or not parsed.hostname
        or any(char.isspace() for char in url)
    ):
        return {
            "status": "unavailable",
            "threat_types": [],
            "error": "Invalid HTTP or HTTPS URL.",
        }

    try:
        threat_types = await asyncio.to_thread(
            _lookup_url,
            url,
            settings.web_risk_api_key,
        )

        return {
            "status": (
                "malicious"
                if threat_types
                else "no_known_threats_detected"
            ),
            "threat_types": threat_types,
            "error": "",
        }

    except (HTTPError, URLError, TimeoutError, OSError, ValueError):
        logger.error("Google Web Risk lookup failed.")
        return {
            "status": "unavailable",
            "threat_types": [],
            "error": "Google Web Risk could not complete the URL check.",
        }
