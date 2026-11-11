import type {
  PersistedTransferHistoryItem,
  PersistedTransferPendingRestoreItem
} from "../../../shared/transfer-persistence.js";
import type Database from "better-sqlite3";

interface TransferHistoryRow {
  entry_key: string;
  session_id: string;
  direction: string;
  status: string;
  name: string;
  local_path: string;
  remote_path: string;
  updated_at: number;
  attempt_count: number;
  message: string | null;
}

interface TransferPendingRow {
  entry_key: string;
  session_id: string;
  direction: string;
  local_path: string;
  remote_path: string;
  name: string;
}

function rowToHistoryItem(row: TransferHistoryRow): PersistedTransferHistoryItem {
  const item: PersistedTransferHistoryItem = {
    key: row.entry_key,
    sessionId: row.session_id,
    direction: row.direction as PersistedTransferHistoryItem["direction"],
    status: row.status as PersistedTransferHistoryItem["status"],
    name: row.name,
    localPath: row.local_path,
    remotePath: row.remote_path,
    updatedAt: row.updated_at,
    attemptCount: row.attempt_count
  };
  if (row.message) {
    item.message = row.message;
  }
  return item;
}

function rowToPendingItem(row: TransferPendingRow): PersistedTransferPendingRestoreItem {
  return {
    key: row.entry_key,
    sessionId: row.session_id,
    direction: row.direction as PersistedTransferPendingRestoreItem["direction"],
    localPath: row.local_path,
    remotePath: row.remote_path,
    name: row.name
  };
}

export class SqliteTransferStore {
  private readonly db: Database.Database;
  private readonly insertHistory: Database.Statement;
  private readonly insertPending: Database.Statement;
  private readonly historyRows: Database.Statement;
  private readonly deleteHistoryEntry: Database.Statement;

  constructor(db: Database.Database) {
    this.db = db;
    this.historyRows = this.db.prepare("SELECT * FROM transfer_history ORDER BY updated_at DESC");
    this.deleteHistoryEntry = this.db.prepare("DELETE FROM transfer_history WHERE entry_key = ?");
    this.insertHistory = this.db.prepare(`
INSERT INTO transfer_history (
  entry_key, session_id, direction, status, name, local_path, remote_path,
  updated_at, attempt_count, message
) VALUES (
  @entry_key, @session_id, @direction, @status, @name, @local_path, @remote_path,
  @updated_at, @attempt_count, @message
)`);
    this.insertPending = this.db.prepare(`
INSERT INTO transfer_pending_restore (
  entry_key, session_id, direction, local_path, remote_path, name
) VALUES (
  @entry_key, @session_id, @direction, @local_path, @remote_path, @name
)`);
  }

  listHistory(): PersistedTransferHistoryItem[] {
    const rows = this.historyRows.all() as TransferHistoryRow[];
    return rows.map(rowToHistoryItem);
  }

  isHistoryEmpty(): boolean {
    const row = this.db.prepare("SELECT COUNT(*) AS count FROM transfer_history").get() as {
      count: number;
    };
    return row.count === 0;
  }

  replaceHistory(items: PersistedTransferHistoryItem[]): void {
    const replace = this.db.transaction((next: PersistedTransferHistoryItem[]) => {
      if (next.length === 0) {
        this.db.prepare("DELETE FROM transfer_history").run();
        return;
      }
      // Preserve the full-snapshot API and immediate transaction, but avoid
      // deleting/reinserting every unchanged row after each small file finishes.
      // Read inside the transaction instead of caching data across writers.
      const existing = new Map((this.historyRows.all() as TransferHistoryRow[]).map((row) => [row.entry_key, row]));
      const seen = new Set<string>();
      for (const item of next) {
        if (seen.has(item.key)) throw new Error("Duplicate transfer history key.");
        seen.add(item.key);
        const row = existing.get(item.key);
        if (row && row.session_id === item.sessionId && row.direction === item.direction &&
          row.status === item.status && row.name === item.name && row.local_path === item.localPath &&
          row.remote_path === item.remotePath && row.updated_at === item.updatedAt &&
          row.attempt_count === item.attemptCount && row.message === (item.message ?? null)) continue;
        if (row) this.deleteHistoryEntry.run(item.key);
        this.insertHistory.run({
          entry_key: item.key,
          session_id: item.sessionId,
          direction: item.direction,
          status: item.status,
          name: item.name,
          local_path: item.localPath,
          remote_path: item.remotePath,
          updated_at: item.updatedAt,
          attempt_count: item.attemptCount,
          message: item.message ?? null
        });
      }
      for (const key of existing.keys()) {
        if (!seen.has(key)) this.deleteHistoryEntry.run(key);
      }
    });
    // Acquire the write reservation before reading the diff, as the original
    // delete-first transaction did, avoiding read-to-write upgrade contention.
    replace.immediate(items);
  }

  listPendingRestore(): PersistedTransferPendingRestoreItem[] {
    const rows = this.db
      .prepare("SELECT * FROM transfer_pending_restore")
      .all() as TransferPendingRow[];
    return rows.map(rowToPendingItem);
  }

  isPendingRestoreEmpty(): boolean {
    const row = this.db
      .prepare("SELECT COUNT(*) AS count FROM transfer_pending_restore")
      .get() as { count: number };
    return row.count === 0;
  }

  replacePendingRestore(items: PersistedTransferPendingRestoreItem[]): void {
    const replace = this.db.transaction((next: PersistedTransferPendingRestoreItem[]) => {
      this.db.prepare("DELETE FROM transfer_pending_restore").run();
      for (const item of next) {
        this.insertPending.run({
          entry_key: item.key,
          session_id: item.sessionId,
          direction: item.direction,
          local_path: item.localPath,
          remote_path: item.remotePath,
          name: item.name
        });
      }
    });
    replace(items);
  }
}
