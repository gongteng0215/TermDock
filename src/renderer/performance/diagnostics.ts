import { performanceMetrics } from "../../shared/performance-metrics";

let observer: PerformanceObserver | null = null;
let samplingTimer: ReturnType<typeof setInterval> | null = null;
let frame: number | null = null;
let removeVisibilityListener: (() => void) | null = null;
// Deliberately opt-in and session-only. No persistence or console spam.
export function setPerformanceDiagnosticsEnabled(enabled: boolean): void {
  observer?.disconnect();
  observer = null;
  if (samplingTimer) clearInterval(samplingTimer);
  samplingTimer = null;
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  removeVisibilityListener?.();
  removeVisibilityListener = null;
  performanceMetrics.setEnabled(enabled);
  if (!enabled) return;
  let lastTick = performance.now();
  samplingTimer = setInterval(() => {
    const now = performance.now();
    if (!document.hidden) performanceMetrics.record("renderer.scheduling.lag.ms", Math.max(0, now - lastTick - 250));
    lastTick = now;
  }, 250);
  let previousFrame: number | null = null;
  const resetTiming = () => { previousFrame = null; lastTick = performance.now(); };
  document.addEventListener("visibilitychange", resetTiming);
  removeVisibilityListener = () => document.removeEventListener("visibilitychange", resetTiming);
  const sampleFrame = (now: number) => {
    if (!document.hidden && previousFrame !== null) performanceMetrics.record("renderer.frame.ms", now - previousFrame);
    previousFrame = document.hidden ? null : now;
    frame = requestAnimationFrame(sampleFrame);
  };
  frame = requestAnimationFrame(sampleFrame);
  if (typeof PerformanceObserver === "undefined") return;
  const supported = PerformanceObserver.supportedEntryTypes;
  const entryTypes = ["longtask", "event"].filter((type) => supported.includes(type));
  if (!entryTypes.length) return;
  try {
    observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) performanceMetrics.record(entry.entryType === "event" ? "renderer.interaction.ms" : "renderer.longtask.ms", entry.duration);
    });
    observer.observe({ entryTypes });
  } catch {
    observer?.disconnect();
    observer = null;
  }
}

export const performanceDiagnostics = Object.freeze({
  enable: async (enabled: boolean) => {
    setPerformanceDiagnosticsEnabled(enabled === true);
    await window.termdock?.system.configurePerformanceMetrics?.(enabled === true, false);
  },
  reset: async () => {
    performanceMetrics.reset();
    await window.termdock?.system.configurePerformanceMetrics?.(performanceMetrics.isEnabled, true);
  },
  snapshot: async () => ({
    schema: 1,
    renderer: { enabled: performanceMetrics.isEnabled, metrics: performanceMetrics.snapshot() },
    main: await window.termdock?.system.getPerformanceMetrics?.() ?? null
  })
});
