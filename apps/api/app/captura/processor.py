"""Background OCR processing for captured documents.

In DEV_MODE, returns mock data with a realistic delay.
In production, calls Claude Sonnet 4.6 via OpenRouter with the document image.
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging

from app.captura.pcge import PCGE_SUBSET, UIT_2026
from app.captura.schemas import OcrResult
from app.core.config import settings

logger = logging.getLogger(__name__)

OCR_MODEL = "anthropic/claude-sonnet-4-6"
MAX_RETRIES = 3
RETRY_DELAYS = [2.0, 5.0, 10.0]

OCR_SYSTEM_PROMPT = """\
Eres un extractor de datos de comprobantes de pago peruanos (facturas, boletas, notas de crédito).
Analiza el documento y extrae los datos estructurados. Luego clasifica contablemente según el PCGE.

Si el documento NO es un comprobante de pago (no es una factura, boleta, ni nota de crédito), \
devuelve todos los campos como null excepto confianza_ocr que debe ser 0.0.

Plan de cuentas disponible:
{cuentas}

Valor UIT {anio}: S/ {uit}. Un cuarto de UIT = S/ {cuarto_uit}.

Reglas de clasificación:
- Si el bien/servicio supera ¼ de UIT y es un bien de capital (maquinaria, equipo, vehículo, inmueble), clasificar como activo fijo (cuenta 33).
- Mercadería para reventa → cuenta 60.
- Servicios profesionales → cuenta 63.
- Suministros y materiales de oficina → cuenta 65.
- Si no puedes determinar, sugerir cuenta 65 (gastos diversos) con confianza baja.

Responde SOLO con JSON válido, sin markdown ni texto adicional."""

OCR_USER_PROMPT = """\
Extrae los datos de este comprobante y clasifícalo contablemente.

Responde con este schema JSON exacto:
{
  "ruc_emisor": "string o null",
  "razon_social_emisor": "string o null",
  "tipo_comprobante": "string o null (01=factura, 03=boleta, 07=nota crédito)",
  "serie": "string o null",
  "numero": "string o null",
  "fecha_emision": "YYYY-MM-DD o null",
  "fecha_vcto": "YYYY-MM-DD o null",
  "moneda": "PEN o USD",
  "subtotal": number o null,
  "igv": number o null,
  "total": number o null,
  "descripcion_items": "resumen breve de lo comprado, o null",
  "cuenta_sugerida": "string (código PCGE) o null",
  "cuenta_nombre": "string (nombre de la cuenta) o null",
  "razon_clasificacion": "string (explica por qué sugieres esa cuenta) o null",
  "confianza_ocr": number (0.0 a 1.0, 0.0 si no es un comprobante)
}"""

MIN_CONFIDENCE = 0.3


MOCK_RESULTS = [
    OcrResult(
        ruc_emisor="20611223344",
        razon_social_emisor="Aceros Chilca SAC",
        tipo_comprobante="01",
        serie="F140",
        numero="00231",
        fecha_emision="2026-06-10",
        fecha_vcto="2026-07-10",
        moneda="PEN",
        subtotal=5762.71,
        igv=1037.29,
        total=6800.00,
        descripcion_items="Máquina soldadora MIG 250A",
        cuenta_sugerida="33",
        cuenta_nombre="Inmueble, maquinaria y equipo",
        razon_clasificacion=(
            "Bien de capital por S/ 6,800 supera ¼ UIT (S/ 1,337.50). "
            "Se clasifica como activo fijo."
        ),
        confianza_ocr=0.92,
    ),
    OcrResult(
        ruc_emisor="20456789012",
        razon_social_emisor="Distribuidora Lima SAC",
        tipo_comprobante="01",
        serie="F001",
        numero="00234",
        fecha_emision="2026-06-15",
        fecha_vcto="2026-07-15",
        moneda="PEN",
        subtotal=1500.00,
        igv=270.00,
        total=1770.00,
        descripcion_items="Resma de papel A4 x 10, tóner HP LaserJet",
        cuenta_sugerida="65",
        cuenta_nombre="Otros gastos de gestión",
        razon_clasificacion=(
            "Suministros de oficina por S/ 1,770. No supera ¼ UIT. "
            "Se clasifica como gasto."
        ),
        confianza_ocr=0.95,
    ),
    OcrResult(
        ruc_emisor="20301234567",
        razon_social_emisor="Contadores Asociados SRL",
        tipo_comprobante="01",
        serie="E001",
        numero="00089",
        fecha_emision="2026-06-20",
        fecha_vcto="2026-07-05",
        moneda="PEN",
        subtotal=3200.00,
        igv=576.00,
        total=3776.00,
        descripcion_items="Servicio de auditoría financiera - junio 2026",
        cuenta_sugerida="63",
        cuenta_nombre="Gastos de servicios prestados por terceros",
        razon_clasificacion=(
            "Servicio profesional de auditoría. Se clasifica como gasto "
            "por servicios de terceros."
        ),
        confianza_ocr=0.97,
    ),
]

_mock_counter = 0


async def process_document(doc_id: str, tenant_id: str, storage_path: str) -> None:
    """Process a captured document: run OCR + classification, update DB."""
    from app.captura.router import _sb

    sb = _sb()

    def _set_processing():
        sb.table("capture_documents").update(
            {"status": "PROCESSING"}
        ).eq("id", doc_id).eq("tenant_id", tenant_id).execute()

    await asyncio.to_thread(_set_processing)

    try:
        use_mock = not settings.openrouter_api_key
        if use_mock:
            ocr = await _process_mock()
        else:
            file_bytes, mime_type = await _download_from_storage(sb, storage_path)
            ocr = await _process_real(file_bytes, mime_type)

        if (ocr.confianza_ocr or 0) < MIN_CONFIDENCE:
            def _set_low_confidence():
                sb.table("capture_documents").update({
                    "status": "FAILED",
                    "ocr_result": ocr.model_dump(),
                    "confianza_ocr": ocr.confianza_ocr,
                    "error_message": "No se detectó un comprobante de pago válido en este documento.",
                }).eq("id", doc_id).eq("tenant_id", tenant_id).execute()
            await asyncio.to_thread(_set_low_confidence)
            logger.info("Document %s rejected: low confidence %.2f", doc_id, ocr.confianza_ocr or 0)
            return

        ocr_dict = ocr.model_dump()

        def _set_done():
            sb.table("capture_documents").update({
                "status": "OCR_DONE",
                "ocr_result": ocr_dict,
                "cuenta_sugerida": ocr.cuenta_sugerida,
                "razon_clasificacion": ocr.razon_clasificacion,
                "confianza_ocr": ocr.confianza_ocr,
            }).eq("id", doc_id).eq("tenant_id", tenant_id).execute()

        await asyncio.to_thread(_set_done)
        logger.info("OCR completed for document %s", doc_id)

    except Exception as exc:
        logger.exception("OCR failed for document %s", doc_id)

        def _set_failed():
            sb.table("capture_documents").update({
                "status": "FAILED",
                "error_message": str(exc)[:500],
            }).eq("id", doc_id).eq("tenant_id", tenant_id).execute()

        await asyncio.to_thread(_set_failed)


async def _process_mock() -> OcrResult:
    """Simulate OCR with realistic delay and rotating mock data."""
    global _mock_counter
    await asyncio.sleep(3.0)
    result = MOCK_RESULTS[_mock_counter % len(MOCK_RESULTS)]
    _mock_counter += 1
    suffix = f"{_mock_counter:04d}"
    return result.model_copy(update={"numero": suffix})


async def _download_from_storage(sb, storage_path: str) -> tuple[bytes, str]:
    """Download file bytes from Supabase Storage."""
    def _download():
        return sb.storage.from_("captura-docs").download(storage_path)
    file_bytes = await asyncio.to_thread(_download)
    ext = storage_path.rsplit(".", 1)[-1].lower() if "." in storage_path else ""
    mime_map = {
        "jpg": "image/jpeg", "jpeg": "image/jpeg",
        "png": "image/png", "webp": "image/webp",
        "pdf": "application/pdf",
    }
    mime_type = mime_map.get(ext, "application/octet-stream")
    return file_bytes, mime_type


def _extract_pdf_text(file_bytes: bytes) -> str:
    """Extract text from a PDF using pdfplumber."""
    import io
    import pdfplumber

    text_parts = []
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        for page in pdf.pages:
            page_text = page.extract_text()
            if page_text:
                text_parts.append(page_text)
    return "\n\n".join(text_parts)


def _build_user_content(file_bytes: bytes, mime_type: str) -> list[dict]:
    """Build the user message content blocks for the OpenRouter API."""
    if mime_type == "application/pdf":
        pdf_text = _extract_pdf_text(file_bytes)
        if not pdf_text.strip():
            raise ValueError("No se pudo extraer texto del PDF. El archivo puede estar escaneado o vacío.")
        return [
            {"type": "text", "text": OCR_USER_PROMPT},
            {"type": "text", "text": f"--- CONTENIDO DEL COMPROBANTE ---\n{pdf_text}\n--- FIN DEL COMPROBANTE ---"},
        ]

    b64 = base64.b64encode(file_bytes).decode("ascii")
    return [
        {"type": "text", "text": OCR_USER_PROMPT},
        {"type": "image_url", "image_url": {"url": f"data:{mime_type};base64,{b64}"}},
    ]


async def _process_real(file_bytes: bytes, mime_type: str) -> OcrResult:
    """Call Claude Sonnet 4.6 via OpenRouter for OCR + classification with retry."""
    import httpx

    cuentas_text = "\n".join(
        f"  {c['codigo']} — {c['nombre']}" for c in PCGE_SUBSET
    )
    cuarto_uit = UIT_2026 / 4

    system_prompt = OCR_SYSTEM_PROMPT.format(
        cuentas=cuentas_text,
        anio="2026",
        uit=f"{UIT_2026:,.2f}",
        cuarto_uit=f"{cuarto_uit:,.2f}",
    )

    user_content = _build_user_content(file_bytes, mime_type)
    payload = {
        "model": OCR_MODEL,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ],
        "temperature": 0.1,
        "max_tokens": 1500,
    }

    last_exc: Exception | None = None
    for attempt in range(MAX_RETRIES):
        try:
            async with httpx.AsyncClient(timeout=90.0) as client:
                resp = await client.post(
                    "https://openrouter.ai/api/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {settings.openrouter_api_key}",
                        "Content-Type": "application/json",
                    },
                    json=payload,
                )
                resp.raise_for_status()

            data = resp.json()
            content = data["choices"][0]["message"]["content"]
            return _parse_ocr_response(content)

        except (httpx.TimeoutException, httpx.HTTPStatusError) as exc:
            last_exc = exc
            status = getattr(getattr(exc, "response", None), "status_code", None)
            if status and 400 <= status < 500 and status != 429:
                raise
            if attempt < MAX_RETRIES - 1:
                delay = RETRY_DELAYS[attempt]
                logger.warning(
                    "OCR attempt %d failed (%s), retrying in %.1fs",
                    attempt + 1, exc, delay,
                )
                await asyncio.sleep(delay)

    raise RuntimeError(f"OCR failed after {MAX_RETRIES} attempts") from last_exc


def _parse_ocr_response(content: str) -> OcrResult:
    """Parse the LLM response into an OcrResult."""
    content = content.strip()
    if content.startswith("```"):
        lines = content.split("\n", 1)
        body = lines[1] if len(lines) > 1 else ""
        content = body.rsplit("```", 1)[0]
    parsed = json.loads(content)
    return OcrResult(**parsed)
