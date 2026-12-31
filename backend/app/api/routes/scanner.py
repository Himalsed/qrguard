
import logging

import cv2
import numpy as np
from fastapi import APIRouter, File, HTTPException, UploadFile
from pydantic import BaseModel

from app.services.gemini_service import analyze_qr_content
from app.services.webrisk_service import check_url_reputation

logger = logging.getLogger("qrguard.scanner")
router = APIRouter(tags=["scanner"])

MAX_FILE_SIZE = 10 * 1024 * 1024
ALLOWED_CONTENT_TYPES = {"image/png", "image/jpeg"}


class ScanResponse(BaseModel):
    success: bool
    message: str
    decoded_content: str
    content_type: str
    ai_analysis: str
    ai_status: str
    ai_error: str
    web_risk_status: str
    web_risk_threat_types: list[str]
    web_risk_error: str


@router.post("/scan", response_model=ScanResponse)
async def scan_qr_code(file: UploadFile = File(...)) -> ScanResponse:
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only PNG and JPEG images are supported.",
        )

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

    image_array = np.frombuffer(image_bytes, dtype=np.uint8)
    image = cv2.imdecode(image_array, cv2.IMREAD_COLOR)

    if image is None:
        raise HTTPException(
            status_code=400,
            detail="Invalid image file.",
        )

    detector = cv2.QRCodeDetector()
    decoded_content, points, _ = detector.detectAndDecode(image)

    if not decoded_content:
        raise HTTPException(
            status_code=422,
            detail="No QR code found in the uploaded image.",
        )

    is_url = decoded_content.strip().lower().startswith(
        ("http://", "https://")
    )

    content_type = "url" if is_url else "text"

    ai_result = await analyze_qr_content(decoded_content)

    if ai_result["status"] != "success":
        logger.warning(
            "AI analysis status: %s",
            ai_result["status"],
        )

    if is_url:
        web_risk_result = await check_url_reputation(decoded_content)
    else:
        web_risk_result = {
            "status": "not_applicable",
            "threat_types": [],
            "error": "",
        }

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
    )
