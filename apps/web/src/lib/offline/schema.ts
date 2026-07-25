/**
 * Client-side mirror of the server's controlled query builder allowlist.
 *
 * MUST stay in sync with `apps/api/app/core/query_builder.py`. The whole point
 * of the declarative spec is that the *same* `QuerySpec` runs server-side
 * against Postgres and client-side against IndexedDB; if the two allowlists
 * drift, the agent gets different answers depending on connectivity.
 */

export type FilterOp =
  | "eq"
  | "neq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "in_"
  | "like"
  | "ilike";

export type AggregateFn = "sum" | "count" | "avg" | "min" | "max";

export interface Filter {
  column: string;
  op: FilterOp;
  value: unknown;
}

export interface Aggregate {
  column: string;
  fn: AggregateFn;
}

/** Identical shape to the server's `QuerySpec` dataclass. */
export interface QuerySpec {
  table: string;
  select?: string[] | null;
  filters?: Filter[] | null;
  group_by?: string[] | null;
  aggregate?: Aggregate | null;
  order_by?: string | null;
  order_desc?: boolean;
  limit?: number;
}

export const ALLOWED_OPS: ReadonlySet<string> = new Set<FilterOp>([
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "in_",
  "like",
  "ilike",
]);

export const ALLOWED_AGGREGATES: ReadonlySet<string> = new Set<AggregateFn>([
  "sum",
  "count",
  "avg",
  "min",
  "max",
]);

/** Server parity: `MAX_ROWS = 1000`. */
export const MAX_ROWS = 1000;

export const ALLOWED_COLUMNS: Readonly<Record<string, ReadonlySet<string>>> = {
  comprobantes: new Set([
    "id", "origen", "periodo", "tipo_cp", "serie", "numero",
    "fecha_emision", "fecha_vcto", "ruc_contraparte",
    "razon_social_contraparte", "base_imponible", "igv",
    "total", "moneda", "estado_tesorito", "estado_sunat",
    "clasif_bienes_serv", "detraccion_pct", "created_at",
  ]),
  bank_movements: new Set([
    "id", "banco", "fecha", "glosa", "nro_operacion",
    "monto", "direccion", "area", "conciliado", "created_at",
  ]),
  contactables: new Set([
    "id", "tipo", "ruc", "razon_social", "estado_sunat",
    "condicion_sunat", "pago_score", "pago_dias_promedio",
  ]),
  reconciliations: new Set([
    "id", "comprobante_id", "score", "estado",
    "aprobado_por", "aprobado_at", "created_at",
  ]),
};

/**
 * Tables replicated for offline reads.
 *
 * Deliberately a subset of the server allowlist:
 *   - `reconciliation_lines` has NO `tenant_id` column (access is meant to go
 *     through its `reconciliations` parent), so it cannot be tenant-scoped
 *     safely on the client. Note this also means the server's query builder,
 *     which unconditionally applies `.eq("tenant_id", ...)`, cannot query it
 *     either — a pre-existing server-side issue, not introduced here.
 *   - `export_jobs` is job bookkeeping; useless with no network.
 */
export interface TableSyncConfig {
  /** Store name — matches the Postgres table name. */
  table: string;
  /** Column used to order rows when applying the sync cap (newest kept). */
  recencyColumn: string;
  /** Hard cap on locally mirrored rows for this table. */
  maxRows: number;
  /** Human label for the sync UI. */
  label: string;
}

export const SYNCED_TABLES: readonly TableSyncConfig[] = [
  {
    table: "comprobantes",
    recencyColumn: "fecha_emision",
    maxRows: 5000,
    label: "Comprobantes",
  },
  {
    table: "bank_movements",
    recencyColumn: "fecha",
    maxRows: 5000,
    label: "Movimientos bancarios",
  },
  {
    table: "reconciliations",
    recencyColumn: "created_at",
    maxRows: 5000,
    label: "Conciliaciones",
  },
  {
    table: "contactables",
    recencyColumn: "razon_social",
    maxRows: 2000,
    label: "Contactos",
  },
];

export const SYNCED_TABLE_NAMES: readonly string[] = SYNCED_TABLES.map(
  (t) => t.table,
);

export function isSyncedTable(table: string): boolean {
  return SYNCED_TABLE_NAMES.includes(table);
}
