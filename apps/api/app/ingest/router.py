from __future__ import annotations

import asyncio
from datetime import UTC

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

from app.core.config import settings
from app.core.deps import TenantContext, get_current_tenant
from app.ingest.sire_client import SireClient, SireClientError
from app.ingest.sunat_auth import SunatAuthClient, SunatAuthError

router = APIRouter(prefix="/api/ingest", tags=["ingest"])


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------


class SireSyncRequest(BaseModel):
    periodo: str  # "202606"


class SireSyncResponse(BaseModel):
    comprobantes_imported: int
    periodo: str


class ComprobanteOut(BaseModel):
    id: str
    origen: str
    tipo_cp: str | None
    serie: str | None
    numero: str | None
    fecha_emision: str | None
    fecha_vcto: str | None
    ruc_contraparte: str | None
    razon_social_contraparte: str | None
    total: float | None
    moneda: str
    estado_tesorito: str
    periodo: str | None


class UploadBankStatementResponse(BaseModel):
    movements_imported: int


class OcrExtractionOut(BaseModel):
    tipo_cp: str | None
    serie: str | None
    numero: str | None
    fecha_emision: str | None
    ruc_emisor: str | None
    razon_social_emisor: str | None
    ruc_receptor: str | None
    razon_social_receptor: str | None
    base_imponible: float | None
    igv: float | None
    total: float | None
    moneda: str
    clasif_bienes_serv: str | None
    detraccion_pct: float | None
    confidence: float
    raw_notes: str | None


class OcrResponse(BaseModel):
    document_id: str
    extraction: OcrExtractionOut
    comprobante_id: str | None
    sire_match: bool
    estado_previo: str | None
    storage_path: str | None


class SustentaRequest(BaseModel):
    document_id: str


class SustentaResponse(BaseModel):
    success: bool
    estado_anterior: str
    estado_nuevo: str


class CredentialStatusResponse(BaseModel):
    has_credentials: bool
    is_active: bool = False
    usuario_sol: str | None = None
    last_synced_at: str | None = None


class SaveCredentialsRequest(BaseModel):
    client_id: str
    client_secret: str
    usuario_sol: str
    clave_sol: str


class SaveCredentialsResponse(BaseModel):
    success: bool
    message: str


# ---------------------------------------------------------------------------
# SUNAT Credentials — GET / POST / DELETE
# ---------------------------------------------------------------------------


@router.get("/credentials", response_model=CredentialStatusResponse)
async def get_credentials(tenant: TenantContext = Depends(get_current_tenant)):
    def _query():
        return (
            _sb()
            .table("sunat_credentials")
            .select("id, usuario_sol_enc, is_active, last_synced_at")
            .eq("tenant_id", tenant.tenant_id)
            .maybe_single()
            .execute()
        )

    try:
        resp = await asyncio.to_thread(_query)
    except Exception:
        return CredentialStatusResponse(has_credentials=False)

    if not resp.data:
        return CredentialStatusResponse(has_credentials=False)
    row = resp.data
    masked = "••••" + row["usuario_sol_enc"][-4:] if row.get("usuario_sol_enc") else None
    return CredentialStatusResponse(
        has_credentials=True,
        is_active=row.get("is_active", False),
        usuario_sol=masked,
        last_synced_at=row.get("last_synced_at"),
    )


@router.post("/credentials", response_model=SaveCredentialsResponse)
async def save_credentials(
    req: SaveCredentialsRequest,
    tenant: TenantContext = Depends(get_current_tenant),
):
    data = {
        "tenant_id": tenant.tenant_id,
        "client_id_enc": req.client_id,
        "client_secret_enc": req.client_secret,
        "usuario_sol_enc": req.usuario_sol,
        "clave_sol_enc": req.clave_sol,
        "is_active": True,
    }

    def _upsert():
        sb = _sb()
        existing = (
            sb.table("sunat_credentials")
            .select("id")
            .eq("tenant_id", tenant.tenant_id)
            .maybe_single()
            .execute()
        )
        if existing.data:
            sb.table("sunat_credentials").update(
                {k: v for k, v in data.items() if k != "tenant_id"}
            ).eq("tenant_id", tenant.tenant_id).execute()
        else:
            sb.table("sunat_credentials").insert(data).execute()

    try:
        await asyncio.to_thread(_upsert)
    except Exception as exc:
        raise HTTPException(500, f"Error al guardar credenciales: {exc}") from exc

    return SaveCredentialsResponse(success=True, message="Credenciales guardadas correctamente")


@router.delete("/credentials")
async def delete_credentials(tenant: TenantContext = Depends(get_current_tenant)):
    def _deactivate():
        _sb().table("sunat_credentials").update({"is_active": False}).eq(
            "tenant_id", tenant.tenant_id
        ).execute()

    try:
        await asyncio.to_thread(_deactivate)
    except Exception as exc:
        raise HTTPException(500, f"Error al desactivar credenciales: {exc}") from exc

    return {"success": True}


# ---------------------------------------------------------------------------
# POST /api/ingest/sync
# ---------------------------------------------------------------------------


@router.post("/sync", response_model=SireSyncResponse)
async def sync_sire(
    req: SireSyncRequest,
    tenant: TenantContext = Depends(get_current_tenant),
):
    auth = SunatAuthClient(tenant.tenant_id)

    try:
        ruc = await _get_tenant_ruc(tenant.tenant_id)
        client = SireClient(auth=auth, ruc=ruc)

        async def _fetch_all():
            rvie = await client.fetch_rvie(req.periodo)
            rce = await client.fetch_rce(req.periodo)
            return rvie, rce

        rvie_items, rce_items = await asyncio.wait_for(_fetch_all(), timeout=60.0)
    except asyncio.TimeoutError as exc:
        raise HTTPException(504, "SUNAT/SIRE request timed out after 60 seconds") from exc
    except SunatAuthError as exc:
        raise HTTPException(502, f"SUNAT credentials error: {exc}") from exc
    except SireClientError as exc:
        raise HTTPException(502, f"SIRE API error: {exc}") from exc

    def _has_data(cp: dict) -> bool:
        """Skip rows where all SIRE fields are empty (CSV column name mismatch)."""
        return any(cp.get(k) for k in ("tipo_cp", "serie", "numero", "fecha_emision", "ruc_contraparte", "total"))

    comprobantes = [
        cp for cp in (
            client.map_rvie_to_comprobante(item, tenant.tenant_id, req.periodo)
            for item in rvie_items
        ) if _has_data(cp)
    ] + [
        cp for cp in (
            client.map_rce_to_comprobante(item, tenant.tenant_id, req.periodo)
            for item in rce_items
        ) if _has_data(cp)
    ]

    imported = await _upsert_comprobantes(tenant.tenant_id, comprobantes)
    await _update_last_synced(tenant.tenant_id)

    return SireSyncResponse(comprobantes_imported=imported, periodo=req.periodo)


# ---------------------------------------------------------------------------
# GET /api/ingest/comprobantes
# ---------------------------------------------------------------------------


@router.get("/comprobantes", response_model=list[ComprobanteOut])
async def list_comprobantes(
    estado: str | None = None,
    periodo: str | None = None,
    origen: str | None = None,
    limit: int = 50,
    offset: int = 0,
    tenant: TenantContext = Depends(get_current_tenant),
):
    try:
        def _query():
            sb = _sb()
            q = (
                sb.table("comprobantes")
                .select(
                    "id, origen, tipo_cp, serie, numero, fecha_emision, fecha_vcto, "
                    "ruc_contraparte, razon_social_contraparte, total, moneda, "
                    "estado_tesorito, periodo"
                )
                .eq("tenant_id", tenant.tenant_id)
            )
            if estado:
                q = q.eq("estado_tesorito", estado)
            if periodo:
                q = q.eq("periodo", periodo)
            if origen:
                q = q.eq("origen", origen)
            return q.order("fecha_emision", desc=True).range(offset, offset + limit - 1).execute()

        response = await asyncio.to_thread(_query)
        return response.data or []

    except Exception as exc:
        raise HTTPException(500, f"Database error: {exc}") from exc


# ---------------------------------------------------------------------------
# POST /api/ingest/upload-bank-statement
# ---------------------------------------------------------------------------


@router.post("/upload-bank-statement", response_model=UploadBankStatementResponse)
async def upload_bank_statement(
    file: UploadFile = File(...),
    banco: str = Form(...),
    tenant: TenantContext = Depends(get_current_tenant),
):
    from app.ingest.bank_parser import BankParser, ParseError

    if file.size and file.size > 10 * 1024 * 1024:
        raise HTTPException(413, "File too large — maximum 10 MB")

    content_type = file.content_type or ""
    filename = file.filename or ""
    is_excel = "spreadsheet" in content_type or "excel" in content_type or filename.endswith((".xlsx", ".xls"))
    is_pdf = "pdf" in content_type or filename.endswith(".pdf")

    if not (is_excel or is_pdf):
        raise HTTPException(415, "Unsupported file type — upload PDF or Excel")

    raw = await file.read()
    parser = BankParser()

    try:
        movements = parser.parse_excel(raw, banco) if is_excel else parser.parse_pdf(raw, banco)
    except ParseError as exc:
        raise HTTPException(422, f"Could not parse bank statement: {exc}") from exc

    imported = await _upsert_bank_movements(tenant.tenant_id, movements)
    return UploadBankStatementResponse(movements_imported=imported)


# ---------------------------------------------------------------------------
# POST /api/ingest/ocr
# ---------------------------------------------------------------------------


@router.post("/ocr", response_model=OcrResponse)
async def ocr_comprobante(
    file: UploadFile = File(...),
    tenant: TenantContext = Depends(get_current_tenant),
):
    """Extract comprobante data from an image using multimodal OCR."""
    from app.ingest.ocr import OcrError, extract_from_image

    if file.size and file.size > 20 * 1024 * 1024:
        raise HTTPException(413, "Imagen demasiado grande — máximo 20 MB")

    mime_type = (file.content_type or "").lower()
    if mime_type not in {"image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"}:
        # Try to infer from filename
        fname = (file.filename or "").lower()
        if fname.endswith(".jpg") or fname.endswith(".jpeg"):
            mime_type = "image/jpeg"
        elif fname.endswith(".png"):
            mime_type = "image/png"
        elif fname.endswith(".webp"):
            mime_type = "image/webp"
        else:
            raise HTTPException(415, "Tipo no soportado — sube JPG, PNG o WEBP")

    image_bytes = await file.read()

    try:
        result = await extract_from_image(
            image_bytes=image_bytes,
            mime_type=mime_type,
            tenant_id=tenant.tenant_id,
        )
    except OcrError as exc:
        raise HTTPException(422, str(exc)) from exc

    return OcrResponse(
        document_id=result.document_id,
        extraction=OcrExtractionOut(**result.extraction.__dict__),
        comprobante_id=result.comprobante_id,
        sire_match=result.sire_match,
        estado_previo=result.estado_previo,
        storage_path=result.storage_path,
    )


# ---------------------------------------------------------------------------
# POST /api/ingest/comprobantes/{id}/sustenta
# ---------------------------------------------------------------------------


@router.post("/comprobantes/{comprobante_id}/sustenta", response_model=SustentaResponse)
async def sustenta_comprobante(
    comprobante_id: str,
    req: SustentaRequest,
    tenant: TenantContext = Depends(get_current_tenant),
):
    """Confirm OCR result and transition comprobante NO_VALIDADO → SUSTENTADO.

    This is the human-approval step — never done automatically.
    """
    from app.ingest.ocr import OcrError, confirm_sustentado

    try:
        result = await confirm_sustentado(
            document_id=req.document_id,
            comprobante_id=comprobante_id,
            tenant_id=tenant.tenant_id,
        )
    except OcrError as exc:
        raise HTTPException(422, str(exc)) from exc

    return SustentaResponse(
        success=True,
        estado_anterior=result["estado_anterior"],
        estado_nuevo=result["estado_nuevo"],
    )


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------


def _sb():
    """Return a Supabase service-role client."""
    from supabase import create_client
    return create_client(settings.supabase_url, settings.supabase_service_role_key)


async def _get_tenant_ruc(tenant_id: str) -> str:
    if settings.sunat_mock:
        return "20512345678"
    try:
        def _query():
            return _sb().table("tenants").select("ruc").eq("id", tenant_id).single().execute()
        resp = await asyncio.to_thread(_query)
        return resp.data["ruc"]
    except Exception:
        return "20000000000"


async def _upsert_comprobantes(tenant_id: str, comprobantes: list[dict]) -> int:
    if not comprobantes:
        return 0
    try:
        def _do():
            _sb().table("comprobantes").upsert(
                comprobantes,
                on_conflict="tenant_id,serie,numero,tipo_cp",
                ignore_duplicates=False,
            ).execute()
        await asyncio.to_thread(_do)
        return len(comprobantes)
    except Exception as exc:
        raise HTTPException(500, f"Failed to persist comprobantes: {exc}") from exc


async def _update_last_synced(tenant_id: str) -> None:
    if settings.sunat_mock:
        return
    try:
        from datetime import datetime
        _sb().table("sunat_credentials").update(
            {"last_synced_at": datetime.now(tz=UTC).isoformat()}
        ).eq("tenant_id", tenant_id).execute()
    except Exception:
        pass  # Non-fatal — sync still succeeded


async def _upsert_bank_movements(tenant_id: str, movements: list[dict]) -> int:
    if not movements:
        return 0
    rows = [{**m, "tenant_id": tenant_id} for m in movements]
    try:
        def _do():
            _sb().table("bank_movements").upsert(
                rows,
                on_conflict="tenant_id,nro_operacion,fecha",
                ignore_duplicates=False,
            ).execute()
        await asyncio.to_thread(_do)
        return len(rows)
    except Exception as exc:
        raise HTTPException(500, f"Failed to persist bank movements: {exc}") from exc
