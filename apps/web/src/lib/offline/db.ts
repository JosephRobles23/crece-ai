/**
 * IndexedDB storage for the offline read cache.
 *
 * TENANT ISOLATION: one database *per tenant* (`krece-offline-v1-<tenantId>`),
 * not one shared database with a `tenant_id` filter. Crece is multi-tenant and
 * `CLAUDE.md` forbids cross-tenant data access; a forgotten filter in a single
 * shared store would leak one company's ledger to the next profile signed in on
 * the same device. Separate databases make that failure mode impossible, and
 * make sign-out a single delete. Rows still carry `tenant_id` and the query
 * executor re-checks it — defence in depth.
 */

import { openDB, deleteDB, type IDBPDatabase } from "idb";
import { SYNCED_TABLE_NAMES } from "./schema";

const DB_PREFIX = "krece-offline-v1-";
const META_STORE = "__meta";

export interface TableMeta {
  table: string;
  /** ISO timestamp of the last successful sync for this table. */
  syncedAt: string;
  rowCount: number;
  /**
   * True when the table hit its sync cap, i.e. the local mirror is a PARTIAL
   * copy. Aggregates over a truncated table are wrong, not merely stale.
   */
  truncated: boolean;
}

export type OfflineRow = Record<string, unknown> & { id?: string };

function dbName(tenantId: string): string {
  return `${DB_PREFIX}${tenantId}`;
}

export async function openTenantDB(
  tenantId: string,
): Promise<IDBPDatabase> {
  if (!tenantId) throw new Error("openTenantDB requiere un tenantId");

  return openDB(dbName(tenantId), 1, {
    upgrade(db) {
      for (const table of SYNCED_TABLE_NAMES) {
        if (!db.objectStoreNames.contains(table)) {
          db.createObjectStore(table, { keyPath: "id" });
        }
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: "table" });
      }
    },
  });
}

/**
 * Replaces a table's contents in one transaction.
 *
 * Full replace rather than an incremental merge: without a reliable
 * server-side deletion feed, merging would let rows deleted upstream linger
 * locally and silently skew totals.
 */
export async function replaceTable(
  tenantId: string,
  table: string,
  rows: OfflineRow[],
  meta: Omit<TableMeta, "table" | "rowCount">,
): Promise<void> {
  const db = await openTenantDB(tenantId);
  try {
    const tx = db.transaction([table, META_STORE], "readwrite");
    const store = tx.objectStore(table);
    await store.clear();
    for (const row of rows) {
      // Stamp the tenant so the executor can re-verify (defence in depth).
      await store.put({ ...row, tenant_id: row.tenant_id ?? tenantId });
    }
    await tx.objectStore(META_STORE).put({
      table,
      rowCount: rows.length,
      ...meta,
    } satisfies TableMeta);
    await tx.done;
  } finally {
    db.close();
  }
}

export async function readTable(
  tenantId: string,
  table: string,
): Promise<OfflineRow[]> {
  const db = await openTenantDB(tenantId);
  try {
    if (!db.objectStoreNames.contains(table)) return [];
    return (await db.getAll(table)) as OfflineRow[];
  } finally {
    db.close();
  }
}

export async function readMeta(
  tenantId: string,
  table: string,
): Promise<TableMeta | null> {
  const db = await openTenantDB(tenantId);
  try {
    return ((await db.get(META_STORE, table)) as TableMeta | undefined) ?? null;
  } finally {
    db.close();
  }
}

export async function readAllMeta(tenantId: string): Promise<TableMeta[]> {
  const db = await openTenantDB(tenantId);
  try {
    return (await db.getAll(META_STORE)) as TableMeta[];
  } finally {
    db.close();
  }
}

/** Deletes this tenant's local mirror. Call on sign-out. */
export async function wipeTenantDB(tenantId: string): Promise<void> {
  await deleteDB(dbName(tenantId));
}

/**
 * Deletes every Crece offline database except (optionally) the current tenant's.
 *
 * Use on sign-out or tenant switch so one company's data never outlives its
 * session on a shared device. `indexedDB.databases()` is unavailable in some
 * browsers (notably older Firefox); there we can only drop the known tenant,
 * which is why sign-out should always pass the tenant it is leaving.
 */
export async function wipeAllTenantDBs(keepTenantId?: string): Promise<number> {
  if (typeof indexedDB === "undefined") return 0;

  let names: string[] = [];
  try {
    if (typeof indexedDB.databases === "function") {
      const list = await indexedDB.databases();
      names = list
        .map((d) => d.name ?? "")
        .filter((n) => n.startsWith(DB_PREFIX));
    }
  } catch {
    names = [];
  }

  const keep = keepTenantId ? dbName(keepTenantId) : null;
  const targets = names.filter((n) => n !== keep);
  await Promise.all(targets.map((n) => deleteDB(n)));
  return targets.length;
}
