/**
 * Offline data plane — a bounded, read-only IndexedDB mirror of the tenant's
 * data, queryable with the same declarative `QuerySpec` the server uses.
 *
 * This is what gives the offline assistant something to answer *from*: the
 * service worker deliberately does not cache Supabase responses (that would
 * risk serving one tenant's rows to another profile on the same device), so
 * local reads go through here instead.
 *
 * Scope, stated plainly:
 *   - READ ONLY. Nothing here writes back. Reconciliation confirmations and
 *     SUNAT sync stay online-only, per the product's trust guarantees.
 *   - PARTIAL. Each table is capped; a table that hit its cap is marked
 *     `truncated` and offline aggregates over it are refused by default.
 *   - STALE BY DEFINITION. Every result carries `syncedAt`; surface it.
 */

export {
  ALLOWED_AGGREGATES,
  ALLOWED_COLUMNS,
  ALLOWED_OPS,
  MAX_ROWS,
  SYNCED_TABLES,
  SYNCED_TABLE_NAMES,
  isSyncedTable,
  type Aggregate,
  type AggregateFn,
  type Filter,
  type FilterOp,
  type QuerySpec,
  type TableSyncConfig,
} from "./schema";

export {
  openTenantDB,
  readAllMeta,
  readMeta,
  readTable,
  replaceTable,
  wipeAllTenantDBs,
  wipeTenantDB,
  type OfflineRow,
  type TableMeta,
} from "./db";

export {
  OfflineDataIncompleteError,
  OfflineQueryError,
  executeOfflineQuery,
  type ExecuteOptions,
  type OfflineQueryMeta,
  type OfflineQueryResult,
} from "./query-executor";

export {
  getOfflineStatus,
  syncOfflineData,
  type OfflineStatus,
  type SyncProgress,
  type SyncReport,
  type TableSyncResult,
} from "./sync";
