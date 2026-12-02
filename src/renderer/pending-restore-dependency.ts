interface RestoreTransfer {
  transferId: string;
  tabId: string;
  sessionId?: string;
  status: string;
  direction: string;
  localPath: string;
  remotePath: string;
  name: string;
}

/** Bounded by the existing runtime list (160), rather than scanning all queued
 * jobs on every byte-progress tick. Ignore progress timestamps and display order.
 * Retain status changes because moving between queued/running can change queues.
 */
export function createPendingRestoreDependencySelector() {
  let previous: string[][] = [];
  let previousInput: readonly RestoreTransfer[] | null = null;
  return (transfers: readonly RestoreTransfer[]): readonly string[][] => {
    if (transfers === previousInput) return previous;
    previousInput = transfers;
    const next = transfers.filter((item) => item.status === "queued" || item.status === "running")
      .map((item) => [item.transferId, item.tabId, item.sessionId ?? "", item.status,
        item.direction, item.localPath, item.remotePath, item.name])
      .sort((left, right) => left[0] < right[0] ? -1 : left[0] > right[0] ? 1 : 0);
    if (previous.length === next.length && next.every((row, index) =>
      row.every((value, field) => value === previous[index][field]))) return previous;
    previous = next;
    return previous;
  };
}
