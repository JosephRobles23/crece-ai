import asyncio
from typing import Any

from app.agent.base_tool import BaseTool, ToolResult
from app.core.deps import TenantContext
from app.reports.router import ExportRequest, export_report, get_report_status


class ExportReportTool(BaseTool):
    @property
    def name(self) -> str:
        return "export_report"

    @property
    def description(self) -> str:
        return (
            "Exportar un reporte financiero a formato Excel (.xlsx). "
            "Parámetro requerido: 'report_type' que debe ser 'aging' (morosidad/cuentas por cobrar) o 'cashflow' (flujo de caja)."
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "report_type": {
                    "type": "string",
                    "enum": ["aging", "cashflow"],
                    "description": "Tipo de reporte: 'aging' (morosidad) o 'cashflow' (flujo de caja)",
                },
            },
            "required": ["report_type"],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        report_type = kwargs.get("report_type")
        if not report_type:
            return ToolResult(content="Error: Debes especificar el tipo de reporte ('aging' o 'cashflow').")
            
        if report_type not in ("aging", "cashflow"):
            return ToolResult(content=f"Error: Tipo de reporte '{report_type}' no soportado. Usa 'aging' o 'cashflow'.")

        try:
            from fastapi import BackgroundTasks
            bg_tasks = BackgroundTasks()

            req = ExportRequest(report_type=report_type, format="xlsx", filters={})
            res = await export_report(req, bg_tasks, tenant)
            job_id = res.job_id

            # Execute background task synchronously for instant agent response
            for task in bg_tasks.tasks:
                if asyncio.iscoroutinefunction(task.func):
                    await task.func(*task.args, **task.kwargs)
                else:
                    task.func(*task.args, **task.kwargs)

            # Check status
            status_res = await get_report_status(job_id, tenant)
            if status_res.status == "COMPLETED" and status_res.download_url:
                content = (
                    f"✅ **Reporte de {report_type.capitalize()} generado con éxito.**\n"
                    f"Puedes descargarlo haciendo clic en el siguiente enlace:\n"
                    f"- [Descargar Reporte Excel (.xlsx)]({status_res.download_url})"
                )
                return ToolResult(
                    content=content,
                    data={
                        "job_id": job_id,
                        "status": "COMPLETED",
                        "download_url": status_res.download_url
                    }
                )
            else:
                return ToolResult(content=f"Error: No se pudo completar la generación del reporte. Estado: {status_res.status}")
                
        except Exception as exc:
            return ToolResult(content=f"Error al exportar el reporte: {exc}")
