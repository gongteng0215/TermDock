import { performanceMetrics } from "../../shared/performance-metrics.js";

let timer: ReturnType<typeof setInterval> | null = null;
export function configureMainPerformance(enabled: boolean, reset = false): void {
  if (timer) clearInterval(timer);
  timer = null;
  performanceMetrics.setEnabled(enabled);
  if (reset) performanceMetrics.reset();
  if (!enabled) return;
  let previous = performance.now();
  let cpu = process.cpuUsage();
  timer = setInterval(() => {
    const now = performance.now();
    const elapsed = now - previous;
    previous = now;
    performanceMetrics.record("main.scheduling.lag.ms", Math.max(0, elapsed - 250));
    const nextCpu = process.cpuUsage();
    performanceMetrics.record("main.cpu.percent", (nextCpu.user - cpu.user + nextCpu.system - cpu.system) / Math.max(1, elapsed * 10));
    cpu = nextCpu;
    const memory = process.memoryUsage();
    performanceMetrics.record("main.memory.rss.bytes", memory.rss);
    performanceMetrics.record("main.memory.heap.bytes", memory.heapUsed);
  }, 250);
  timer.unref();
}
