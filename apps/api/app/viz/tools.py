"""Shared visualization tools — injected into every subagent alongside domain tools.

Each tool receives a declarative query spec from the subagent, executes it via the
controlled query builder, and returns the result as a frontend component event.
"""

from __future__ import annotations

import json
import logging
from typing import Any

from app.agent.base_tool import BaseTool, ToolResult
from app.core.deps import TenantContext
from app.core.query_builder import QueryBuilderError, execute_query, parse_query_spec
from app.core.tlog import tlog

logger = logging.getLogger(__name__)


_QUERY_SPEC_SCHEMA = {
    "type": "object",
    "properties": {
        "table": {
            "type": "string",
            "enum": ["comprobantes", "bank_movements", "contactables", "reconciliations", "reconciliation_lines", "export_jobs"],
            "description": "Tabla a consultar",
        },
        "select": {
            "type": "array",
            "items": {"type": "string"},
            "description": "Columnas a seleccionar (omitir para todas)",
        },
        "filters": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "column": {"type": "string"},
                    "op": {"type": "string", "enum": ["eq", "neq", "gt", "gte", "lt", "lte", "in_", "like", "ilike"]},
                    "value": {},
                },
                "required": ["column", "op", "value"],
            },
            "description": "Filtros a aplicar",
        },
        "group_by": {
            "type": "array",
            "items": {"type": "string"},
            "description": "Columnas para agrupar",
        },
        "aggregate": {
            "type": "object",
            "properties": {
                "column": {"type": "string"},
                "fn": {"type": "string", "enum": ["sum", "count", "avg", "min", "max"]},
            },
            "description": "Función de agregación",
        },
        "order_by": {"type": "string", "description": "Columna para ordenar"},
        "order_desc": {"type": "boolean", "description": "Orden descendente (default: true)"},
        "limit": {"type": "integer", "description": "Máximo de filas (default: 100, max: 1000)"},
    },
    "required": ["table"],
}


class RenderBarChartTool(BaseTool):
    @property
    def name(self) -> str:
        return "render_bar_chart"

    @property
    def description(self) -> str:
        return (
            "Genera un gráfico de barras a partir de una consulta de datos. "
            "Ideal para comparar valores entre categorías (ej: ventas por mes, gastos por área)."
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "query": _QUERY_SPEC_SCHEMA,
                "title": {"type": "string", "description": "Título del gráfico"},
                "x_field": {"type": "string", "description": "Campo para el eje X"},
                "y_field": {"type": "string", "description": "Campo para el eje Y"},
            },
            "required": ["query", "title", "x_field", "y_field"],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        return await _execute_viz(tenant, "bar_chart", **kwargs)


class RenderLineChartTool(BaseTool):
    @property
    def name(self) -> str:
        return "render_line_chart"

    @property
    def description(self) -> str:
        return (
            "Genera un gráfico de líneas a partir de una consulta de datos. "
            "Ideal para tendencias temporales (ej: evolución de ventas, flujo de caja diario)."
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "query": _QUERY_SPEC_SCHEMA,
                "title": {"type": "string", "description": "Título del gráfico"},
                "x_field": {"type": "string", "description": "Campo para el eje X (típicamente fecha)"},
                "y_field": {"type": "string", "description": "Campo para el eje Y"},
            },
            "required": ["query", "title", "x_field", "y_field"],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        return await _execute_viz(tenant, "line_chart", **kwargs)


class RenderDonutChartTool(BaseTool):
    @property
    def name(self) -> str:
        return "render_donut_chart"

    @property
    def description(self) -> str:
        return (
            "Genera un gráfico de dona/pie a partir de una consulta de datos. "
            "Ideal para distribución porcentual (ej: composición de gastos, aging por tramo)."
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "query": _QUERY_SPEC_SCHEMA,
                "title": {"type": "string", "description": "Título del gráfico"},
                "label_field": {"type": "string", "description": "Campo para las etiquetas de cada sector"},
                "value_field": {"type": "string", "description": "Campo para el valor de cada sector"},
            },
            "required": ["query", "title", "label_field", "value_field"],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        return await _execute_viz(tenant, "donut_chart", **kwargs)


class RenderKpiCardTool(BaseTool):
    @property
    def name(self) -> str:
        return "render_kpi_card"

    @property
    def description(self) -> str:
        return (
            "Genera una tarjeta KPI con un valor numérico destacado. "
            "Ideal para métricas clave (ej: total facturado, deuda pendiente, # comprobantes)."
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "query": _QUERY_SPEC_SCHEMA,
                "title": {"type": "string", "description": "Título del KPI"},
                "value_field": {"type": "string", "description": "Campo del valor principal"},
                "format": {
                    "type": "string",
                    "enum": ["currency", "number", "percent"],
                    "description": "Formato de presentación (default: number)",
                },
            },
            "required": ["query", "title", "value_field"],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        return await _execute_viz(tenant, "kpi_card", **kwargs)


class RenderRadarChartTool(BaseTool):
    @property
    def name(self) -> str:
        return "render_radar_chart"

    @property
    def description(self) -> str:
        return (
            "Genera un gráfico de radar a partir de una consulta de datos. "
            "Ideal para comparar múltiples dimensiones de una entidad "
            "(ej: desempeño por área, perfil de proveedor)."
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "query": _QUERY_SPEC_SCHEMA,
                "title": {"type": "string", "description": "Título del gráfico"},
                "label_field": {"type": "string", "description": "Campo para las etiquetas de cada eje"},
                "value_field": {"type": "string", "description": "Campo para el valor de cada eje"},
            },
            "required": ["query", "title", "label_field", "value_field"],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        return await _execute_viz(tenant, "radar_chart", **kwargs)


class RenderDataTableTool(BaseTool):
    @property
    def name(self) -> str:
        return "render_data_table"

    @property
    def description(self) -> str:
        return (
            "Genera una tabla de datos con filas y columnas. "
            "Ideal para listados detallados (ej: últimas facturas, movimientos bancarios, proveedores)."
        )

    @property
    def parameters_schema(self) -> dict:
        return {
            "type": "object",
            "properties": {
                "query": _QUERY_SPEC_SCHEMA,
                "title": {"type": "string", "description": "Título de la tabla"},
                "columns": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "field": {"type": "string"},
                            "label": {"type": "string"},
                            "format": {"type": "string", "enum": ["text", "currency", "date", "number"]},
                        },
                        "required": ["field", "label"],
                    },
                    "description": "Definición de columnas a mostrar",
                },
            },
            "required": ["query", "title"],
        }

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        return await _execute_viz(tenant, "data_table", **kwargs)


def _derive_kpis(
    rows: list[dict], chart_type: str, config: dict[str, Any],
) -> list[dict]:
    """Auto-derive KPI widgets from chart data (max 4)."""
    if len(rows) < 2:
        return []

    fmt = config.get("format", "number")
    kpis: list[dict] = []

    if chart_type in ("line_chart", "bar_chart"):
        y_field = config.get("y_field", "y")
        vals = [v for r in rows if isinstance((v := r.get(y_field)), (int, float))]
        if not vals:
            return []
        kpis = [
            {"type": "kpi_card", "title": "Total", "config": {"value_field": "value", "format": fmt}, "data": [{"value": sum(vals)}]},
            {"type": "kpi_card", "title": "Promedio", "config": {"value_field": "value", "format": fmt}, "data": [{"value": sum(vals) / len(vals)}]},
            {"type": "kpi_card", "title": "Mínimo", "config": {"value_field": "value", "format": fmt}, "data": [{"value": min(vals)}]},
            {"type": "kpi_card", "title": "Máximo", "config": {"value_field": "value", "format": fmt}, "data": [{"value": max(vals)}]},
        ]

    elif chart_type == "donut_chart":
        value_field = config.get("value_field", "value")
        label_field = config.get("label_field", "label")
        vals = [(r.get(label_field, ""), v) for r in rows if isinstance((v := r.get(value_field)), (int, float))]
        if not vals:
            return []
        total = sum(v for _, v in vals)
        top_label, top_val = max(vals, key=lambda x: x[1])
        kpis = [
            {"type": "kpi_card", "title": "Total", "config": {"value_field": "value", "format": fmt}, "data": [{"value": total}]},
            {"type": "kpi_card", "title": f"Mayor: {top_label}", "config": {"value_field": "value", "format": "percent"}, "data": [{"value": (top_val / total * 100) if total else 0}]},
        ]

    elif chart_type == "radar_chart":
        value_field = config.get("value_field", "value")
        label_field = config.get("label_field", "label")
        vals = [(r.get(label_field, ""), v) for r in rows if isinstance((v := r.get(value_field)), (int, float))]
        if not vals:
            return []
        avg = sum(v for _, v in vals) / len(vals)
        top_label, _ = max(vals, key=lambda x: x[1])
        kpis = [
            {"type": "kpi_card", "title": "Promedio", "config": {"value_field": "value", "format": fmt}, "data": [{"value": avg}]},
            {"type": "kpi_card", "title": f"Mayor: {top_label}", "config": {"value_field": "value", "format": fmt}, "data": [{"value": max(v for _, v in vals)}]},
        ]

    return kpis[:4]


async def _execute_viz(
    tenant: TenantContext, chart_type: str, **kwargs: Any,
) -> ToolResult:
    query_raw = kwargs.get("query", {})
    if isinstance(query_raw, str):
        query_raw = json.loads(query_raw)
    title = kwargs.get("title", "")

    tlog("VIZ", f"{chart_type}: query={query_raw}")

    try:
        spec = parse_query_spec(query_raw)
        rows = await execute_query(spec, tenant.tenant_id)
        tlog("VIZ", f"{chart_type}: {len(rows)} rows returned")
    except QueryBuilderError as exc:
        tlog("VIZ", f"{chart_type} VALIDATION ERROR: {exc}")
        return ToolResult(content=f"Error en la consulta: {exc}")
    except Exception as exc:
        tlog("VIZ", f"{chart_type} EXECUTION ERROR: {type(exc).__name__}: {exc}")
        return ToolResult(content=f"Error al ejecutar consulta: {exc}")

    config = {k: v for k, v in kwargs.items() if k not in ("query",)}

    if spec.group_by and spec.aggregate:
        agg_col = f"{spec.aggregate['fn']}_{spec.aggregate['column']}"
        for field_key in ("y_field", "value_field"):
            if config.get(field_key) == spec.aggregate["column"]:
                config[field_key] = agg_col

    summary_parts = []
    for row in rows[:10]:
        vals = [f"{k}={v}" for k, v in row.items()]
        summary_parts.append("{" + ", ".join(vals) + "}")
    summary = "; ".join(summary_parts)
    content = f"{title}: {len(rows)} registros. Datos: {summary}"

    chart_card = {
        "type": chart_type,
        "title": title,
        "config": config,
        "data": rows,
    }

    kpis = _derive_kpis(rows, chart_type, config)
    if kpis and chart_type != "kpi_card" and chart_type != "data_table":
        dashboard_card = {
            "type": "dashboard",
            "title": title,
            "layout": "kpis-with-chart",
            "config": {},
            "data": [],
            "widgets": kpis + [chart_card],
        }
        return ToolResult(
            content=content,
            data={"rows": rows},
            cards=[dashboard_card],
        )

    return ToolResult(
        content=content,
        data={"rows": rows},
        cards=[chart_card],
    )
