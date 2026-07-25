from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.captura.schemas import (
    ApproveRequest,
    ApproveResponse,
    CaptureDocumentOut,
    OcrResult,
    UploadResponse,
)
from app.core.config import settings
from app.core.deps import TenantContext, get_current_tenant

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/captura", tags=["captura"])

ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp", "application/pdf"}
MAX_FILE_SIZE = 10 * 1024 * 1024
# A document still in PROCESSING after this long is considered abandoned.
STUCK_AFTER_MINUTES = 15


# ---------------------------------------------------------------------------
# POST /api/captura/upload
# ---------------------------------------------------------------------------


@router.post("/upload", response_model=UploadResponse)
async def upload_document(
    file: UploadFile = File(...),
    tenant: TenantContext = Depends(get_current_tenant),
):
    content_type = file.content_type or ""
    filename = file.filename or "document"

    if content_type not in ALLOWED_MIME:
        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
        mime_map = {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "webp": "image/webp", "pdf": "application/pdf"}
        content_type = mime_map.get(ext, content_type)
        if content_type not in ALLOWED_MIME:
            raise HTTPException(415, "Tipo de archivo no soportado. Sube JPG, PNG, WebP o PDF.")

    raw = await file.read()
    if len(raw) > MAX_FILE_SIZE:
        raise HTTPException(413, "Archivo demasiado grande — máximo 10 MB")

    doc_id = str(uuid.uuid4())
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "bin"
    storage_path = f"{tenant.tenant_id}/{doc_id}.{ext}"

    sb = _sb()

    def _upload_to_storage():
        sb.storage.from_("captura-docs").upload(
            storage_path, raw, {"content-type": content_type}
        )

    try:
        await asyncio.to_thread(_upload_to_storage)
    except Exception as exc:
        raise HTTPException(500, f"Error al subir archivo: {exc}") from exc

    row = {
        "id": doc_id,
        "tenant_id": tenant.tenant_id,
        "storage_path": storage_path,
        "filename": filename,
        "mime_type": content_type,
        "file_size_bytes": len(raw),
        "status": "UPLOADED",
    }

    def _insert_row():
        sb.table("capture_documents").insert(row).execute()

    try:
        await asyncio.to_thread(_insert_row)
    except Exception as exc:
        raise HTTPException(500, f"Error al registrar documento: {exc}") from exc

    from app.captura.processor import process_document
    asyncio.create_task(process_document(doc_id, tenant.tenant_id, storage_path))

    return UploadResponse(id=doc_id, status="UPLOADED")


# ---------------------------------------------------------------------------
# GET /api/captura/documents
# ---------------------------------------------------------------------------


@router.get("/documents", response_model=list[CaptureDocumentOut])
async def list_documents(
    status: str | None = None,
    limit: int = 50,
    offset: int = 0,
    tenant: TenantContext = Depends(get_current_tenant),
):
    def _query():
        sb = _sb()
        q = (
            sb.table("capture_documents")
            .select("*")
            .eq("tenant_id", tenant.tenant_id)
        )
        if status:
            q = q.eq("status", status)
        return q.order("created_at", desc=True).range(offset, offset + limit - 1).execute()

    try:
        resp = await asyncio.to_thread(_query)
    except Exception as exc:
        raise HTTPException(500, f"Error al listar documentos: {exc}") from exc

    docs = resp.data or []
    return [_enrich_doc(d) for d in docs]


# ---------------------------------------------------------------------------
# GET /api/captura/documents/{id}
# ---------------------------------------------------------------------------


@router.get("/documents/{doc_id}", response_model=CaptureDocumentOut)
async def get_document(
    doc_id: str,
    tenant: TenantContext = Depends(get_current_tenant),
):
    def _query():
        return (
            _sb()
            .table("capture_documents")
            .select("*")
            .eq("id", doc_id)
            .eq("tenant_id", tenant.tenant_id)
            .maybe_single()
            .execute()
        )

    try:
        resp = await asyncio.to_thread(_query)
    except Exception as exc:
        raise HTTPException(500, f"Error al obtener documento: {exc}") from exc

    if not resp.data:
        raise HTTPException(404, "Documento no encontrado")
    return _enrich_doc(resp.data)


# ---------------------------------------------------------------------------
# POST /api/captura/documents/{id}/approve
# ---------------------------------------------------------------------------


@router.post("/documents/{doc_id}/approve", response_model=ApproveResponse)
async def approve_document(
    doc_id: str,
    req: ApproveRequest | None = None,
    tenant: TenantContext = Depends(get_current_tenant),
):
    def _get():
        return (
            _sb()
            .table("capture_documents")
            .select("*")
            .eq("id", doc_id)
            .eq("tenant_id", tenant.tenant_id)
            .maybe_single()
            .execute()
        )

    resp = await asyncio.to_thread(_get)
    if not resp.data:
        raise HTTPException(404, "Documento no encontrado")

    doc = resp.data
    if doc["status"] != "OCR_DONE":
        raise HTTPException(
            409, f"El documento está en estado '{doc['status']}', se requiere 'OCR_DONE'"
        )

    ocr: dict = doc.get("ocr_result") or {}
    cuenta = (req.cuenta_aprobada if req and req.cuenta_aprobada else doc.get("cuenta_sugerida"))

    comprobante_id, match_type = await _match_or_create_comprobante(
        tenant.tenant_id, ocr, doc_id
    )

    def _approve():
        _sb().table("capture_documents").update({
            "status": "APPROVED",
            "cuenta_aprobada": cuenta,
            "comprobante_id": comprobante_id,
        }).eq("id", doc_id).eq("tenant_id", tenant.tenant_id).execute()

    await asyncio.to_thread(_approve)

    return ApproveResponse(
        id=doc_id,
        status="APPROVED",
        comprobante_id=comprobante_id,
        match_type=match_type,
    )


# ---------------------------------------------------------------------------
# POST /api/captura/documents/{id}/reject
# ---------------------------------------------------------------------------


@router.post("/documents/{doc_id}/reject")
async def reject_document(
    doc_id: str,
    tenant: TenantContext = Depends(get_current_tenant),
):
    def _reject():
        result = (
            _sb()
            .table("capture_documents")
            .update({"status": "REJECTED"})
            .eq("id", doc_id)
            .eq("tenant_id", tenant.tenant_id)
            .in_("status", ["OCR_DONE", "FAILED"])
            .execute()
        )
        return result

    resp = await asyncio.to_thread(_reject)
    if not (resp.data):
        raise HTTPException(404, "Documento no encontrado o no rechazable")
    return {"id": doc_id, "status": "REJECTED"}


# ---------------------------------------------------------------------------
# POST /api/captura/documents/{id}/retry
# ---------------------------------------------------------------------------


@router.post("/documents/{doc_id}/retry", response_model=UploadResponse)
async def retry_document(
    doc_id: str,
    tenant: TenantContext = Depends(get_current_tenant),
):
    def _get():
        return (
            _sb()
            .table("capture_documents")
            .select("id, storage_path, status")
            .eq("id", doc_id)
            .eq("tenant_id", tenant.tenant_id)
            .maybe_single()
            .execute()
        )

    resp = await asyncio.to_thread(_get)
    if not resp.data:
        raise HTTPException(404, "Documento no encontrado")
    if resp.data["status"] != "FAILED":
        raise HTTPException(409, "Solo se puede reintentar documentos con estado FAILED")

    def _reset():
        _sb().table("capture_documents").update({
            "status": "UPLOADED",
            "error_message": None,
            "ocr_result": None,
            "cuenta_sugerida": None,
            "razon_clasificacion": None,
            "confianza_ocr": None,
        }).eq("id", doc_id).eq("tenant_id", tenant.tenant_id).execute()

    await asyncio.to_thread(_reset)

    from app.captura.processor import process_document
    asyncio.create_task(
        process_document(doc_id, tenant.tenant_id, resp.data["storage_path"])
    )

    return UploadResponse(id=doc_id, status="UPLOADED")


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------


def _sb():
    from supabase import create_client
    return create_client(settings.supabase_url, settings.supabase_service_role_key)


def _enrich_doc(row: dict) -> dict:
    """Add thumbnail_url from Supabase Storage signed URL."""
    if row.get("storage_path"):
        try:
            signed = _sb().storage.from_("captura-docs").create_signed_url(
                row["storage_path"], 3600
            )
            row["thumbnail_url"] = signed.get("signedURL")
        except Exception:
            row["thumbnail_url"] = None
    return row


async def _match_or_create_comprobante(
    tenant_id: str, ocr: dict, capture_doc_id: str
) -> tuple[str, str]:
    """Try to match against SIRE comprobantes, or create a new one.

    Returns (comprobante_id, match_type).
    """
    sb = _sb()
    ruc = ocr.get("ruc_emisor")
    serie = ocr.get("serie")
    numero = ocr.get("numero")

    if ruc and serie and numero:
        def _find_match():
            return (
                sb.table("comprobantes")
                .select("id")
                .eq("tenant_id", tenant_id)
                .eq("ruc_contraparte", ruc)
                .eq("serie", serie)
                .eq("numero", numero)
                .execute()
            )

        resp = await asyncio.to_thread(_find_match)
        matches = resp.data or []

        if len(matches) == 1:
            comp_id = matches[0]["id"]
            def _update_sire():
                sb.table("comprobantes").update({
                    "estado_tesorito": "SUSTENTADO",
                }).eq("id", comp_id).eq("tenant_id", tenant_id).execute()
            await asyncio.to_thread(_update_sire)
            return comp_id, "sire_match"

        if len(matches) > 1:
            comp_id = await _create_comprobante(sb, tenant_id, ocr)
            return comp_id, "ambiguous_created"

    comp_id = await _create_comprobante(sb, tenant_id, ocr)
    return comp_id, "created"


async def _create_comprobante(sb, tenant_id: str, ocr: dict) -> str:
    """Create a new comprobante from OCR data."""
    comp_id = str(uuid.uuid4())
    row = {
        "id": comp_id,
        "tenant_id": tenant_id,
        "origen": "CAPTURA",
        "tipo_cp": ocr.get("tipo_comprobante"),
        "serie": ocr.get("serie"),
        "numero": ocr.get("numero"),
        "fecha_emision": ocr.get("fecha_emision"),
        "fecha_vcto": ocr.get("fecha_vcto"),
        "ruc_contraparte": ocr.get("ruc_emisor"),
        "razon_social_contraparte": ocr.get("razon_social_emisor"),
        "base_imponible": ocr.get("subtotal"),
        "igv": ocr.get("igv"),
        "total": ocr.get("total"),
        "moneda": ocr.get("moneda", "PEN"),
        "estado_tesorito": "NO_VALIDADO",
    }

    def _insert():
        sb.table("comprobantes").insert(row).execute()

    await asyncio.to_thread(_insert)
    return comp_id


async def _ensure_storage_bucket() -> None:
    """Create the captura-docs bucket if it doesn't exist."""
    sb = _sb()
    try:
        def _create():
            existing = [b.name for b in sb.storage.list_buckets()]
            if "captura-docs" not in existing:
                sb.storage.create_bucket(
                    "captura-docs",
                    options={"public": False, "file_size_limit": 10 * 1024 * 1024},
                )
                logger.info("Created storage bucket 'captura-docs'")
        await asyncio.to_thread(_create)
    except Exception:
        logger.warning("Could not ensure captura-docs bucket", exc_info=True)


async def recover_stuck_documents() -> None:
    """Ensure bucket exists and re-enqueue stuck documents."""
    await _ensure_storage_bucket()
    sb = _sb()

    def _find_stuck():
        # Only documents that have been PROCESSING for a while are actually
        # stuck. Without this window a cold start would grab documents another
        # instance (or another Cloud Run service sharing this database) is
        # processing right now, and re-run the vision model on them.
        cutoff = datetime.now(UTC) - timedelta(minutes=STUCK_AFTER_MINUTES)
        return (
            sb.table("capture_documents")
            .select("id, tenant_id, storage_path")
            .eq("status", "PROCESSING")
            .lt("created_at", cutoff.isoformat())
            .execute()
        )

    try:
        resp = await asyncio.to_thread(_find_stuck)
    except Exception:
        logger.warning("Could not check for stuck documents", exc_info=True)
        return

    stuck = resp.data or []
    if not stuck:
        return

    logger.info("Recovering %d stuck capture documents", len(stuck))
    from app.captura.processor import process_document
    for doc in stuck:
        asyncio.create_task(
            process_document(doc["id"], doc["tenant_id"], doc["storage_path"])
        )
