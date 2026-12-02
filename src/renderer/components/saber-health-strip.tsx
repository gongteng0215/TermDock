import type { ComponentProps, CSSProperties } from "react";
import { Activity } from "lucide-react";

import { ServerHealthInspectorContent } from "./server-health-inspector-content";

type HealthProps = ComponentProps<typeof ServerHealthInspectorContent>;

function HealthMetric({ label, value, percent, alert, resource }: {
  resource: "cpu" | "memory" | "gpu" | "vram";
  label: string;
  value: string;
  percent?: number;
  alert?: boolean;
}) {
  return (
    <span className={`saber-health-strip__metric${alert ? " is-alert" : ""}`} data-resource={resource}>
      <span>{label}<strong title={value}>{value}</strong></span>
      <span
        className="saber-health-strip__track"
        style={{ "--saber-health-pct": `${percent === undefined || !Number.isFinite(percent) ? 0 : Math.max(0, Math.min(100, percent))}%` } as CSSProperties}
      ><i /></span>
    </span>
  );
}

export function SaberHealthStrip({ health, disabled, onOpenDetails }: {
  health: HealthProps;
  disabled: boolean;
  onOpenDetails: () => void;
}) {
  const snapshot = health.isConnected ? health.serverHealth : null;
  const metrics = snapshot ? health.metrics : null;
  const gpu = snapshot?.gpus?.[0];
  const gpuPercent = gpu?.utilizationPercent;
  const vramPercent = gpu?.memoryTotalBytes && gpu.memoryUsedBytes !== undefined
    ? gpu.memoryUsedBytes / gpu.memoryTotalBytes * 100
    : undefined;
  const percentLabel = (value: number | undefined) =>
    value !== undefined && Number.isFinite(value) ? health.formatPercent(value) : "—";
  const gpuLabel = !gpu && snapshot
    ? snapshot.gpuStatus === "error" ? "Error" : "Unavailable"
    : percentLabel(gpuPercent);
  const vramLabel = gpu?.memoryUsedBytes !== undefined && gpu.memoryTotalBytes !== undefined
    ? `${health.formatTransferBytes(gpu.memoryUsedBytes)} / ${health.formatTransferBytes(gpu.memoryTotalBytes)}`
    : "—";

  return (
    <button
      aria-label="Open server health details"
      className="saber-health-strip"
      disabled={disabled}
      onClick={onOpenDetails}
      title={health.serverHealthError || (snapshot?.gpus?.length ? snapshot.gpus.map(item => item.name).join(" · ") : "Server health details")}
      type="button"
    >
      <span className="saber-health-strip__label"><Activity aria-hidden="true" size={16} /><span>{health.loading && !snapshot ? "Loading…" : "HEALTH"}</span></span>
      <HealthMetric resource="cpu" alert={health.alertStatus.cpuHigh} label="CPU" percent={metrics?.cpuUsagePercent} value={percentLabel(metrics?.cpuUsagePercent)} />
      <HealthMetric resource="memory" alert={health.alertStatus.memoryHigh} label="Memory" percent={metrics?.memoryUsagePercent} value={percentLabel(metrics?.memoryUsagePercent)} />
      <HealthMetric resource="gpu" label={snapshot?.gpus && snapshot.gpus.length > 1 ? `GPU ${gpu?.index ?? 0}` : "GPU"} percent={gpuPercent} value={gpuLabel} />
      <HealthMetric resource="vram" label="VRAM" percent={vramPercent} value={vramLabel} />
    </button>
  );
}
