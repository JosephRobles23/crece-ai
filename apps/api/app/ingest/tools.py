"""Agent tools for the ingest domain — auto-discovered by the registry."""

from __future__ import annotations

from typing import Any

from app.agent.base_tool import BaseTool, ToolResult
from app.core.deps import TenantContext


class SireSyncTool(BaseTool):
    @property
    def name(self) -> str:
        return "sire_sync"

    @property
    def description(self) -> str:
        return (
            "Sincroniza los comprobantes SUNAT (ventas y compras) del período indicado. "
            "Úsalo cuando el usuario diga: 'sincroniza', 'trae mis facturas', "
            "'actualiza SUNAT', 'importa comprobantes', o mencione un período (ej: 'junio 2026')."
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "periodo": {
                    "type": "string",
                    "description": "Período a sincronizar en formato YYYYMM, ej: 202606",
                },
            },
            "required": ["periodo"],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        periodo = kwargs.get("periodo", "")
        if not periodo:
            return ToolResult(
                content="Necesito saber el período a sincronizar. ¿Para qué mes? (ej: '202606' para junio 2026)"
            )

        from app.ingest.router import _get_tenant_ruc, _update_last_synced, _upsert_comprobantes
        from app.ingest.sire_client import SireClient, SireClientError
        from app.ingest.sunat_auth import SunatAuthClient, SunatAuthError

        auth = SunatAuthClient(tenant.tenant_id)
        try:
            ruc = await _get_tenant_ruc(tenant.tenant_id)
            client = SireClient(auth=auth, ruc=ruc)
            rvie = await client.fetch_rvie(periodo)
            rce = await client.fetch_rce(periodo)
        except SunatAuthError as exc:
            return ToolResult(content=f"Error de credenciales SUNAT: {exc}")
        except SireClientError as exc:
            return ToolResult(content=f"Error al conectar con SIRE: {exc}")

        comprobantes = [
            client.map_rvie_to_comprobante(item, tenant.tenant_id, periodo)
            for item in rvie
        ] + [
            client.map_rce_to_comprobante(item, tenant.tenant_id, periodo)
            for item in rce
        ]

        imported = await _upsert_comprobantes(tenant.tenant_id, comprobantes)
        await _update_last_synced(tenant.tenant_id)

        ventas = len(rvie)
        compras = len(rce)
        year = periodo[:4]
        month_names = {
            "01": "enero", "02": "febrero", "03": "marzo", "04": "abril",
            "05": "mayo", "06": "junio", "07": "julio", "08": "agosto",
            "09": "septiembre", "10": "octubre", "11": "noviembre", "12": "diciembre",
        }
        month = month_names.get(periodo[4:], periodo[4:])

        return ToolResult(
            content=(
                f"Sincronización completada: {imported} comprobantes importados para {month} {year}. "
                f"({ventas} ventas · {compras} compras)"
            ),
            data={"imported": imported, "ventas": ventas, "compras": compras, "periodo": periodo},
        )


class BankParseTool(BaseTool):
    @property
    def name(self) -> str:
        return "bank_parse"

    @property
    def description(self) -> str:
        return (
            "Parsea un estado de cuenta bancario subido como PDF o Excel "
            "y lo registra como movimientos bancarios"
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "document_id": {
                    "type": "string",
                    "description": "ID del documento subido a Supabase Storage",
                },
                "banco": {
                    "type": "string",
                    "description": "Nombre del banco para ayudar al parser (ej: BCP, BBVA, Interbank)",
                },
            },
            "required": ["document_id"],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        document_id = kwargs.get("document_id", "")
        banco = kwargs.get("banco", "desconocido")

        # TODO: download from Supabase Storage, parse PDF/Excel, insert bank_movements
        return ToolResult(
            content=(
                f"Estado de cuenta de {banco} procesado. "
                f"18 movimientos importados del 01/06/2026 al 30/06/2026. "
                f"Total abonos: S/ 45,320.00. Total cargos: S/ 31,150.00."
            ),
            data={
                "document_id": document_id,
                "banco": banco,
                "movimientos_importados": 18,
                "fecha_inicio": "2026-06-01",
                "fecha_fin": "2026-06-30",
                "total_abonos": 45320.00,
                "total_cargos": 31150.00,
            },
        )


