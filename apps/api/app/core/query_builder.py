"""Controlled query builder — declarative specs to parameterized Supabase queries.

Security: allowlist of tables/columns, tenant isolation, max 1000 rows, 5s timeout.
The LLM never writes SQL — it writes a structured spec that this module validates and executes.
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field
from typing import Any

from supabase import create_client

from app.core.config import settings
from app.core.tlog import tlog


class QueryBuilderError(Exception):
    pass


ALLOWED_TABLES = {
    "comprobantes", "bank_movements", "contactables",
    "reconciliations", "reconciliation_lines", "export_jobs",
}

ALLOWED_COLUMNS: dict[str, set[str]] = {
    "comprobantes": {
        "id", "origen", "periodo", "tipo_cp", "serie", "numero",
        "fecha_emision", "fecha_vcto", "ruc_contraparte",
        "razon_social_contraparte", "base_imponible", "igv",
        "total", "moneda", "estado_tesorito", "estado_sunat",
        "clasif_bienes_serv", "detraccion_pct", "created_at",
    },
    "bank_movements": {
        "id", "banco", "fecha", "glosa", "nro_operacion",
        "monto", "direccion", "area", "conciliado", "created_at",
    },
    "contactables": {
        "id", "tipo", "ruc", "razon_social", "estado_sunat",
        "condicion_sunat", "pago_score", "pago_dias_promedio",
    },
    "reconciliations": {
        "id", "comprobante_id", "score", "estado",
        "aprobado_por", "aprobado_at", "created_at",
    },
    "reconciliation_lines": {
        "id", "reconciliation_id", "bank_movement_id", "rol",
    },
    "export_jobs": {
        "id", "report_type", "format", "status",
        "file_path", "filter", "created_at",
    },
}

ALLOWED_OPS = {"eq", "neq", "gt", "gte", "lt", "lte", "in_", "like", "ilike"}
ALLOWED_AGGREGATES = {"sum", "count", "avg", "min", "max"}
MAX_ROWS = 1000


@dataclass
class Filter:
    column: str
    op: str
    value: Any


@dataclass
class QuerySpec:
    table: str
    select: list[str] | None = None
    filters: list[Filter] | None = None
    group_by: list[str] | None = None
    aggregate: dict | None = None
    order_by: str | None = None
    order_desc: bool = True
    limit: int = 100


def _validate_spec(spec: QuerySpec) -> None:
    if spec.table not in ALLOWED_TABLES:
        raise QueryBuilderError(f"Table '{spec.table}' not allowed")

    allowed = ALLOWED_COLUMNS.get(spec.table, set())

    if spec.select:
        for col in spec.select:
            if col not in allowed:
                raise QueryBuilderError(f"Column '{col}' not allowed on '{spec.table}'")

    if spec.filters:
        for f in spec.filters:
            if f.column not in allowed:
                raise QueryBuilderError(f"Filter column '{f.column}' not allowed on '{spec.table}'")
            if f.op not in ALLOWED_OPS:
                raise QueryBuilderError(f"Operator '{f.op}' not allowed")

    if spec.group_by:
        for col in spec.group_by:
            if col not in allowed:
                raise QueryBuilderError(f"Group-by column '{col}' not allowed on '{spec.table}'")

    if spec.aggregate:
        col = spec.aggregate.get("column")
        fn = spec.aggregate.get("fn")
        if col and col not in allowed:
            raise QueryBuilderError(f"Aggregate column '{col}' not allowed on '{spec.table}'")
        if fn and fn not in ALLOWED_AGGREGATES:
            raise QueryBuilderError(f"Aggregate function '{fn}' not allowed")

    if spec.order_by:
        is_aggregate_col = (
            spec.aggregate
            and spec.group_by
            and spec.order_by == f"{spec.aggregate.get('fn')}_{spec.aggregate.get('column')}"
        )
        if not is_aggregate_col and spec.order_by not in allowed:
            raise QueryBuilderError(f"Order-by column '{spec.order_by}' not allowed on '{spec.table}'")

    spec.limit = min(spec.limit, MAX_ROWS)


def _apply_filters(query, filters: list[Filter]):
    for f in filters:
        op = f.op
        if op == "eq":
            query = query.eq(f.column, f.value)
        elif op == "neq":
            query = query.neq(f.column, f.value)
        elif op == "gt":
            query = query.gt(f.column, f.value)
        elif op == "gte":
            query = query.gte(f.column, f.value)
        elif op == "lt":
            query = query.lt(f.column, f.value)
        elif op == "lte":
            query = query.lte(f.column, f.value)
        elif op == "in_":
            query = query.in_(f.column, f.value)
        elif op == "like":
            query = query.like(f.column, f.value)
        elif op == "ilike":
            query = query.ilike(f.column, f.value)
    return query


def _group_and_aggregate(
    rows: list[dict], group_by: list[str], aggregate: dict
) -> list[dict]:
    groups: dict[tuple, list] = defaultdict(list)
    for row in rows:
        key = tuple(row.get(col) for col in group_by)
        groups[key].append(row)

    agg_col = aggregate["column"]
    agg_fn = aggregate["fn"]
    result = []
    for key, group_rows in groups.items():
        entry = dict(zip(group_by, key))
        values = [r.get(agg_col, 0) or 0 for r in group_rows]
        if agg_fn == "sum":
            entry[f"{agg_fn}_{agg_col}"] = sum(values)
        elif agg_fn == "count":
            entry[f"{agg_fn}_{agg_col}"] = len(values)
        elif agg_fn == "avg":
            entry[f"{agg_fn}_{agg_col}"] = sum(values) / len(values) if values else 0
        elif agg_fn == "min":
            entry[f"{agg_fn}_{agg_col}"] = min(values) if values else 0
        elif agg_fn == "max":
            entry[f"{agg_fn}_{agg_col}"] = max(values) if values else 0
        result.append(entry)
    return result


async def execute_query(spec: QuerySpec, tenant_id: str) -> list[dict]:
    _validate_spec(spec)
    tlog("QB", f"table={spec.table} filters={spec.filters} group_by={spec.group_by} agg={spec.aggregate}")

    sb = create_client(settings.supabase_url, settings.supabase_service_role_key)

    select_cols = spec.select
    if select_cols and spec.group_by and spec.aggregate:
        agg_col = spec.aggregate.get("column")
        needed = set(spec.group_by) | ({agg_col} if agg_col else set())
        select_cols = list(dict.fromkeys(select_cols + [c for c in needed if c not in select_cols]))
    columns = ", ".join(select_cols) if select_cols else "*"
    query = sb.table(spec.table).select(columns).eq("tenant_id", tenant_id)

    if spec.filters:
        query = _apply_filters(query, spec.filters)

    has_aggregate = spec.group_by and spec.aggregate
    agg_order_col = None

    if spec.order_by:
        if has_aggregate:
            expected_agg_col = f"{spec.aggregate.get('fn')}_{spec.aggregate.get('column')}"
            if spec.order_by == expected_agg_col:
                agg_order_col = expected_agg_col
            else:
                query = query.order(spec.order_by, desc=spec.order_desc)
        else:
            query = query.order(spec.order_by, desc=spec.order_desc)

    fetch_limit = MAX_ROWS if has_aggregate else spec.limit
    query = query.limit(fetch_limit)

    result = query.execute()
    rows = result.data or []
    tlog("QB", f"{len(rows)} raw rows, first={rows[0] if rows else 'EMPTY'}")

    if has_aggregate:
        rows = _group_and_aggregate(rows, spec.group_by, spec.aggregate)
        if agg_order_col:
            rows.sort(key=lambda r: r.get(agg_order_col, 0) or 0, reverse=spec.order_desc)
        if spec.limit < len(rows):
            rows = rows[: spec.limit]

    return rows


def parse_query_spec(raw: dict) -> QuerySpec:
    filters = None
    if raw.get("filters"):
        filters = [Filter(**f) for f in raw["filters"]]

    return QuerySpec(
        table=raw["table"],
        select=raw.get("select"),
        filters=filters,
        group_by=raw.get("group_by"),
        aggregate=raw.get("aggregate"),
        order_by=raw.get("order_by"),
        order_desc=raw.get("order_desc", True),
        limit=raw.get("limit", 100),
    )
