from __future__ import annotations

from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.deps import TenantContext, get_current_tenant

router = APIRouter(prefix="/api/approvals", tags=["approvals"])


class ApprovalOut(BaseModel):
    id: str
    comprobante_id: str
    comprobante_numero: str
    comprobante_tipo: str
    contraparte: str
    total: float
    moneda: str
    score: float
    score_label: str
    bank_movements_preview: list[str]
    suggested_at: str
    dias_pendiente: int


class ApprovalActionResponse(BaseModel):
    status: str


_TIPO_LABELS = {"01": "Factura", "03": "Boleta", "07": "NC", "08": "ND"}


@router.get("/pending", response_model=list[ApprovalOut])
async def list_pending(
    tenant: TenantContext = Depends(get_current_tenant),
):
    sb = _get_supabase()

    recs = (
        sb.table("reconciliations")
        .select(
            "id, comprobante_id, score, created_at, "
            "comprobantes(serie, numero, tipo_cp, razon_social_contraparte, total, moneda), "
            "reconciliation_lines(bank_movement_id)"
        )
        .eq("tenant_id", tenant.tenant_id)
        .eq("estado", "SUGERIDO")
        .order("created_at", desc=False)
        .execute()
    ).data or []

    result = []
    today = date.today()

    for rec in recs:
        cp = rec.get("comprobantes") or {}
        lines = rec.get("reconciliation_lines") or []
        bm_ids = [ln["bank_movement_id"] for ln in lines]

        glosas: list[str] = []
        if bm_ids:
            bms = (
                sb.table("bank_movements")
                .select("glosa")
                .in_("id", bm_ids)
                .execute()
            ).data or []
            glosas = [b["glosa"] or "" for b in bms]

        suggested_at_str = rec["created_at"]
        try:
            suggested_dt = datetime.fromisoformat(suggested_at_str.replace("Z", "+00:00"))
            dias = (today - suggested_dt.date()).days
        except Exception:
            dias = 0

        score = float(rec["score"])
        score_label = "Alta confianza" if score >= 0.85 else "Confianza media"

        tipo_cp = cp.get("tipo_cp") or ""
        serie = cp.get("serie") or ""
        numero = cp.get("numero") or ""

        result.append(
            ApprovalOut(
                id=rec["id"],
                comprobante_id=rec["comprobante_id"],
                comprobante_numero=f"{serie}-{numero}",
                comprobante_tipo=_TIPO_LABELS.get(tipo_cp, tipo_cp),
                contraparte=cp.get("razon_social_contraparte") or "",
                total=float(cp.get("total") or 0),
                moneda=cp.get("moneda") or "PEN",
                score=score,
                score_label=score_label,
                bank_movements_preview=glosas,
                suggested_at=suggested_at_str,
                dias_pendiente=dias,
            )
        )
    return result


@router.post("/{id}/approve", response_model=ApprovalActionResponse)
async def approve(
    id: str,
    tenant: TenantContext = Depends(get_current_tenant),
):
    from app.reconcile.router import _do_approve

    await _do_approve(id, tenant)
    return ApprovalActionResponse(status="CONCILIADO")


@router.post("/{id}/reject", response_model=ApprovalActionResponse)
async def reject(
    id: str,
    tenant: TenantContext = Depends(get_current_tenant),
):
    from app.reconcile.router import _do_reject

    await _do_reject(id, tenant)
    return ApprovalActionResponse(status="RECHAZADO")


def _get_supabase():
    try:
        from supabase import create_client

        from app.core.config import settings

        return create_client(settings.supabase_url, settings.supabase_service_role_key)
    except Exception as exc:
        raise HTTPException(500, f"Database connection error: {exc}") from exc
