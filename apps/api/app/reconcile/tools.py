"""Agent tools for the reconcile domain — auto-discovered by the registry."""

from __future__ import annotations

from typing import Any

from app.agent.base_tool import BaseTool, ToolResult
from app.core.deps import TenantContext


class ReconcileTool(BaseTool):
    @property
    def name(self) -> str:
        return "reconcile"

    @property
    def description(self) -> str:
        return (
            "Ejecuta el motor de conciliación y retorna las sugerencias de match entre "
            "comprobantes SUNAT y movimientos bancarios. "
            "Úsalo cuando el usuario diga: 'concilia', 'busca matches', "
            "'qué facturas tienen match', 'revisa la conciliación', 'cruza mis facturas'."
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "periodo": {
                    "type": "string",
                    "description": "Período a conciliar en formato YYYYMM (opcional, ej: 202606)",
                },
            },
            "required": [],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        periodo = kwargs.get("periodo")

        from fastapi import HTTPException

        from app.reconcile.router import ReconcileRunRequest, list_suggestions, run_reconciliation

        req = ReconcileRunRequest(periodo=periodo)
        try:
            await run_reconciliation(req, tenant)
        except HTTPException as exc:
            return ToolResult(content=f"Error al ejecutar conciliación: {exc.detail}")

        try:
            suggestions = await list_suggestions(tenant)
        except HTTPException:
            suggestions = []

        alta = sum(1 for s in suggestions if s.score >= 0.85)
        media = sum(1 for s in suggestions if 0.60 <= s.score < 0.85)
        total = len(suggestions)

        if total == 0:
            return ToolResult(
                content="No encontré sugerencias de conciliación. Asegúrate de haber subido el estado de cuenta del banco.",
                data={"matches_found": 0},
            )

        msg = (
            f"Encontré {total} sugerencias de conciliación"
            + (f" para el período {periodo}" if periodo else "")
            + f". {alta} con alta confianza (≥85%) y {media} con confianza media."
        )
        if alta > 0:
            msg += " ¿Quieres que te muestre las de alta confianza primero?"

        return ToolResult(
            content=msg,
            data={"matches_found": total, "alta_confianza": alta, "media_confianza": media},
        )


class MatchDetailTool(BaseTool):
    @property
    def name(self) -> str:
        return "match_detail"

    @property
    def description(self) -> str:
        return (
            "Muestra el desglose detallado de una sugerencia de conciliación: "
            "score por criterio (monto, contraparte, referencia, fecha, moneda), "
            "movimientos bancarios involucrados y datos del comprobante. "
            "Úsalo cuando el usuario pregunte: '¿por qué ese match?', "
            "'detalle de la conciliación', 'explica el score', 'muéstrame el desglose'."
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "reconciliation_id": {
                    "type": "string",
                    "description": "ID de la sugerencia de conciliación a detallar",
                },
            },
            "required": ["reconciliation_id"],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        reconciliation_id = kwargs.get("reconciliation_id", "")
        if not reconciliation_id:
            return ToolResult(content="Necesito el ID de la sugerencia para mostrar el detalle.")

        from supabase import create_client

        from app.core.config import settings
        from app.reconcile.engine import ReconciliationEngine

        sb = create_client(settings.supabase_url, settings.supabase_service_role_key)

        recon = (
            sb.table("reconciliations")
            .select("*")
            .eq("id", reconciliation_id)
            .eq("tenant_id", tenant.tenant_id)
            .single()
            .execute()
        )
        if not recon.data:
            return ToolResult(content="No encontré esa sugerencia de conciliación.")

        recon_data = recon.data
        comprobante_id = recon_data.get("comprobante_id")

        comp = (
            sb.table("comprobantes")
            .select("*")
            .eq("id", comprobante_id)
            .eq("tenant_id", tenant.tenant_id)
            .single()
            .execute()
        )
        comprobante = comp.data or {}

        lines = (
            sb.table("reconciliation_lines")
            .select("bank_movement_id, rol")
            .eq("reconciliation_id", reconciliation_id)
            .execute()
        )
        line_data = lines.data or []
        bm_ids = [l["bank_movement_id"] for l in line_data]

        movements = []
        if bm_ids:
            bm_res = sb.table("bank_movements").select("*").in_("id", bm_ids).execute()
            movements = bm_res.data or []

        engine = ReconciliationEngine()
        score = engine.score(comprobante, movements)

        role_map = {l["bank_movement_id"]: l["rol"] for l in line_data}

        serie = comprobante.get("serie", "")
        numero = comprobante.get("numero", "")
        razon = comprobante.get("razon_social_contraparte", "N/A")
        total = comprobante.get("total", 0)

        content = (
            f"**Detalle de Conciliación** (Score total: {score.total:.1%})\n\n"
            f"**Comprobante:** {serie}-{numero} | {razon} | S/ {total:,.2f}\n\n"
            f"**Desglose de Score:**\n"
            f"  - Monto (35%): {score.breakdown['monto']:.1%}\n"
            f"  - Contraparte (25%): {score.breakdown['contraparte']:.1%}\n"
            f"  - Referencia (20%): {score.breakdown['referencia']:.1%}\n"
            f"  - Fecha (15%): {score.breakdown['fecha']:.1%}\n"
            f"  - Moneda (5%): {score.breakdown['moneda']:.1%}\n\n"
            f"**Movimientos bancarios ({len(movements)}):**\n"
        )

        for m in movements:
            rol = role_map.get(m["id"], "PAGO_NETO")
            content += f"  - {m.get('banco', 'N/A')} | {m.get('fecha', 'N/A')} | S/ {float(m.get('monto', 0)):,.2f} | {rol}\n"
            if m.get("glosa"):
                content += f"    Glosa: {m['glosa']}\n"

        return ToolResult(
            content=content,
            data={
                "reconciliation_id": reconciliation_id,
                "score_total": score.total,
                "score_breakdown": score.breakdown,
                "comprobante": {
                    "id": comprobante_id,
                    "serie": serie,
                    "numero": numero,
                    "razon_social": razon,
                    "total": total,
                },
                "movements": [
                    {
                        "id": m["id"],
                        "banco": m.get("banco"),
                        "fecha": m.get("fecha"),
                        "monto": float(m.get("monto", 0)),
                        "rol": role_map.get(m["id"], "PAGO_NETO"),
                    }
                    for m in movements
                ],
            },
        )


class ConfirmMatchTool(BaseTool):
    @property
    def name(self) -> str:
        return "confirm_match"

    @property
    def description(self) -> str:
        return (
            "Aprueba o rechaza una sugerencia de conciliación específica. "
            "Úsalo cuando el usuario diga: 'aprueba', 'confirma', 'acepta el match', "
            "'rechaza', 'ese match no es correcto', 'no concuerda'."
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "reconciliation_id": {
                    "type": "string",
                    "description": "ID de la sugerencia de conciliación",
                },
                "action": {
                    "type": "string",
                    "enum": ["approve", "reject"],
                    "description": "Acción: 'approve' para aprobar, 'reject' para rechazar",
                },
            },
            "required": ["reconciliation_id", "action"],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        reconciliation_id = kwargs.get("reconciliation_id", "")
        action = kwargs.get("action", "").lower()

        if not reconciliation_id:
            return ToolResult(content="Necesito el ID de la sugerencia a confirmar.")
        if action not in ("approve", "reject"):
            return ToolResult(content="La acción debe ser 'approve' (aprobar) o 'reject' (rechazar).")

        from fastapi import HTTPException

        from app.reconcile.router import _do_approve, _do_reject

        try:
            if action == "approve":
                await _do_approve(reconciliation_id, tenant)
                return ToolResult(
                    content="Match aprobado. El comprobante queda conciliado y los movimientos bancarios marcados.",
                    data={"reconciliation_id": reconciliation_id, "estado": "CONCILIADO"},
                )
            else:
                await _do_reject(reconciliation_id, tenant)
                return ToolResult(
                    content="Match rechazado. El comprobante vuelve a estado Pendiente para un nuevo intento de conciliación.",
                    data={"reconciliation_id": reconciliation_id, "estado": "RECHAZADO"},
                )
        except HTTPException as exc:
            return ToolResult(content=f"Error: {exc.detail}")
