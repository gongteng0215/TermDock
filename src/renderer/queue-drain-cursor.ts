/** Scan the queue once per drain and compact once, instead of repeatedly
 * scanning blocked prefixes and splicing the remaining large array. FIFO and
 * each predicate's directory/concurrency/retry barriers are unchanged. */
export class QueueDrainCursor<T extends { transferId: string }> {
  private index = 0;
  private readonly selected = new Set<string>();
  constructor(private readonly queue: readonly T[]) {}
  take(ready: (job: T) => boolean): T | undefined {
    while (this.index < this.queue.length) {
      const job = this.queue[this.index++];
      if (!this.selected.has(job.transferId) && ready(job)) {
        this.selected.add(job.transferId);
        return job;
      }
    }
    return undefined;
  }
  compact(latest: T[]): T[] {
    return this.selected.size ? latest.filter((job) => !this.selected.has(job.transferId)) : latest;
  }
}
