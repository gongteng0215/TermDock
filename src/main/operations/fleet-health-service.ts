import { BrowserWindow, Notification } from "electron";
import { performanceMetrics } from "../../shared/performance-metrics.js";

import type { SqliteOperationsStore } from "../storage/sqlite/sqlite-operations-store.js";
import type { TerminalService } from "../terminal/terminal-service.js";

const TICK_INTERVAL_MS = 10_000;
const MAX_PARALLEL_MONITORS = 8;

/**
 * Runs pinned health checks independently from terminal tabs. It deliberately
 * uses the renderer's WebContents only as an event destination: TerminalService
 * performs non-interactive trust checks, so a background poll never opens an
 * authentication or host-key prompt.
 */
export class FleetHealthService {
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly active = new Set<string>();
  private readonly retryAt = new Map<string, number>();
  private readonly failures = new Map<string, number>();
  private readonly lastCollectedAt = new Map<string, number>();

  constructor(
    private readonly store: SqliteOperationsStore | null,
    private readonly terminalService: TerminalService
  ) {}

  start(): void {
    if (!this.store || this.timer) return;
    this.timer = setInterval(() => {
      this.scheduleTick();
    }, TICK_INTERVAL_MS);
    this.scheduleTick();
  }

  dispose(): void {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  private scheduleTick(): void {
    void this.tick().catch(() => performanceMetrics.record("fleet.scheduler.failure"));
  }

  private async tick(): Promise<void> {
    if (!this.store || !this.timer) return;
    const targetWindow = BrowserWindow.getAllWindows().find((windowRef) => !windowRef.isDestroyed());
    if (!targetWindow) return;
      const now = Date.now();
      const throttleMultiplier = this.terminalService.hasActiveTransfers() ? 2 : 1;
      const monitors = this.store.listPinnedMonitors();
      const due = monitors
        .filter((monitor) => monitor.enabled)
        .filter((monitor) => {
          const previous = this.lastCollectedAt.get(monitor.sessionId) ?? 0;
          return !this.active.has(monitor.sessionId) && now >= (this.retryAt.get(monitor.sessionId) ?? 0) &&
            now - previous >= monitor.intervalSeconds * 1_000 * throttleMultiplier;
        })
        .sort((a, b) => ((this.lastCollectedAt.get(a.sessionId) ?? 0) + a.intervalSeconds * 1000) -
          ((this.lastCollectedAt.get(b.sessionId) ?? 0) + b.intervalSeconds * 1000))
        .slice(0, Math.max(0, MAX_PARALLEL_MONITORS - this.active.size));
      const retained = new Set(monitors.map((monitor) => monitor.sessionId));
      for (const id of this.lastCollectedAt.keys()) if (!retained.has(id) && !this.active.has(id)) {
        this.lastCollectedAt.delete(id); this.retryAt.delete(id); this.failures.delete(id);
      }
      for (const monitor of due) {
        this.active.add(monitor.sessionId);
        const started = performanceMetrics.start();
        this.lastCollectedAt.set(monitor.sessionId, now);
        void this.terminalService.collectPinnedHealth(monitor.sessionId, targetWindow.webContents).then((observation) => {
          const failed = observation.connectionState !== "healthy";
          const failures = failed ? Math.min(6, (this.failures.get(monitor.sessionId) ?? 0) + 1) : 0;
          this.failures.set(monitor.sessionId, failures);
          this.retryAt.set(monitor.sessionId, Date.now() + (failed ? Math.min(300_000, 10_000 * 2 ** failures) : 0));
          if (this.timer && !targetWindow.isDestroyed() && this.store?.getPinnedMonitor(monitor.sessionId)?.enabled) {
            this.notifyIfNeeded(monitor.sessionId, monitor.cooldownSeconds ?? 300, targetWindow);
          }
        }).catch(() => {
          this.retryAt.set(monitor.sessionId, Date.now() + 60_000);
        }).finally(() => {
          this.active.delete(monitor.sessionId);
          performanceMetrics.finish("fleet.sample.ms", started);
          if (this.timer) this.scheduleTick();
        });
      }
  }

  private notifyIfNeeded(sessionId: string, cooldownSeconds: number, targetWindow: BrowserWindow): void {
    if (!this.store || !Notification.isSupported()) return;
    const candidate = this.store.getActiveHealthIncident(sessionId);
    if (!candidate) return;
    const incident = this.store.claimHealthIncidentNotification(candidate.id, cooldownSeconds);
    if (!incident) return;
    const notification = new Notification({
      title: `TermDock Fleet: ${incident.severity === "critical" ? "Critical" : "Warning"}`,
      body: `${sessionId} · ${incident.conditionKeys.join(", ") || "health threshold"}`,
      urgency: incident.severity === "critical" ? "critical" : "normal"
    });
    notification.on("click", () => {
      if (targetWindow.isDestroyed()) return;
      if (targetWindow.isMinimized()) targetWindow.restore();
      targetWindow.show();
      targetWindow.focus();
      targetWindow.webContents.send("operations:event", { type: "focusHealthIncident", incidentId: incident.id });
    });
    notification.show();
  }
}
