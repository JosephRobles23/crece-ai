"""OCR service: extract comprobante data from images via multimodal LLM (OpenRouter).

Flow:
  1. Accept image bytes + MIME type
  2. Base64-encode and send to vision model via OpenRouter
  3. Parse structured JSON extraction
  4. Cross-check against SIRE comprobantes already in DB
  5. If match found → save document record with ocr_json (state stays as-is;
     only a human confirmation via /comprobantes/{id}/sustenta changes state)
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import uuid
from dataclasses import dataclass, field
from typing import Any

from app.core.config import settings
from app.core.feature_flags import get_tenant_flags, resolve_ocr_models
from app.core.llm import LLMError, chat_completion

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Supported MIME types
# ---------------------------------------------------------------------------

SUPPORTED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/gif",
}

MAX_IMAGE_SIZE = 20 * 1024 * 1024  # 20 MB

# ---------------------------------------------------------------------------
# Data classes
# ---------------------------------------------------------------------------


@dataclass
class OcrExtraction:
    tipo_cp: str | None = None
    serie: str | None = None
    numero: str | None = None
    fecha_emision: str | None = None
    ruc_emisor: str | None = None
    razon_social_emisor: str | None = None
    ruc_receptor: str | None = None
    razon_social_receptor: str | None = None
    base_imponible: float | None = None
    igv: float | None = None
    total: float | None = None
    moneda: str = "PEN"
    clasif_bienes_serv: str | None = None
    detraccion_pct: float | None = None
    confidence: float = 0.0
    raw_notes: str | None = None


@dataclass
class OcrResult:
    document_id: str
    extraction: OcrExtraction
    comprobante_id: str | None = None
    sire_match: bool = False
    estado_previo: str | None = None
    storage_path: str | None = None


# ---------------------------------------------------------------------------
# OCR prompt
# ---------------------------------------------------------------------------

_SYSTEM_PROMPT = (
    "Eres un asistente especializado en leer comprobantes fiscales peruanos "
    "(facturas, boletas, notas de crédito/débito). "
    "Tu tarea es extraer los campos del comprobante en la imagen y devolver SOLO un JSON. "
    "No incluyas explicaciones ni texto adicional — únicamente el JSON."
)

_USER_PROMPT = (
    "Extrae los datos de este comprobante fiscal peruano. "
    "Devuelve ÚNICAMENTE un JSON con exactamente este esquema (sin markdown, sin texto extra):\n"
    "{\n"
    '  "tipo_cp": "01",\n'
    '  "serie": "F001",\n'
    '  "numero": "00000234",\n'
    '  "fecha_emision": "2026-06-15",\n'
    '  "ruc_emisor": "20123456789",\n'
    '  "razon_social_emisor": "Empresa SAC",\n'
    '  "ruc_receptor": null,\n'
    '  "razon_social_receptor": null,\n'
    '  "base_imponible": 1500.00,\n'
    '  "igv": 270.00,\n'
    '  "total": 1770.00,\n'
    '  "moneda": "PEN",\n'
    '  "clasif_bienes_serv": "COSTO_VENTA",\n'
    '  "detraccion_pct": null,\n'
    '  "confidence": 0.95,\n'
    '  "raw_notes": null\n'
    "}\n\n"
    "Reglas:\n"
    "- tipo_cp: 01=Factura, 03=Boleta, 07=Nota Crédito, 08=Nota Débito\n"
    "- numero: solo el correlativo numérico, sin serie (ej: '00000234', no 'F001-234')\n"
    "- fecha_emision: formato YYYY-MM-DD\n"
    "- moneda: 'PEN' (soles) o 'USD' (dólares)\n"
    "- clasif_bienes_serv: elige entre COSTO_VENTA, ACTIVO_FIJO, GASTO_OPERATIVO, "
    "SERVICIOS_PUBLICOS, PLANILLA, OTROS\n"
    "- Si un campo no es visible, usa null\n"
    "- confidence: tu confianza en la extracción (0.0 a 1.0)\n"
    "- raw_notes: observaciones sobre la imagen (ilegible, recortada, mala calidad, etc.)"
)


# ---------------------------------------------------------------------------
# OCR service
# ---------------------------------------------------------------------------


class OcrError(Exception):
    """Raised when OCR extraction fails."""


async def extract_from_image(
    image_bytes: bytes,
    mime_type: str,
    tenant_id: str,
) -> OcrResult:
    """Run OCR on an image and cross-check against SIRE comprobantes.

    Args:
        image_bytes: Raw image bytes (JPEG, PNG, WEBP).
        mime_type: MIME type of the image.
        tenant_id: Tenant performing the capture.

    Returns:
        OcrResult with extraction data and optional SIRE match.
    """
    if mime_type not in SUPPORTED_MIME_TYPES:
        raise OcrError(
            f"Tipo de imagen no soportado: {mime_type}. "
            "Sube una imagen JPG, PNG o WEBP."
        )

    if len(image_bytes) > MAX_IMAGE_SIZE:
        raise OcrError("Imagen demasiado grande — máximo 20 MB.")

    document_id = str(uuid.uuid4())

    # 1. Run LLM vision extraction
    extraction = await _run_vision_llm(image_bytes, mime_type, tenant_id)

    # 2. Cross-check against SIRE comprobantes in DB
    comprobante_id, estado_previo = await _find_sire_match(
        tenant_id=tenant_id,
        serie=extraction.serie,
        numero=extraction.numero,
        tipo_cp=extraction.tipo_cp,
        ruc_emisor=extraction.ruc_emisor,
    )

    # 3. Persist document record (ocr_json, optional storage_path)
    storage_path = await _upload_to_storage(image_bytes, mime_type, tenant_id, document_id)
    await _save_document_record(
        document_id=document_id,
        tenant_id=tenant_id,
        comprobante_id=comprobante_id,
        storage_path=storage_path,
        ocr_json=_extraction_to_dict(extraction),
    )

    return OcrResult(
        document_id=document_id,
        extraction=extraction,
        comprobante_id=comprobante_id,
        sire_match=comprobante_id is not None,
        estado_previo=estado_previo,
        storage_path=storage_path,
    )


async def confirm_sustentado(
    document_id: str,
    comprobante_id: str,
    tenant_id: str,
) -> dict:
    """Transition comprobante from NO_VALIDADO → SUSTENTADO after human confirmation.

    This is the only path that changes estado_tesorito — never automatic.
    """
    def _update():
        from supabase import create_client
        sb = create_client(settings.supabase_url, settings.supabase_service_role_key)
        # Verify ownership
        cp = (
            sb.table("comprobantes")
            .select("id, estado_tesorito")
            .eq("id", comprobante_id)
            .eq("tenant_id", tenant_id)
            .single()
            .execute()
        )
        if not cp.data:
            raise OcrError("Comprobante no encontrado")

        current_state = cp.data["estado_tesorito"]
        if current_state not in ("NO_VALIDADO", "PENDIENTE"):
            raise OcrError(
                f"Solo se puede sustenta un comprobante en estado NO_VALIDADO o PENDIENTE. "
                f"Estado actual: {current_state}"
            )

        sb.table("comprobantes").update(
            {"estado_tesorito": "SUSTENTADO"}
        ).eq("id", comprobante_id).eq("tenant_id", tenant_id).execute()

        # Link document → comprobante
        sb.table("documents").update(
            {"comprobante_id": comprobante_id}
        ).eq("id", document_id).eq("tenant_id", tenant_id).execute()

        return {"estado_anterior": current_state, "estado_nuevo": "SUSTENTADO"}

    try:
        return await asyncio.to_thread(_update)
    except OcrError:
        raise
    except Exception as exc:
        raise OcrError(f"Error al actualizar comprobante: {exc}") from exc


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------


async def _run_vision_llm(
    image_bytes: bytes, mime_type: str, tenant_id: str
) -> OcrExtraction:
    """Call the OCR vision model via OpenRouter and parse structured JSON output.

    OCR is server-only (browser on-device tiers are text-only), so the tenant
    flag selects *which server model* runs: Gemma 4 grande by default
    (``google/gemma-4-31b-it``), or OpenAI vision. Whichever model is not
    selected is used as an automatic fallback when the primary call fails —
    e.g. if OpenRouter does not expose ``image_url`` for the gemma model, or the
    model refuses the image (grilling 2026-07-25, Q5). Both models are reached
    through OpenRouter, honoring the "LLM calls only through OpenRouter"
    invariant.
    """
    b64 = base64.standard_b64encode(image_bytes).decode()
    data_url = f"data:{mime_type};base64,{b64}"

    messages = [
        {"role": "system", "content": _SYSTEM_PROMPT},
        {
            "role": "user",
            "content": [
                {
                    "type": "image_url",
                    "image_url": {"url": data_url, "detail": "high"},
                },
                {"type": "text", "text": _USER_PROMPT},
            ],
        },
    ]

    flags = get_tenant_flags(tenant_id)
    primary_model, fallback_model = resolve_ocr_models(flags)

    # Try the selected model first, then the other one as automatic fallback.
    models_to_try = [primary_model]
    if fallback_model != primary_model:
        models_to_try.append(fallback_model)

    last_error: LLMError | None = None
    for i, model in enumerate(models_to_try):
        try:
            response = await chat_completion(
                messages=messages,
                model=model,
                temperature=0.0,
                max_tokens=1024,
            )
        except LLMError as exc:
            last_error = exc
            logger.warning("OCR vision model %s failed: %s", model, exc)
            continue

        if i > 0:
            logger.warning(
                "OCR primary model %s failed; served with fallback %s",
                primary_model,
                model,
            )
        raw_content = response["choices"][0]["message"].get("content", "")
        return _parse_llm_response(raw_content)

    raise OcrError(f"Error del modelo de visión: {last_error}")


def _parse_llm_response(raw: str) -> OcrExtraction:
    """Parse the LLM JSON response into an OcrExtraction."""
    # Strip markdown code fences if present
    text = raw.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        text = "\n".join(lines[1:-1] if lines[-1].strip() == "```" else lines[1:])

    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        # Attempt to extract JSON substring
        start = text.find("{")
        end = text.rfind("}") + 1
        if start >= 0 and end > start:
            try:
                data = json.loads(text[start:end])
            except json.JSONDecodeError as exc:
                raise OcrError(
                    "No se pudo interpretar la respuesta del modelo de visión. "
                    "Intenta con una imagen más nítida."
                ) from exc
        else:
            raise OcrError(
                "La imagen no contiene un comprobante legible o "
                "la calidad es insuficiente para extraer datos."
            )

    def _f(key: str, default=None):
        v = data.get(key)
        return v if v not in (None, "", "null") else default

    return OcrExtraction(
        tipo_cp=_f("tipo_cp"),
        serie=_f("serie"),
        numero=_str_numero(_f("numero")),
        fecha_emision=_f("fecha_emision"),
        ruc_emisor=_f("ruc_emisor"),
        razon_social_emisor=_f("razon_social_emisor"),
        ruc_receptor=_f("ruc_receptor"),
        razon_social_receptor=_f("razon_social_receptor"),
        base_imponible=_safe_float(data.get("base_imponible")),
        igv=_safe_float(data.get("igv")),
        total=_safe_float(data.get("total")),
        moneda=_f("moneda") or "PEN",
        clasif_bienes_serv=_f("clasif_bienes_serv"),
        detraccion_pct=_safe_float(data.get("detraccion_pct")),
        confidence=_safe_float(data.get("confidence")) or 0.0,
        raw_notes=_f("raw_notes"),
    )


def _str_numero(v: Any) -> str | None:
    """Normalize comprobante número — strip leading zeros optionally, keep as string."""
    if v is None:
        return None
    return str(v).strip()


def _safe_float(v: Any) -> float | None:
    if v is None:
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


async def _find_sire_match(
    tenant_id: str,
    serie: str | None,
    numero: str | None,
    tipo_cp: str | None,
    ruc_emisor: str | None,
) -> tuple[str | None, str | None]:
    """Look up a comprobante in the DB matching extracted serie+numero (and optionally ruc).

    Returns (comprobante_id, estado_tesorito) or (None, None).
    """
    if not serie or not numero:
        return None, None

    def _query():
        from supabase import create_client
        sb = create_client(settings.supabase_url, settings.supabase_service_role_key)
        q = (
            sb.table("comprobantes")
            .select("id, estado_tesorito")
            .eq("tenant_id", tenant_id)
            .eq("serie", serie)
        )
        # Normalize numero for matching — try both padded and unpadded
        padded = numero.zfill(8)
        unpadded = numero.lstrip("0") or "0"
        # Use ilike to match either format
        q = q.in_("numero", [numero, padded, unpadded])
        if tipo_cp:
            q = q.eq("tipo_cp", tipo_cp)
        # Prefer COMPRA origin (most common capture scenario: supplier invoice)
        result = q.limit(1).execute()
        if result.data:
            row = result.data[0]
            return row["id"], row["estado_tesorito"]
        # Fallback: try by ruc_contraparte if ruc_emisor provided
        if ruc_emisor:
            r2 = (
                sb.table("comprobantes")
                .select("id, estado_tesorito")
                .eq("tenant_id", tenant_id)
                .eq("ruc_contraparte", ruc_emisor)
                .in_("numero", [numero, padded, unpadded])
                .limit(1)
                .execute()
            )
            if r2.data:
                row = r2.data[0]
                return row["id"], row["estado_tesorito"]
        return None, None

    try:
        return await asyncio.to_thread(_query)
    except Exception as exc:
        logger.warning("SIRE match query failed: %s", exc)
        return None, None


async def _upload_to_storage(
    image_bytes: bytes,
    mime_type: str,
    tenant_id: str,
    document_id: str,
) -> str | None:
    """Upload image to Supabase Storage bucket 'comprobantes'. Returns storage path or None."""
    ext = mime_type.split("/")[-1].replace("jpeg", "jpg")
    path = f"{tenant_id}/{document_id}.{ext}"

    def _upload():
        from supabase import create_client
        sb = create_client(settings.supabase_url, settings.supabase_service_role_key)
        sb.storage.from_("comprobantes").upload(
            path=path,
            file=image_bytes,
            file_options={"content-type": mime_type, "upsert": "true"},
        )
        return path

    try:
        return await asyncio.to_thread(_upload)
    except Exception as exc:
        logger.warning("Storage upload failed (non-fatal): %s", exc)
        return None  # Storage is optional for MVP


async def _save_document_record(
    document_id: str,
    tenant_id: str,
    comprobante_id: str | None,
    storage_path: str | None,
    ocr_json: dict,
) -> None:
    """Persist document row in the `documents` table."""
    def _insert():
        from supabase import create_client
        sb = create_client(settings.supabase_url, settings.supabase_service_role_key)
        sb.table("documents").insert({
            "id": document_id,
            "tenant_id": tenant_id,
            "comprobante_id": comprobante_id,
            "storage_path": storage_path,
            "kind": "COMPROBANTE_FOTO",
            "ocr_json": ocr_json,
        }).execute()

    try:
        await asyncio.to_thread(_insert)
    except Exception as exc:
        logger.warning("Document record save failed: %s", exc)


def _extraction_to_dict(e: OcrExtraction) -> dict:
    return {
        "tipo_cp": e.tipo_cp,
        "serie": e.serie,
        "numero": e.numero,
        "fecha_emision": e.fecha_emision,
        "ruc_emisor": e.ruc_emisor,
        "razon_social_emisor": e.razon_social_emisor,
        "ruc_receptor": e.ruc_receptor,
        "razon_social_receptor": e.razon_social_receptor,
        "base_imponible": e.base_imponible,
        "igv": e.igv,
        "total": e.total,
        "moneda": e.moneda,
        "clasif_bienes_serv": e.clasif_bienes_serv,
        "detraccion_pct": e.detraccion_pct,
        "confidence": e.confidence,
        "raw_notes": e.raw_notes,
    }