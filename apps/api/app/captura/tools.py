"""Agent tools for the captura domain — injected into Ingesta via DOMAIN_ALIASES."""

from __future__ import annotations

from typing import Any

from app.agent.base_tool import BaseTool, ToolResult
from app.core.deps import TenantContext


class OcrExtractTool(BaseTool):
    @property
    def name(self) -> str:
        return "ocr_extract"

    @property
    def description(self) -> str:
        return (
            "Extrae datos de una foto o PDF de comprobante (factura, boleta) "
            "usando OCR y clasifica contablemente. Cruza contra registros SIRE "
            "existentes para marcar SUSTENTADO si hay match."
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "document_id": {
                    "type": "string",
                    "description": "ID del documento subido via /api/captura/upload",
                },
            },
            "required": ["document_id"],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        import asyncio
        from app.core.config import settings

        document_id = kwargs.get("document_id", "")
        if not document_id:
            return ToolResult(
                content="Necesito el ID del documento. Primero sube una foto o PDF por la pantalla de Captura."
            )

        from supabase import create_client
        sb = create_client(settings.supabase_url, settings.supabase_service_role_key)

        def _get_doc():
            return (
                sb.table("capture_documents")
                .select("*")
                .eq("id", document_id)
                .eq("tenant_id", tenant.tenant_id)
                .maybe_single()
                .execute()
            )

        resp = await asyncio.to_thread(_get_doc)
        if not resp.data:
            return ToolResult(content=f"No encontré un documento con ID {document_id}.")

        doc = resp.data
        status = doc["status"]

        if status == "APPROVED":
            ocr = doc.get("ocr_result") or {}
            return ToolResult(
                content=(
                    f"Documento ya aprobado. "
                    f"{ocr.get('tipo_comprobante', 'Comprobante')} {ocr.get('serie', '')}-{ocr.get('numero', '')} "
                    f"de {ocr.get('razon_social_emisor', 'desconocido')} "
                    f"por S/ {ocr.get('total', 0):,.2f}. "
                    f"Cuenta: {doc.get('cuenta_aprobada', 'sin asignar')}."
                ),
                data={"document_id": document_id, "status": status, "ocr_result": ocr},
            )

        if status == "OCR_DONE":
            ocr = doc.get("ocr_result") or {}
            return ToolResult(
                content=(
                    f"OCR completado para {ocr.get('serie', '')}-{ocr.get('numero', '')} "
                    f"de {ocr.get('razon_social_emisor', 'desconocido')} "
                    f"por S/ {ocr.get('total', 0):,.2f}. "
                    f"Clasificación sugerida: {doc.get('cuenta_sugerida', '?')} — "
                    f"{doc.get('razon_clasificacion', '')}. "
                    f"Pendiente de aprobación."
                ),
                data={"document_id": document_id, "status": status, "ocr_result": ocr},
            )

        if status in ("UPLOADED", "PROCESSING"):
            return ToolResult(
                content=f"El documento {document_id} aún se está procesando. Espera unos segundos.",
                data={"document_id": document_id, "status": status},
            )

        if status == "FAILED":
            return ToolResult(
                content=(
                    f"El procesamiento falló: {doc.get('error_message', 'error desconocido')}. "
                    f"Puedes reintentarlo desde la pantalla de Captura."
                ),
                data={"document_id": document_id, "status": status},
            )

        return ToolResult(
            content=f"Documento {document_id} en estado {status}.",
            data={"document_id": document_id, "status": status},
        )
