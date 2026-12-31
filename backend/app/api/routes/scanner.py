

import logging

import cv2
import numpy as np
from fastapi import APIRouter, File, HTTPException, UploadFile
from pydantic import BaseModel

from app.services.gemini_service import analyze_qr_content
from app.services.webrisk_service import check_url_reputation
from app.services.risk_assessment import (
    assess_risk,
    check_url_indicators,
)

logger = logging.getLogger("qrguard.scanner")

router = APIRouter(tags=["scanner"])

MAX_FILE_SIZE = 10 * 1024 * 1024

ALLOWED_CONTENT_TYPES = {
    "image/png",
    "image/jpeg",
}


class ScanResponse(BaseModel):
    success: bool
    message: str
    decoded_content: str
    content_type: str

    # Gemini AI results
    ai_analysis: str
    ai_status: str
    ai_error: str

    # Google Web Risk results
    web_risk_status: str
    web_risk_threat_types: list[str]
    web_risk_error: str

    # Unified risk assessment
    risk_level: str
    risk_summary: str
    risk_reasons: list[str]
    url_indicators: list[str]


@router.post("/scan", response_model=ScanResponse)
async def scan_qr_code(
    file: UploadFile = File(...),
) -> ScanResponse:

    # 1. Validate uploaded file type
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only PNG and JPEG images are supported.",
        )

    # 2. Read uploaded image
    image_bytes = await file.read()

    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded image is empty.",
        )

    if len(image_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Maximum file size is 10 MB.",
        )

    # 3. Decode image
    image_array = np.frombuffer(
        image_bytes,
        dtype=np.uint8,
    )

    image = cv2.imdecode(
        image_array,
        cv2.IMREAD_COLOR,
    )

    if image is None:
        raise HTTPException(
            status_code=400,
            detail="Invalid image file.",
        )

    # 4. Detect and decode QR code
    detector = cv2.QRCodeDetector()

    decoded_content, points, _ = detector.detectAndDecode(image)

    if not decoded_content:
        raise HTTPException(
            status_code=422,
            detail="No QR code found in the uploaded image.",
        )

    # 5. Identify QR content type
    decoded_content = decoded_content.strip()

    is_url = decoded_content.lower().startswith(
        ("http://", "https://")
    )

    content_type = "url" if is_url else "text"

    # 6. Analyze content using Gemini
    ai_result = await analyze_qr_content(decoded_content)

    if ai_result["status"] != "success":
        logger.warning(
            "Gemini analysis status: %s",
            ai_result["status"],
        )

    # 7. Check URL reputation using Google Web Risk
    if is_url:
        web_risk_result = await check_url_reputation(
            decoded_content
        )
    else:
        web_risk_result = {
            "status": "not_applicable",
            "threat_types": [],
            "error": "",
        }

    # 8. Identify suspicious URL characteristics
    if is_url:
        url_indicators = check_url_indicators(
            decoded_content
        )
    else:
        url_indicators = []

    # 9. Combine all security results
    risk_result = assess_risk(
        content_type=content_type,
        ai_result=ai_result,
        web_risk_result=web_risk_result,
        url_indicators=url_indicators,
    )

    logger.info(
        "QR scan completed | content_type=%s | risk_level=%s",
        content_type,
        risk_result["risk_level"],
    )

    # 10. Return complete scan result
    return ScanResponse(
        success=True,
        message="QR code successfully decoded.",
        decoded_content=decoded_content,
        content_type=content_type,

        ai_analysis=ai_result["analysis"],
        ai_status=ai_result["status"],
        ai_error=ai_result["error"],

        web_risk_status=web_risk_result["status"],
        web_risk_threat_types=web_risk_result["threat_types"],
        web_risk_error=web_risk_result["error"],

        risk_level=risk_result["risk_level"],
        risk_summary=risk_result["risk_summary"],
        risk_reasons=risk_result["risk_reasons"],
        url_indicators=url_indicators,
    )
