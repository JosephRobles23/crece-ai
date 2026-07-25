from __future__ import annotations

import os
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.deps import TenantContext, get_current_tenant

router = APIRouter(prefix="/api/reconcile", tags=["reconcile"])


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------


class ReconcileRunRequest(BaseModel):
    periodo: str | None = None


class ReconcileRunResponse(BaseModel):
    matches_found: int


class SuggestionOut(BaseModel):
    id: str
    comprobante_id: str
    comprobante_numero: str
    comprobante_total: float
    bank_movement_ids: list[str]
    bank_movements_glosa: list[str]
    bank_movements_total: float
    score: float
    score_breakdown: dict
    estado: str
    suggested_at: str


class ReconcileActionRequest(BaseModel):
    reconciliation_id: str


class ReconcileActionResponse(BaseModel):
    status: str


# ---------------------------------------------------------------------------
# POST /api/reconcile/run
# ---------------------------------------------------------------------------


@router.post("/run", response_model=ReconcileRunResponse)
async def run_reconciliation(
    req: ReconcileRunRequest,
    tenant: TenantContext = Depends(get_current_tenant),
):
    from app.reconcile.engine import ReconciliationEngine

    sb = _get_supabase()

    # Load comprobantes PENDIENTE (and VENCIDO) for this tenant
    cp_query = (
        sb.table("comprobantes")
        .select("*")
        .eq("tenant_id", tenant.tenant_id)
        .in_("estado_tesorito", ["PENDIENTE", "VENCIDO"])
    )
    if req.periodo:
        cp_query = cp_query.eq("periodo", req.periodo)
    comprobantes = (cp_query.execute()).data or []

    # Load unreconciled bank movements
    movements = (
        sb.table("bank_movements")
        .select("*")
        .eq("tenant_id", tenant.tenant_id)
        .eq("conciliado", False)
        .execute()
    ).data or []

    # Load existing SUGERIDO reconciliation comprobante_ids to avoid duplicates
    existing = (
        sb.table("reconciliations")
        .select("comprobante_id")
        .eq("tenant_id", tenant.tenant_id)
        .eq("estado", "SUGERIDO")
        .execute()
    ).data or []
    already_suggested = {r["comprobante_id"] for r in existing}

    engine = ReconciliationEngine()
    matches_found = 0

    for cp in comprobantes:
        if cp["id"] in already_suggested:
            continue

        subset_matches = engine.find_subset_matches(cp, movements)
        if not subset_matches:
            continue

        best = subset_matches[0]
        if best.score.total < 0.60:
            continue

        # Write reconciliation + lines
        rec_resp = (
            sb.table("reconciliations")
            .insert({
                "tenant_id": tenant.tenant_id,
                "comprobante_id": cp["id"],
                "score": best.score.total,
                "estado": "SUGERIDO",
            })
            .execute()
        )
        rec_id = rec_resp.data[0]["id"]

        lines = [
            {"reconciliation_id": rec_id, "bank_movement_id": m["id"], "rol": role}
            for m, role in zip(best.movements, best.roles)
        ]
        sb.table("reconciliation_lines").insert(lines).execute()

        # Update comprobante state
        sb.table("comprobantes").update({"estado_tesorito": "SUGERIDO"}).eq("id", cp["id"]).execute()

        matches_found += 1

    return ReconcileRunResponse(matches_found=matches_found)


# ---------------------------------------------------------------------------
# GET /api/reconcile/suggestions
# ---------------------------------------------------------------------------


@router.get("/suggestions", response_model=list[SuggestionOut])
async def list_suggestions(
    tenant: TenantContext = Depends(get_current_tenant),
):
    sb = _get_supabase()

    recs = (
        sb.table("reconciliations")
        .select("*, comprobantes(serie, numero, total), reconciliation_lines(bank_movement_id, rol)")
        .eq("tenant_id", tenant.tenant_id)
        .eq("estado", "SUGERIDO")
        .order("created_at", desc=True)
        .execute()
    ).data or []

    result = []
    for rec in recs:
        cp = rec.get("comprobantes") or {}
        lines = rec.get("reconciliation_lines") or []
        bm_ids = [ln["bank_movement_id"] for ln in lines]

        # Fetch bank movement glosas
        glosas: list[str] = []
        bm_total = 0.0
        if bm_ids:
            bms = (
                sb.table("bank_movements")
                .select("id, glosa, monto")
                .in_("id", bm_ids)
                .execute()
            ).data or []
            glosas = [b["glosa"] or "" for b in bms]
            bm_total = sum(float(b["monto"] or 0) for b in bms)

        serie = cp.get("serie") or ""
        numero = cp.get("numero") or ""
        result.append(
            SuggestionOut(
                id=rec["id"],
                comprobante_id=rec["comprobante_id"],
                comprobante_numero=f"{serie}-{numero}",
                comprobante_total=float(cp.get("total") or 0),
                bank_movement_ids=bm_ids,
                bank_movements_glosa=glosas,
                bank_movements_total=bm_total,
                score=float(rec["score"]),
                score_breakdown={},
                estado=rec["estado"],
                suggested_at=rec["created_at"],
            )
        )
    return result


# ---------------------------------------------------------------------------
# POST /api/reconcile/approve
# ---------------------------------------------------------------------------


@router.post("/approve", response_model=ReconcileActionResponse)
async def approve_match(
    req: ReconcileActionRequest,
    tenant: TenantContext = Depends(get_current_tenant),
):
    await _do_approve(req.reconciliation_id, tenant)
    return ReconcileActionResponse(status="CONCILIADO")


# ---------------------------------------------------------------------------
# POST /api/reconcile/reject
# ---------------------------------------------------------------------------


@router.post("/reject", response_model=ReconcileActionResponse)
async def reject_match(
    req: ReconcileActionRequest,
    tenant: TenantContext = Depends(get_current_tenant),
):
    await _do_reject(req.reconciliation_id, tenant)
    return ReconcileActionResponse(status="RECHAZADO")


# ---------------------------------------------------------------------------
# Shared approval logic (reused by approvals router)
# ---------------------------------------------------------------------------


async def _do_approve(reconciliation_id: str, tenant: TenantContext) -> None:
    sb = _get_supabase()

    rec = (
        sb.table("reconciliations")
        .select("*, reconciliation_lines(bank_movement_id)")
        .eq("id", reconciliation_id)
        .eq("tenant_id", tenant.tenant_id)
        .single()
        .execute()
    ).data

    if not rec:
        raise HTTPException(404, "Reconciliation not found")
    if rec["estado"] != "SUGERIDO":
        raise HTTPException(409, f"Cannot approve — current state is {rec['estado']}")

    now = datetime.now(tz=UTC).isoformat()
    sb.table("reconciliations").update({
        "estado": "CONCILIADO",
        "aprobado_por": tenant.user_id,
        "aprobado_at": now,
    }).eq("id", reconciliation_id).execute()

    sb.table("comprobantes").update({"estado_tesorito": "CONCILIADO"}).eq(
        "id", rec["comprobante_id"]
    ).execute()

    bm_ids = [ln["bank_movement_id"] for ln in (rec.get("reconciliation_lines") or [])]
    if bm_ids:
        sb.table("bank_movements").update({"conciliado": True}).in_("id", bm_ids).execute()


async def _do_reject(reconciliation_id: str, tenant: TenantContext) -> None:
    sb = _get_supabase()

    rec = (
        sb.table("reconciliations")
        .select("comprobante_id, estado")
        .eq("id", reconciliation_id)
        .eq("tenant_id", tenant.tenant_id)
        .single()
        .execute()
    ).data

    if not rec:
        raise HTTPException(404, "Reconciliation not found")
    if rec["estado"] != "SUGERIDO":
        raise HTTPException(409, f"Cannot reject — current state is {rec['estado']}")

    sb.table("reconciliations").update({"estado": "RECHAZADO"}).eq("id", reconciliation_id).execute()
    sb.table("comprobantes").update({"estado_tesorito": "PENDIENTE"}).eq(
        "id", rec["comprobante_id"]
    ).execute()


def _get_supabase():
    if os.getenv("SUNAT_MOCK", "false").lower() == "true":
        raise HTTPException(501, "Reconciliation endpoints require a real Supabase connection")
    try:
        from supabase import create_client

        from app.core.config import settings

        return create_client(settings.supabase_url, settings.supabase_service_role_key)
    except Exception as exc:
        raise HTTPException(500, f"Database connection error: {exc}") from exc
