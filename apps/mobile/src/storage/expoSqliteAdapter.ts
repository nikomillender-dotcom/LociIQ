import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import { SqlStorageAdapter } from "@lociiq/core";

/**
 * Mobile StorageAdapter: expo-sqlite + the shared SQL implementation.
 *
 * expo-sqlite's SQLiteDatabase structurally satisfies SQLiteDatabaseLike
 * (the async API introduced in SDK 50 — exec/run/getFirst/getAll/
 * withTransactionAsync), so all SQL and row mapping comes from
 * SqlStorageAdapter in @lociiq/core. That shared implementation is
 * conformance-tested in apps/desktop under Node; this file is glue only.
 */
export class ExpoSQLiteStorageAdapter extends SqlStorageAdapter {
  constructor(db: SQLiteDatabase) {
    super(db);
  }
}

/** Open (or create) the app database and return a ready-to-use adapter. */
export async function openStorage(
  databaseName = "lociiq.db"
): Promise<ExpoSQLiteStorageAdapter> {
  const db = await openDatabaseAsync(databaseName);
  // WAL improves concurrent read performance during review sessions
  await db.execAsync("PRAGMA journal_mode = WAL;");
  const adapter = new ExpoSQLiteStorageAdapter(db);
  await adapter.init();
  return adapter;
}
