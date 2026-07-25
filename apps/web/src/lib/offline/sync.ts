/**
 * Pulls a bounded, read-only mirror of the tenant's data into IndexedDB.
 *
 * Runs against Supabase with the user's own session, so RLS is what enforces
 * tenant scoping — the client never uses a service-role key and cannot widen
 * its own access. Only the tables in `SYNCED_TABLES` are copied.
 *
 * The mirror is deliberately capped per table. A cap that is hit is recorded as
 * `truncated`, which the query executor uses to refuse offline aggregates: a
 * total computed over a partial ledger under-reports money silently.
 */

import { getSupabase } from "../supabase";
import { replaceTable, readAllMeta, type TableMeta } from "./db";
import { SYNCED_TABLES, type TableSyncConfig } from "./schema";

export interface SyncProgress {
  table: string;
  label: string;
  /** 1-based index of the table currently syncing. */
  step: number;
  totalSteps: number;
  rows: number;
  truncated: boolean;
}

export interface TableSyncResult {
  table: string;
  label: string;
  rows: number;
  truncated: boolean;
  error?: string;
}

export interface SyncReport {
  startedAt: string;
  finishedAt: string;
  results: TableSyncResult[];
  /** True when every table synced without error. */
  ok: boolean;
  /** True when at least one table hit its row cap. */
  anyTruncated: boolean;
}

async function syncOne(
  tenantId: string,
  cfg: TableSyncConfig,
): Promise<TableSyncResult> {
  const sb = getSupabase();

  // Fetch one row beyond the cap purely to detect truncation.
  const { data, error } = await sb
    .from(cfg.table)
    .select("*")
    .eq("tenant_id", tenantId)
    .order(cfg.recencyColumn, { ascending: false, nullsFirst: false })
    .limit(cfg.maxRows + 1);

  if (error) {
    return {
      table: cfg.table,
      label: cfg.label,
      rows: 0,
      truncated: false,
      error: error.message,
    };
  }

  const all = (data ?? []) as Record<string, unknown>[];
  const truncated = all.length > cfg.maxRows;
  const rows = truncated ? all.slice(0, cfg.maxRows) : all;

  // Rows without an `id` cannot be keyed; skipping beats corrupting the store.
  const keyed = rows.filter((r) => typeof r.id === "string" && r.id.length > 0);

  await replaceTable(tenantId, cfg.table, keyed, {
    syncedAt: new Date().toISOString(),
    truncated,
  });

  return {
    table: cfg.table,
    label: cfg.label,
    rows: keyed.length,
    truncated,
  };
}

/**
 * Refreshes the whole local mirror. Requires network and an authenticated
 * Supabase session.
 *
 * Tables are synced sequentially: a PYME on a weak mobile link is better served
 * by steady progress than by four concurrent multi-thousand-row requests.
 */
export async function syncOfflineData(
  tenantId: string,
  onProgress?: (p: SyncProgress) => void,
): Promise<SyncReport> {
  if (!tenantId) throw new Error("syncOfflineData requiere un tenantId");

  const startedAt = new Date().toISOString();
  const results: TableSyncResult[] = [];

  for (let i = 0; i < SYNCED_TABLES.length; i++) {
    const cfg = SYNCED_TABLES[i];
    let result: TableSyncResult;
    try {
      result = await syncOne(tenantId, cfg);
    } catch (e: unknown) {
      result = {
        table: cfg.table,
        label: cfg.label,
        rows: 0,
        truncated: false,
        error: e instanceof Error ? e.message : "Error desconocido",
      };
    }
    results.push(result);
    onProgress?.({
      table: cfg.table,
      label: cfg.label,
      step: i + 1,
      totalSteps: SYNCED_TABLES.length,
      rows: result.rows,
      truncated: result.truncated,
    });
  }

  return {
    startedAt,
    finishedAt: new Date().toISOString(),
    results,
    ok: results.every((r) => !r.error),
    anyTruncated: results.some((r) => r.truncated),
  };
}

export interface OfflineStatus {
  /** Per-table metadata, empty when nothing has ever been synced. */
  tables: TableMeta[];
  /** Oldest successful sync across tables, or null. */
  oldestSyncedAt: string | null;
  totalRows: number;
  anyTruncated: boolean;
  /** True when at least one table has data available locally. */
  hasData: boolean;
}

export async function getOfflineStatus(
  tenantId: string,
): Promise<OfflineStatus> {
  const tables = tenantId ? await readAllMeta(tenantId) : [];
  const times = tables.map((t) => t.syncedAt).filter(Boolean).sort();
  return {
    tables,
    oldestSyncedAt: times[0] ?? null,
    totalRows: tables.reduce((n, t) => n + t.rowCount, 0),
    anyTruncated: tables.some((t) => t.truncated),
    hasData: tables.some((t) => t.rowCount > 0),
  };
}
