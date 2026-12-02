import { performanceMetrics } from "../shared/performance-metrics";

/** Full snapshots, but at most one write in flight and one latest desired value.
 * Local fallback stays synchronous. A failed remote write is never acknowledged.
 * Keeping only the latest pending full snapshot is safe: no incremental commands
 * are discarded. In particular, an old in-flight write must finish before clear.
 */
export class PendingRestorePersistence<T> {
  private desired: T[] | null = null;
  private localSaved: T[] | null = null;
  private remoteSaved: T[] | null = null;
  private running = false;
  private active = false;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private retryDelay = 1_000;
  private generation = 0;
  private wakeRequested = false;
  private readonly waiters = new Set<() => void>();

  constructor(
    private readonly equal: (left: T[], right: T[]) => boolean,
    private readonly saveLocal: (items: T[]) => void,
    private readonly saveRemote: (items: T[]) => Promise<boolean>,
    private readonly scope: "restore" | "history" = "restore"
  ) {}

  resume(): void { this.active = true; void this.drain(); }
  retryCurrent(): void { this.wakeRequested = true; void this.drain(); }
  invalidateLocal(): void { this.localSaved = null; }
  async flush(timeoutMs = 2_000): Promise<boolean> {
    this.retryCurrent();
    const saved = () => !this.desired || !!(this.localSaved && this.remoteSaved &&
      this.equal(this.localSaved, this.desired) && this.equal(this.remoteSaved, this.desired));
    if (saved()) return true;
    return new Promise((resolve) => {
      const finish = (result: boolean) => {
        clearTimeout(timer);
        this.waiters.delete(check);
        resolve(result);
      };
      const check = () => { if (saved()) finish(true); else if (!this.active) finish(false); };
      const timer = setTimeout(() => finish(false), timeoutMs);
      this.waiters.add(check);
      check();
    });
  }
  pause(): void {
    this.active = false;
    if (this.retry !== null) clearTimeout(this.retry);
    this.retry = null;
    for (const waiter of [...this.waiters]) waiter();
  }
  invalidate(): void {
    this.generation += 1;
    this.desired = null;
    this.localSaved = null;
    this.remoteSaved = null;
    if (this.retry !== null) clearTimeout(this.retry);
    this.retry = null;
  }
  request(items: T[], force = false): void {
    if (force) this.invalidate();
    this.desired = [...items];
    // Retain the current immediate local fallback, even while remote I/O waits.
    if (this.running) this.writeLocal();
    void this.drain();
  }
  private writeLocal(): boolean {
    if (!this.desired || !this.active) return true;
    if (this.localSaved && this.equal(this.localSaved, this.desired)) return true;
    const started = performanceMetrics.start();
    try {
      this.saveLocal(this.desired);
      this.localSaved = this.desired;
      performanceMetrics.finish(`${this.scope}.local.write.ms`, started);
      return true;
    } catch {
      performanceMetrics.record(`${this.scope}.local.failure`);
      return false;
    }
  }
  private async drain(): Promise<void> {
    if (this.running || !this.active || !this.desired) return;
    this.running = true;
    this.wakeRequested = false;
    let failed = !this.writeLocal();
    try {
      while (this.active && this.desired &&
             (!this.remoteSaved || !this.equal(this.remoteSaved, this.desired))) {
        const snapshot: T[] = this.desired;
        const generation = this.generation;
        const started = performanceMetrics.start();
        try {
          // False means this sink is unavailable, not that data was committed.
          if (!await this.saveRemote(snapshot)) {
            if (this.desired !== snapshot || generation !== this.generation) continue;
            break;
          }
          if (generation === this.generation) this.remoteSaved = snapshot;
          performanceMetrics.finish(`${this.scope}.remote.write.ms`, started);
          this.retryDelay = 1_000;
        } catch {
          performanceMetrics.record(`${this.scope}.remote.failure`);
          // If a newer snapshot arrived during the failed attempt, try that
          // immediately; otherwise retry with backoff without needing progress.
          if (this.desired !== snapshot || generation !== this.generation) continue;
          failed = true;
          break;
        }
      }
    } finally {
      this.running = false;
      for (const waiter of [...this.waiters]) waiter();
      if (this.wakeRequested && this.active) {
        this.wakeRequested = false;
        void this.drain();
      }
      if (failed && this.active && this.retry === null) {
        this.retry = setTimeout(() => {
          this.retry = null;
          void this.drain();
        }, this.retryDelay);
        this.retryDelay = Math.min(30_000, this.retryDelay * 2);
      }
    }
  }
}
