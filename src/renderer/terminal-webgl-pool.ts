import type { IDisposable, Terminal } from "@xterm/xterm";
import type { WebglAddon } from "@xterm/addon-webgl";

type WebglModule = typeof import("@xterm/addon-webgl");
let moduleRequest: Promise<WebglModule> | null = null;
function loadWebgl(): Promise<WebglModule> {
  if (!moduleRequest) {
    moduleRequest = import("@xterm/addon-webgl").catch((error: unknown) => {
      moduleRequest = null;
      throw error;
    });
  }
  return moduleRequest;
}

interface RendererEntry {
  terminal: Terminal;
  addon: WebglAddon | null;
  lossSubscription: IDisposable | null;
  loading: boolean;
  failed: boolean;
  lastUsed: number;
}

/** Keep terminal buffers/connections alive, but bound GPU renderer residency. */
export class TerminalWebglPool {
  private readonly entries = new Map<string, RendererEntry>();
  private activeTabId: string | null = null;
  private visible = true;
  private clock = 0;

  constructor(private readonly maxResident = 2) {}

  register(tabId: string, terminal: Terminal): void {
    if (this.entries.get(tabId)?.terminal === terminal) return;
    this.remove(tabId);
    const entry: RendererEntry = {
      terminal, addon: null, lossSubscription: null,
      loading: false, failed: false, lastUsed: 0
    };
    this.entries.set(tabId, entry);
    if (tabId === this.activeTabId && this.visible) {
      entry.lastUsed = ++this.clock;
      void this.activate(tabId, entry);
    }
  }

  setActive(tabId: string | null, visible: boolean): void {
    const changed = tabId !== this.activeTabId || visible !== this.visible;
    this.activeTabId = tabId;
    this.visible = visible;
    if (!visible || !tabId) {
      for (const entry of this.entries.values()) this.release(entry);
      return;
    }
    const entry = this.entries.get(tabId);
    if (!entry) return;
    // Retry a lost/unavailable context only on explicit reactivation, never
    // repeatedly during progress/status renders while a driver is unavailable.
    if (changed) entry.failed = false;
    entry.lastUsed = ++this.clock;
    void this.activate(tabId, entry);
  }

  remove(tabId: string): void {
    const entry = this.entries.get(tabId);
    if (!entry) return;
    this.entries.delete(tabId);
    this.release(entry);
  }

  clear(): void {
    const oldEntries = [...this.entries.values()];
    this.entries.clear();
    this.activeTabId = null;
    for (const entry of oldEntries) this.release(entry);
    // Reusable after React's development effect cleanup/setup cycle.
  }

  private isCurrent(tabId: string, entry: RendererEntry): boolean {
    return this.visible && this.activeTabId === tabId && this.entries.get(tabId) === entry;
  }

  private release(entry: RendererEntry): void {
    const addon = entry.addon;
    entry.addon = null;
    entry.lossSubscription?.dispose();
    entry.lossSubscription = null;
    if (addon) {
      try { addon.dispose(); } catch { /* Optional renderer cleanup must not stop the terminal. */ }
    }
  }

  private makeRoom(target: RendererEntry): void {
    const resident = [...this.entries.values()].filter((entry) => entry.addon && entry !== target)
      .sort((left, right) => left.lastUsed - right.lastUsed);
    while (resident.length >= Math.max(1, this.maxResident)) {
      this.release(resident.shift()!);
    }
  }

  private async activate(tabId: string, entry: RendererEntry): Promise<void> {
    if (entry.addon || entry.loading || entry.failed || !this.isCurrent(tabId, entry)) return;
    entry.loading = true;
    try {
      const { WebglAddon } = await loadWebgl();
      // A tab may have closed, changed, or been replaced during module loading.
      if (!this.isCurrent(tabId, entry) || entry.addon) return;
      this.makeRoom(entry);
      const addon = new WebglAddon();
      entry.addon = addon;
      entry.lossSubscription = addon.onContextLoss(() => {
        if (entry.addon !== addon) return;
        entry.failed = true;
        this.release(entry);
      });
      // Disposing a loaded addon restores xterm's built-in renderer. The pool
      // never resets buffers, writes input, changes PTY size, or closes SSH.
      entry.terminal.loadAddon(addon);
      if (entry.addon === addon) entry.terminal.refresh(0, Math.max(0, entry.terminal.rows - 1));
    } catch {
      entry.failed = true;
      this.release(entry);
    } finally {
      entry.loading = false;
    }
  }
}
