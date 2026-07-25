/**
 * Runs a `QuerySpec` against the IndexedDB mirror.
 *
 * This is the offline twin of `execute_query` in
 * `apps/api/app/core/query_builder.py`. The operation order is copied
 * deliberately — validate, tenant-scope, filter, order, limit, group/aggregate,
 * re-sort, slice — because the agent must not get a different number depending
 * on whether it ran on the server or on the device.
 */

import {
  ALLOWED_AGGREGATES,
  ALLOWED_COLUMNS,
  ALLOWED_OPS,
  MAX_ROWS,
  isSyncedTable,
  type Filter,
  type QuerySpec,
} from "./schema";
import { readMeta, readTable, type OfflineRow } from "./db";

export class OfflineQueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OfflineQueryError";
  }
}

/**
 * Raised when an aggregate is requested over a table whose local mirror is
 * known to be partial. Returning a total computed from a truncated ledger would
 * silently under-report money — worse, for an accounting product, than
 * admitting the answer is unavailable offline.
 */
export class OfflineDataIncompleteError extends Error {
  readonly table: string;
  constructor(table: string, message: string) {
    super(message);
    this.name = "OfflineDataIncompleteError";
    this.table = table;
  }
}

export interface OfflineQueryMeta {
  source: "offline";
  table: string;
  /** ISO timestamp of the last sync, or null if the table was never synced. */
  syncedAt: string | null;
  /** True when the local mirror is a partial copy of the server table. */
  truncated: boolean;
  /** Rows present locally before filtering. */
  rowsScanned: number;
}

export interface OfflineQueryResult {
  rows: Record<string, unknown>[];
  meta: OfflineQueryMeta;
}

export interface ExecuteOptions {
  /**
   * Allow aggregates over a truncated table. Off by default; only set it where
   * an approximate figure is clearly labelled as such in the UI.
   */
  allowTruncatedAggregates?: boolean;
}

// ---------------------------------------------------------------------------
// Validation — mirrors `_validate_spec`
// ---------------------------------------------------------------------------

function validateSpec(spec: QuerySpec): void {
  const allowed = ALLOWED_COLUMNS[spec.table];
  if (!allowed) {
    throw new OfflineQueryError(`Tabla '${spec.table}' no permitida`);
  }
  if (!isSyncedTable(spec.table)) {
    throw new OfflineQueryError(
      `La tabla '${spec.table}' no está disponible sin conexión`,
    );
  }

  for (const col of spec.select ?? []) {
    if (!allowed.has(col)) {
      throw new OfflineQueryError(
        `Columna '${col}' no permitida en '${spec.table}'`,
      );
    }
  }

  for (const f of spec.filters ?? []) {
    if (!allowed.has(f.column)) {
      throw new OfflineQueryError(
        `Columna de filtro '${f.column}' no permitida en '${spec.table}'`,
      );
    }
    if (!ALLOWED_OPS.has(f.op)) {
      throw new OfflineQueryError(`Operador '${f.op}' no permitido`);
    }
  }

  for (const col of spec.group_by ?? []) {
    if (!allowed.has(col)) {
      throw new OfflineQueryError(
        `Columna de agrupación '${col}' no permitida en '${spec.table}'`,
      );
    }
  }

  if (spec.aggregate) {
    const { column, fn } = spec.aggregate;
    if (column && !allowed.has(column)) {
      throw new OfflineQueryError(
        `Columna de agregación '${column}' no permitida en '${spec.table}'`,
      );
    }
    if (fn && !ALLOWED_AGGREGATES.has(fn)) {
      throw new OfflineQueryError(`Función de agregación '${fn}' no permitida`);
    }
  }

  if (spec.order_by) {
    const isAggregateCol =
      !!spec.aggregate &&
      !!spec.group_by &&
      spec.order_by === `${spec.aggregate.fn}_${spec.aggregate.column}`;
    if (!isAggregateCol && !allowed.has(spec.order_by)) {
      throw new OfflineQueryError(
        `Columna de ordenamiento '${spec.order_by}' no permitida en '${spec.table}'`,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Filtering — mirrors `_apply_filters` (PostgREST operator semantics)
// ---------------------------------------------------------------------------

/** Numeric when both sides look numeric, lexicographic otherwise (ISO dates sort correctly). */
function compare(a: unknown, b: unknown): number {
  const na = typeof a === "number" ? a : Number(a);
  const nb = typeof b === "number" ? b : Number(b);
  if (
    a !== null && a !== "" && b !== null && b !== "" &&
    Number.isFinite(na) && Number.isFinite(nb)
  ) {
    return na === nb ? 0 : na < nb ? -1 : 1;
  }
  const sa = String(a ?? "");
  const sb = String(b ?? "");
  return sa === sb ? 0 : sa < sb ? -1 : 1;
}

function looseEquals(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || a === undefined || b === null || b === undefined) {
    return false;
  }
  // Postgres coerces across text/numeric/bool; mirror that loosely.
  return String(a) === String(b) || compare(a, b) === 0;
}

/** Translates a SQL LIKE pattern to a RegExp. PostgREST also accepts `*`. */
function likeToRegExp(pattern: string, caseInsensitive: boolean): RegExp {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  const body = escaped.replace(/[%*]/g, ".*").replace(/_/g, ".");
  return new RegExp(`^${body}$`, caseInsensitive ? "i" : "");
}

function matchesFilter(row: OfflineRow, f: Filter): boolean {
  const cell = row[f.column];

  switch (f.op) {
    case "eq":
      return looseEquals(cell, f.value);
    case "neq":
      return !looseEquals(cell, f.value);
    case "gt":
      return cell != null && compare(cell, f.value) > 0;
    case "gte":
      return cell != null && compare(cell, f.value) >= 0;
    case "lt":
      return cell != null && compare(cell, f.value) < 0;
    case "lte":
      return cell != null && compare(cell, f.value) <= 0;
    case "in_": {
      const list = Array.isArray(f.value) ? f.value : [f.value];
      return list.some((v) => looseEquals(cell, v));
    }
    case "like":
      return cell != null && likeToRegExp(String(f.value), false).test(String(cell));
    case "ilike":
      return cell != null && likeToRegExp(String(f.value), true).test(String(cell));
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// Ordering — Postgres puts NULLs last on ASC and first on DESC
// ---------------------------------------------------------------------------

function sortRows(
  rows: OfflineRow[],
  column: string,
  desc: boolean,
): OfflineRow[] {
  return [...rows].sort((ra, rb) => {
    const a = ra[column];
    const b = rb[column];
    const aNull = a === null || a === undefined;
    const bNull = b === null || b === undefined;
    if (aNull && bNull) return 0;
    if (aNull) return desc ? -1 : 1;
    if (bNull) return desc ? 1 : -1;
    const c = compare(a, b);
    return desc ? -c : c;
  });
}

// ---------------------------------------------------------------------------
// Aggregation — mirrors `_group_and_aggregate`
// ---------------------------------------------------------------------------

/** Mirrors Python's `r.get(col, 0) or 0`: null/undefined/NaN/"" all become 0. */
function numeric(value: unknown): number {
  if (value === null || value === undefined || value === "" || value === false) {
    return 0;
  }
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function groupAndAggregate(
  rows: OfflineRow[],
  groupBy: string[],
  aggregate: NonNullable<QuerySpec["aggregate"]>,
): Record<string, unknown>[] {
  const groups = new Map<string, OfflineRow[]>();
  for (const row of rows) {
    const key = JSON.stringify(groupBy.map((c) => row[c] ?? null));
    const bucket = groups.get(key);
    if (bucket) bucket.push(row);
    else groups.set(key, [row]);
  }

  const { column: aggCol, fn } = aggregate;
  const outKey = `${fn}_${aggCol}`;
  const result: Record<string, unknown>[] = [];

  for (const [key, groupRows] of groups) {
    const keyValues = JSON.parse(key) as unknown[];
    const entry: Record<string, unknown> = {};
    groupBy.forEach((col, i) => {
      entry[col] = keyValues[i];
    });

    const values = groupRows.map((r) => numeric(r[aggCol]));
    switch (fn) {
      case "sum":
        entry[outKey] = values.reduce((a, b) => a + b, 0);
        break;
      case "count":
        // Server parity: counts rows in the group, not non-null values.
        entry[outKey] = values.length;
        break;
      case "avg":
        entry[outKey] = values.length
          ? values.reduce((a, b) => a + b, 0) / values.length
          : 0;
        break;
      case "min":
        entry[outKey] = values.length ? Math.min(...values) : 0;
        break;
      case "max":
        entry[outKey] = values.length ? Math.max(...values) : 0;
        break;
    }
    result.push(entry);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export async function executeOfflineQuery(
  spec: QuerySpec,
  tenantId: string,
  options: ExecuteOptions = {},
): Promise<OfflineQueryResult> {
  validateSpec(spec);
  if (!tenantId) throw new OfflineQueryError("Falta el tenant");

  const limit = Math.min(spec.limit ?? 100, MAX_ROWS);
  const orderDesc = spec.order_desc ?? true;
  const hasAggregate = !!(spec.group_by?.length && spec.aggregate);

  const tableMeta = await readMeta(tenantId, spec.table);

  if (hasAggregate && tableMeta?.truncated && !options.allowTruncatedAggregates) {
    throw new OfflineDataIncompleteError(
      spec.table,
      `Los datos locales de '${spec.table}' están incompletos, así que un total ` +
        `calculado sin conexión sería menor al real. Conéctate para obtener la cifra exacta.`,
    );
  }

  const stored = await readTable(tenantId, spec.table);

  // Defence in depth: rows are stamped at sync time and re-checked here, even
  // though the database itself is already per-tenant.
  const scoped = stored.filter(
    (r) => r.tenant_id === undefined || r.tenant_id === tenantId,
  );

  let rows = scoped;
  for (const f of spec.filters ?? []) {
    rows = rows.filter((r) => matchesFilter(r, f));
  }

  // Ordering by a plain column happens before the limit, as on the server.
  const aggOrderCol =
    hasAggregate && spec.order_by === `${spec.aggregate!.fn}_${spec.aggregate!.column}`
      ? spec.order_by
      : null;

  if (spec.order_by && !aggOrderCol) {
    rows = sortRows(rows, spec.order_by, orderDesc);
  }

  rows = rows.slice(0, hasAggregate ? MAX_ROWS : limit);

  let out: Record<string, unknown>[] = rows;

  if (hasAggregate) {
    out = groupAndAggregate(rows, spec.group_by!, spec.aggregate!);
    if (aggOrderCol) {
      out.sort((a, b) => {
        const d = numeric(a[aggOrderCol]) - numeric(b[aggOrderCol]);
        return orderDesc ? -d : d;
      });
    }
    if (limit < out.length) out = out.slice(0, limit);
  } else if (spec.select?.length) {
    const cols = spec.select;
    out = rows.map((r) => {
      const picked: Record<string, unknown> = {};
      for (const c of cols) picked[c] = r[c];
      return picked;
    });
  }

  return {
    rows: out,
    meta: {
      source: "offline",
      table: spec.table,
      syncedAt: tableMeta?.syncedAt ?? null,
      truncated: tableMeta?.truncated ?? false,
      rowsScanned: scoped.length,
    },
  };
}
