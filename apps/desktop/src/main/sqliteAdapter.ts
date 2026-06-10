import Database from "better-sqlite3";
import { SqlStorageAdapter, type SQLiteBindValue, type SQLiteDatabaseLike } from "@lociiq/core";

/**
 * Adapts synchronous better-sqlite3 to the async SQLiteDatabaseLike surface
 * that the shared SqlStorageAdapter (packages/core) is written against.
 */
class BetterSqliteDriver implements SQLiteDatabaseLike {
  constructor(private db: Database.Database) {}

  async execAsync(source: string): Promise<void> {
    this.db.exec(source);
  }

  async runAsync(source: string, ...params: SQLiteBindValue[]): Promise<unknown> {
    return this.db.prepare(source).run(...params);
  }

  async getFirstAsync<T>(source: string, ...params: SQLiteBindValue[]): Promise<T | null> {
    return (this.db.prepare(source).get(...params) as T | undefined) ?? null;
  }

  async getAllAsync<T>(source: string, ...params: SQLiteBindValue[]): Promise<T[]> {
    return this.db.prepare(source).all(...params) as T[];
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    // better-sqlite3's .transaction() can't wrap async functions, so manage
    // the transaction manually. Safe because all ops on this single
    // connection are awaited sequentially inside task().
    this.db.exec("BEGIN");
    try {
      await task();
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }
}

/**
 * Desktop StorageAdapter: better-sqlite3 + the shared SQL implementation.
 *
 * Runs ONLY in the Electron main process — the renderer reaches it through
 * the IPC handlers in storageIpc.ts (spec §12). Call init() before first use.
 */
export class SQLiteStorageAdapter extends SqlStorageAdapter {
  private sqlite: Database.Database;

  constructor(filename = ":memory:") {
    const sqlite = new Database(filename);
    sqlite.pragma("journal_mode = WAL");
    super(new BetterSqliteDriver(sqlite));
    this.sqlite = sqlite;
  }

  close(): void {
    this.sqlite.close();
  }
}
