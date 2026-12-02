// Fixed metric names only: never attach commands, paths, terminal data or IDs.
export type PerformanceMetric =
  | "restore.scan.ms" | "restore.local.write.ms" | "restore.remote.write.ms"
  | "restore.local.failure" | "restore.remote.failure" | "restore.unchanged"
  | "history.local.write.ms" | "history.remote.write.ms" | "history.local.failure" | "history.remote.failure"
  | "terminal.input.dispatch.ms" | "terminal.output.parse.ms"
  | "terminal.output.characters" | "renderer.longtask.ms" | "transfer.flush.ms"
  | "restore.database.write.ms" | "terminal.input.write.ms"
  | "transfer.progress.publish" | "transfer.control.publish"
  | "terminal.output.batch.characters" | "terminal.output.pending.characters"
  | "main.scheduling.lag.ms" | "main.cpu.percent" | "main.memory.rss.bytes" | "main.memory.heap.bytes"
  | "renderer.scheduling.lag.ms" | "renderer.frame.ms" | "renderer.interaction.ms"
  | "fleet.scheduler.failure" | "fleet.sample.ms"
  | "saber.draw.submit.ms" | "saber.draw.gap.ms";

const LIMIT = 128;
interface MetricState { count: number; total: number; maximum: number; values: number[]; next: number }
interface Measurement { started: number; generation: number }

export class PerformanceMetrics {
  private enabled = false;
  private generation = 0;
  private readonly metrics = new Map<PerformanceMetric, MetricState>();

  setEnabled(value: boolean): void {
    if (this.enabled !== value) this.generation += 1;
    this.enabled = value;
  }
  get isEnabled(): boolean { return this.enabled; }
  reset(): void { this.generation += 1; this.metrics.clear(); }
  start(): Measurement | undefined {
    return this.enabled ? { started: performance.now(), generation: this.generation } : undefined;
  }
  finish(name: PerformanceMetric, measurement: Measurement | undefined): void {
    if (measurement && measurement.generation === this.generation) this.record(name, performance.now() - measurement.started);
  }
  record(name: PerformanceMetric, value = 1): void {
    if (!this.enabled || !Number.isFinite(value) || value < 0) return;
    let entry = this.metrics.get(name);
    if (!entry) {
      entry = { count: 0, total: 0, maximum: 0, values: [], next: 0 };
      this.metrics.set(name, entry);
    }
    entry.count += 1;
    entry.total += value;
    entry.maximum = Math.max(entry.maximum, value);
    entry.values[entry.next] = value;
    entry.next = (entry.next + 1) % LIMIT;
  }
  snapshot() {
    return [...this.metrics].map(([name, entry]) => {
      const sorted = [...entry.values].sort((a, b) => a - b);
      return {
        name, count: entry.count, total: entry.total, maximum: entry.maximum,
        average: entry.total / entry.count, recentSamples: sorted.length,
        recentP95: sorted[Math.max(0, Math.ceil(sorted.length * .95) - 1)] ?? 0
      };
    });
  }
}

export const performanceMetrics = new PerformanceMetrics();
export type PerformanceMetricSnapshot = ReturnType<PerformanceMetrics["snapshot"]>;
