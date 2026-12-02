import { useSyncExternalStore } from "react";
import type { RuntimeTransfer } from "./stores/transfer-store";

export interface TransferProgressSource {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => RuntimeTransfer | undefined;
  formatProgress: (transfer: RuntimeTransfer) => string;
  formatTimestamp: (transfer: RuntimeTransfer) => string | null;
}

const noSubscription = () => () => {};
const noSnapshot = () => undefined;

// Works for standalone previews/legacy props too; they keep their static labels.
export function useTransferProgressLabels(view: {
  progressLabel: string;
  timeLabel?: string | null;
  liveProgress?: TransferProgressSource;
} | null) {
  const source = view?.liveProgress;
  const transfer = useSyncExternalStore(
    source?.subscribe ?? noSubscription,
    source?.getSnapshot ?? noSnapshot,
    noSnapshot
  );
  return {
    progressLabel: transfer && source ? source.formatProgress(transfer) : view?.progressLabel,
    timeLabel: transfer && source ? source.formatTimestamp(transfer) : view?.timeLabel
  };
}
