import type { SftpTransferEvent } from "../../shared/sftp";
import { performanceMetrics } from "../../shared/performance-metrics";

export interface RuntimeTransfer extends SftpTransferEvent {
  createdAt: number;
  updatedAt: number;
  batchId?: string;
}

type Listener = () => void;
type Update = RuntimeTransfer[] | ((current: RuntimeTransfer[]) => RuntimeTransfer[]);
const progressFields = new Set(["transferredBytes", "totalBytes", "updatedAt"]);

function sameControlFields(left: RuntimeTransfer, right: RuntimeTransfer): boolean {
  // Repeated terminal events are real attempts, not byte-progress ticks. Keep
  // their latest time visible even when their status/message happen to match.
  if (right.status !== "queued" && right.status !== "running" && left.updatedAt !== right.updatedAt) return false;
  // Compare every non-progress field, including optional/future metadata. Never
  // hide a change to status, ownership, message, batch or sync context.
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  for (const key of keys) {
    if (!progressFields.has(key) &&
        left[key as keyof RuntimeTransfer] !== right[key as keyof RuntimeTransfer]) return false;
  }
  return true;
}

/** App subscribes to control changes. Visible rows subscribe to one entity.
 * Timers/coalescing stay with the existing event pump; the store owns no timer.
 */
export class TransferStore {
  private snapshot: RuntimeTransfer[] = [];
  private controlSnapshot: RuntimeTransfer[] = [];
  private byId = new Map<string, RuntimeTransfer>();
  private readonly controlListeners = new Set<Listener>();
  private readonly entityListeners = new Map<string, Set<Listener>>();

  getSnapshot = (): RuntimeTransfer[] => this.snapshot;
  getControlSnapshot = (): RuntimeTransfer[] => this.controlSnapshot;
  getTransfer = (id: string): RuntimeTransfer | undefined => this.byId.get(id);
  subscribeControl = (listener: Listener): (() => void) => {
    this.controlListeners.add(listener);
    return () => { this.controlListeners.delete(listener); };
  };
  subscribeTransfer = (id: string, listener: Listener): (() => void) => {
    let listeners = this.entityListeners.get(id);
    if (!listeners) { listeners = new Set(); this.entityListeners.set(id, listeners); }
    const subscribers = listeners;
    subscribers.add(listener);
    return () => {
      subscribers.delete(listener);
      if (subscribers.size === 0 && this.entityListeners.get(id) === subscribers) this.entityListeners.delete(id);
    };
  };
  setTransfers = (update: Update): void => {
    const next = typeof update === "function" ? update(this.snapshot) : update;
    if (next === this.snapshot) return;
    const nextById = new Map(next.map((item) => [item.transferId, item]));
    const controlChanged = next.length !== this.controlSnapshot.length ||
      this.controlSnapshot.some((previous) => {
        const current = nextById.get(previous.transferId);
        return !current || !sameControlFields(previous, current);
      });
    const previousById = this.byId;
    this.snapshot = next;
    this.byId = nextById;
    if (controlChanged) this.controlSnapshot = next;
    performanceMetrics.record("transfer.progress.publish");
    // Install both snapshots before notifying any observer, so synchronous reads
    // in actions and useSyncExternalStore always see the same latest state.
    if (controlChanged) {
      performanceMetrics.record("transfer.control.publish");
      for (const listener of [...this.controlListeners]) listener();
    }
    for (const [id, listeners] of [...this.entityListeners]) {
      if (previousById.get(id) !== nextById.get(id)) {
        for (const listener of [...listeners]) listener();
      }
    }
  };
}
