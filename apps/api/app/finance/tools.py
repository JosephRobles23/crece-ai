from typing import Any

from app.agent.base_tool import BaseTool, ToolResult
from app.core.deps import TenantContext
from app.finance.router import (
    compute_cashflow_alerts,
    fetch_bank_movements,
    fetch_comprobantes,
    fetch_partial_payments,
    get_aging,
    get_cashflow,
)


class CashflowQueryTool(BaseTool):
    @property
    def name(self) -> str:
        return "cashflow_query"

    @property
    def description(self) -> str:
        return (
            "Consultar el flujo de caja proyectado vs. real de la empresa. "
            "Retorna solo las entradas de flujo de caja (sin alertas). "
            "Úsalo cuando el usuario pregunte: '¿cómo va mi caja?', 'flujo de caja', "
            "'ingresos y egresos', 'proyección de caja'."
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "category": {
                    "type": "string",
                    "enum": ["VENTAS", "PROVEEDORES", "PLANILLA", "IMPUESTOS", "OTROS"],
                    "description": "Filtrar por categoría específica (opcional)",
                },
            },
            "required": [],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        try:
            resp = await get_cashflow(tenant)
            entries = resp.entries
            category_filter = kwargs.get("category")
            if category_filter:
                entries = [e for e in entries if e.category == category_filter]

            total_actual_inflow = sum(e.actual for e in entries if e.category == "VENTAS")
            total_actual_outflow = sum(e.actual for e in entries if e.category in ("PROVEEDORES", "PLANILLA", "IMPUESTOS", "OTROS"))
            total_projected_inflow = sum(e.projected for e in entries if e.category == "VENTAS")
            total_projected_outflow = sum(e.projected for e in entries if e.category in ("PROVEEDORES", "PLANILLA", "IMPUESTOS", "OTROS"))

            content = (
                f"Resumen de Flujo de Caja de la empresa:\n"
                f"- **Flujo Real (Histórico):**\n"
                f"  - Ingresos (Ventas/Cobros): S/ {total_actual_inflow:,.2f}\n"
                f"  - Egresos (Compras/Planillas/Impuestos): S/ {total_actual_outflow:,.2f}\n"
                f"- **Flujo Proyectado (Vencimientos pendientes):**\n"
                f"  - Ingresos por Cobrar: S/ {total_projected_inflow:,.2f}\n"
                f"  - Egresos por Pagar: S/ {total_projected_outflow:,.2f}\n"
            )

            return ToolResult(
                content=content,
                data={"entries": [e.model_dump() for e in entries]},
            )
        except Exception as exc:
            return ToolResult(content=f"Error al consultar flujo de caja: {exc}")


class CashflowAlertTool(BaseTool):
    @property
    def name(self) -> str:
        return "cashflow_alert"

    @property
    def description(self) -> str:
        return (
            "Detectar alertas de quiebre de caja: fechas donde el saldo acumulado "
            "proyectado cae por debajo de S/ 0.00. "
            "Úsalo cuando el usuario pregunte: '¿hay riesgo de quiebre?', "
            "'alertas de caja', '¿me va a faltar plata?', 'déficit'."
        )

    @property
    def parameters_schema(self) -> dict:
        return {"type": "object", "properties": {}, "required": []}

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        try:
            bank_movements = fetch_bank_movements(tenant.tenant_id)
            comprobantes = fetch_comprobantes(tenant.tenant_id)
            partial_payments = fetch_partial_payments(tenant.tenant_id)
            alerts = compute_cashflow_alerts(bank_movements, comprobantes, partial_payments)

            if alerts:
                content = "⚠️ **¡ALERTA DE QUIEBRE DE CAJA DETECTADO!**\n"
                for alert in alerts:
                    content += f"- **Fecha del quiebre:** {alert.date}\n"
                    content += f"  - *Déficit estimado:* S/ {alert.deficit:,.2f}\n"
                    content += f"  - *Detalle:* {alert.message}\n"
            else:
                content = "✅ No se detectaron quiebres de caja proyectados en el período actual."

            return ToolResult(
                content=content,
                data={"alerts": [a.model_dump() for a in alerts]},
            )
        except Exception as exc:
            return ToolResult(content=f"Error al calcular alertas de flujo de caja: {exc}")


class AgingQueryTool(BaseTool):
    @property
    def name(self) -> str:
        return "aging_query"

    @property
    def description(self) -> str:
        return (
            "Consultar la antigüedad de la cartera de clientes (aging de cuentas por cobrar). "
            "Úsalo cuando el usuario pregunte: 'morosidad', 'aging', 'cartera vencida', "
            "'cuentas por cobrar', '¿quién me debe?'."
        )

    @property
    def parameters_schema(self) -> dict:
        return {"type": "object", "properties": {}, "required": []}

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        try:
            resp = await get_aging(tenant)
            buckets = resp.buckets

            total_debt = sum(b.total for b in buckets)
            total_invoices = sum(b.count for b in buckets)

            content = (
                f"Resumen de Morosidad / Aging de Clientes:\n"
                f"- **Deuda Total por Cobrar:** S/ {total_debt:,.2f} ({total_invoices} comprobantes pendientes)\n"
                f"- **Distribución por tramos de vencimiento:**\n"
            )
            for b in buckets:
                content += f"  - **Tramo {b.range} días:** S/ {b.total:,.2f} ({b.count} facturas)\n"

            return ToolResult(
                content=content,
                data={
                    "buckets": [b.model_dump() for b in buckets],
                    "total_debt": total_debt,
                    "total_invoices": total_invoices,
                },
            )
        except Exception as exc:
            return ToolResult(content=f"Error al consultar aging: {exc}")
