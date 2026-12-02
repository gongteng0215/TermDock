import type { PersistedTransferHistoryItem as Item, TransferHistoryState } from "../shared/transfer-persistence";
import { PendingRestorePersistence } from "./pending-restore-persistence";

const equalItem = (a: Item, b: Item) => a.key === b.key && a.sessionId === b.sessionId &&
  a.direction === b.direction && a.status === b.status && a.name === b.name &&
  a.localPath === b.localPath && a.remotePath === b.remotePath && a.updatedAt === b.updatedAt &&
  a.attemptCount === b.attemptCount && a.message === b.message;

export function readTransferHistoryMirror(key: string): { generation: number | null; items: Item[] } | null {
  try {
    const value = JSON.parse(window.localStorage.getItem(`${key}.mirror.v1`) ?? "null");
    if (value?.schema === 1 && Array.isArray(value.items) && value.items.length <= 800 &&
        (value.generation === null || Number.isSafeInteger(value.generation) && value.generation >= 0)) return value;
  } catch { /* An invalid mirror must not prevent reading the legacy fallback. */ }
  return null;
}

/** Serial full desired snapshots locally; only changed records cross IPC. A CAS
 * conflict stops remote retries until a deliberate hydration/import reset. Never
 * automatically rebase an old desired snapshot on a newly imported database.
 */
export class TransferHistoryPersistence {
  private base: TransferHistoryState | null = null;
  private generation = 0;
  readonly writer: PendingRestorePersistence<Item>;
  constructor(getApi: () => Window["termdock"]["storage"] | null, storageKey: string) {
    this.writer = new PendingRestorePersistence<Item>(
      (a, b) => a.length === b.length && a.every((item, index) => equalItem(item, b[index])),
      (items) => window.localStorage.setItem(`${storageKey}.mirror.v1`, JSON.stringify({
        schema: 1, generation: this.base?.generation ?? null, items
      })),
      async (items) => {
        const api = getApi();
        if (!api) return false;
        if (!api.patchTransferHistory) { await api.replaceTransferHistory(items); return true; }
        if (!this.base) return false;
        const generation = this.generation;
        const previous = new Map(this.base.items.map((item) => [item.key, item]));
        const current = new Map(items.map((item) => [item.key, item]));
        const upsert = items.filter((item) => !previous.has(item.key) || !equalItem(previous.get(item.key)!, item));
        const remove = [...previous.keys()].filter((key) => !current.has(key));
        if (!upsert.length && !remove.length) return true;
        const result = await api.patchTransferHistory({ expectedRevision: this.base.revision, upsert, remove });
        if (generation !== this.generation) return false;
        if (!result?.applied) { this.base = null; return false; }
        this.base = { revision: result.revision, generation: result.generation, items: [...items] };
        return true;
      },
      "history"
    );
  }
  hydrate(base: TransferHistoryState | null): number {
    this.generation += 1;
    this.base = base;
    this.writer.invalidate();
    return this.generation;
  }
  supplyBase(base: TransferHistoryState | null, generation: number): void {
    if (generation !== this.generation) return;
    this.base = base;
    this.writer.invalidateLocal();
    this.writer.retryCurrent();
  }
}
