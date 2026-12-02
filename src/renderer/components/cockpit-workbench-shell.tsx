import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { useTransferProgressLabels } from "../transfer-progress-source";
import {
  Activity,
  ArrowUpDown,
  Check,
  CloudUpload,
  FolderOpen,
  History,
  Play,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TerminalSquare
} from "lucide-react";

import {
  CommandHistoryInspectorSection,
  SessionsInspectorSection,
  SftpExplorerSection,
  ServerHealthInspectorSection
} from "./workbench-panels";
import { ServerHealthInspectorContent } from "./server-health-inspector-content";
import { SaberCompanion } from "./saber-companion";
import { SaberHealthStrip } from "./saber-health-strip";
import { SaberWorkbenchFrame } from "./saber-workbench-frame";
import { SaberAppearanceSurface, SaberWallpaperBackdrop, SaberWallpaperProvider } from "./saber-wallpaper";
import {
  TerminalWorkspaceHost,
  type TerminalWorkspaceHostProps
} from "./terminal-workspace-host";
import { AppInlineHintPanel, TransferDock, type TransferDockProps } from "./workbench-shell";

export type CockpitDockId =
  | "terminal"
  | "files"
  | "monitor"
  | "history"
  | "transfers"
  | "retry"
  | "operations"
  | "settings";

export interface CockpitChromeProps {
  activeDock: CockpitDockId;
  onDockSelect: (id: CockpitDockId) => void;
  autoReconnectEnabled: boolean;
  hasReconnectTarget: boolean;
  reconnectDelaySeconds: number;
  reconnectBusy: boolean;
  onReconnect: () => void;
  onOpenOperations: () => void;
  safetyEnabled: boolean;
  onOpenSafety: () => void;
}

export interface CockpitWorkbenchShellProps {
  saberTheme?: boolean;
  chrome: CockpitChromeProps;
  appInlineHintPanelProps: ComponentProps<typeof AppInlineHintPanel>;
  commandHistoryInspectorSectionProps: ComponentProps<typeof CommandHistoryInspectorSection>;
  serverHealthInspectorContentProps: ComponentProps<typeof ServerHealthInspectorContent>;
  serverHealthInspectorSectionProps: Omit<
    ComponentProps<typeof ServerHealthInspectorSection>,
    "children"
  >;
  sessionsInspectorSectionProps: ComponentProps<typeof SessionsInspectorSection>;
  sftpExplorerSectionProps: ComponentProps<typeof SftpExplorerSection>;
  terminalWorkspaceProps: TerminalWorkspaceHostProps;
  transferDockProps: ComponentProps<typeof TransferDock>;
}

const DOCK_ITEMS: Array<{
  id: CockpitDockId;
  label: string;
  Icon: typeof TerminalSquare;
}> = [
  { id: "terminal", label: "TERMINAL", Icon: TerminalSquare },
  { id: "files", label: "FILES", Icon: FolderOpen },
  { id: "monitor", label: "MONITOR", Icon: Activity },
  { id: "history", label: "HISTORY", Icon: History },
  { id: "transfers", label: "TRANSFERS", Icon: ArrowUpDown },
  { id: "retry", label: "RETRY", Icon: RefreshCw },
  { id: "operations", label: "OPERATIONS", Icon: Play },
  { id: "settings", label: "SETTINGS", Icon: Settings }
];

function parseProgressPercent(label: string): number | null {
  const match = label.match(/(\d+(?:\.\d+)?)\s*%/);
  if (!match) {
    return null;
  }
  return Math.max(0, Math.min(100, Number(match[1])));
}

function CockpitTransferStrip({
  compact = false,
  expanded,
  onToggle,
  transferDockProps
}: {
  compact?: boolean;
  expanded: boolean;
  onToggle: () => void;
  transferDockProps: TransferDockProps;
}) {
  const {
    uploadPanel,
    downloadPanel,
    canRetryAllFailed,
    failedRetryCandidateTotal,
    onRetryAllFailed,
    labels,
    bindingLabel,
    notice
  } = transferDockProps;

  const uploadRunning = uploadPanel.runningCount;
  const uploadQueued = uploadPanel.queuedCount;
  const downloadRunning = downloadPanel.runningCount;
  const downloadQueued = downloadPanel.queuedCount;
  const uploadActive = uploadPanel.activeCount;
  const downloadActive = downloadPanel.activeCount;
  const primary =
    uploadPanel.transfers.find((transfer) => transfer.status === "running") ??
    uploadPanel.transfers.find((transfer) => transfer.status === "queued") ??
    downloadPanel.transfers.find((transfer) => transfer.status === "running") ??
    downloadPanel.transfers.find((transfer) => transfer.status === "queued") ??
    null;
  const lastCompleted =
    uploadPanel.transfers.find((transfer) => transfer.status === "completed") ??
    downloadPanel.transfers.find((transfer) => transfer.status === "completed") ??
    null;
  const liveLabels = useTransferProgressLabels(primary);
  const progressPercent = primary ? parseProgressPercent(liveLabels.progressLabel ?? primary.progressLabel) : null;
  const isComplete = primary?.status === "completed";
  const directionLabel =
    primary == null
      ? lastCompleted
        ? `Last completed: ${lastCompleted.name}`
        : bindingLabel || "No active transfer"
      : primary.direction === "upload"
        ? `Uploading · ${bindingLabel || "active tab"}`
        : `Downloading · ${bindingLabel || "active tab"}`;

  return (
    <section
      className={`cockpit-transfer-strip${expanded ? " is-expanded" : ""}${compact ? " is-compact" : ""}`}
      data-testid="cockpit-transfer-strip"
    >
      <button
        aria-expanded={expanded}
        aria-label="Toggle transfer details"
        className="cockpit-transfer-strip__main"
        onClick={onToggle}
        type="button"
      >
        <CloudUpload aria-hidden="true" size={22} strokeWidth={1.8} />
        <span className="cockpit-transfer-strip__file">
          <strong title={primary?.name ?? "Transfers idle"}>{primary?.name ?? "Transfers idle"}</strong>
          <small title={notice?.message ?? directionLabel}>{notice?.message ?? directionLabel}</small>
        </span>
        {!compact || primary ? <span
          className="cockpit-transfer-strip__progress"
          style={
            {
              ["--cockpit-transfer-progress"]: `${progressPercent ?? (primary ? 8 : 0)}%`
            } as CSSProperties
          }
        >
          <i />
          <small>{liveLabels.progressLabel ?? "0 active tasks"}</small>
        </span> : null}
        {isComplete ? <Check aria-hidden="true" size={18} strokeWidth={2.2} /> : compact ? null : <span />}
      </button>
      <div className="cockpit-transfer-strip__count">
        <small title="Uploads">{compact ? "UP" : "UPLOADS"}</small>
        {compact ? <span className="cockpit-transfer-strip__compact-counts">
          <span title="Running uploads">R <b>{uploadRunning}</b></span>
          <span title="Queued uploads">Q <b>{uploadQueued}</b></span>
        </span> : <><strong>{uploadActive}</strong><span>
          Running {uploadRunning}
          <br />
          Queued {uploadQueued}
        </span></>}
      </div>
      <div className="cockpit-transfer-strip__count">
        <small title="Downloads">{compact ? "DOWN" : "DOWNLOADS"}</small>
        {compact ? <span className="cockpit-transfer-strip__compact-counts">
          <span title="Running downloads">R <b>{downloadRunning}</b></span>
          <span title="Queued downloads">Q <b>{downloadQueued}</b></span>
        </span> : <><strong>{downloadActive}</strong><span>
          Running {downloadRunning}
          <br />
          Queued {downloadQueued}
        </span></>}
      </div>
      {!compact || failedRetryCandidateTotal > 0 ? <button
        className="cockpit-transfer-strip__retry"
        disabled={!canRetryAllFailed}
        onClick={onRetryAllFailed}
        type="button"
      >
        <RefreshCw aria-hidden="true" size={13} strokeWidth={1.8} />
        {labels.retryAllFailed} ({failedRetryCandidateTotal})
      </button> : null}
    </section>
  );
}

function CockpitModule({
  title,
  focus,
  testId,
  children,
  trailing
}: {
  title: string;
  focus: boolean;
  testId: string;
  children: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <section
      className={focus ? "cockpit-module is-focus" : "cockpit-module"}
      data-testid={testId}
    >
      <header className="cockpit-module__header">
        <h2 className="cockpit-module__title">{title}</h2>
        {trailing ? <div className="cockpit-module__trailing">{trailing}</div> : null}
      </header>
      <div className="cockpit-module__body">{children}</div>
    </section>
  );
}

function CockpitTopHud({
  autoReconnectEnabled,
  hasReconnectTarget,
  reconnectDelaySeconds,
  reconnectBusy,
  onReconnect,
  safetyEnabled,
  onOpenSafety
}: Pick<
  CockpitChromeProps,
  | "autoReconnectEnabled"
  | "hasReconnectTarget"
  | "reconnectDelaySeconds"
  | "reconnectBusy"
  | "onReconnect"
  | "safetyEnabled"
  | "onOpenSafety"
>) {
  return (
    <header className="cockpit-top-hud" aria-label="Ops console status">
      <div className="cockpit-top-hud__panel">
        <button
          className="cockpit-top-hud__reconnect"
          disabled={reconnectBusy || !hasReconnectTarget}
          onClick={onReconnect}
          type="button"
        >
          <ShieldCheck aria-hidden="true" size={18} strokeWidth={1.8} />
          <span className="cockpit-top-hud__copy">
            <strong>{reconnectBusy ? "RECONNECTING" : hasReconnectTarget ? "RECONNECT" : "NO SESSION"}</strong>
            <small>
              {hasReconnectTarget
                ? `Auto reconnect: ${autoReconnectEnabled ? "ON" : "OFF"}`
                : "Open a session to connect"}
            </small>
          </span>
          {hasReconnectTarget ? <i className="cockpit-top-hud__divider" /> : null}
          {hasReconnectTarget ? (
            <small className="cockpit-top-hud__delay">Delay: {reconnectDelaySeconds}s</small>
          ) : null}
          <RefreshCw
            aria-hidden="true"
            className={
              reconnectBusy ? "cockpit-top-hud__spin is-spinning" : "cockpit-top-hud__spin"
            }
            size={15}
            strokeWidth={1.8}
          />
        </button>
        <button className="cockpit-top-hud__danger" onClick={onOpenSafety} type="button">
          <ShieldAlert aria-hidden="true" size={18} strokeWidth={1.8} />
          <span className="cockpit-top-hud__copy">
            <strong>Dangerous commands</strong>
            <small>Confirm before run: {safetyEnabled ? "ON" : "OFF"}</small>
          </span>
        </button>
      </div>
    </header>
  );
}

function CockpitBottomDock({
  active,
  onSelect
}: {
  active: CockpitDockId;
  onSelect: (id: CockpitDockId) => void;
}) {
  const handleSelect = (id: CockpitDockId) => {
    if (id === "transfers" && active === "transfers") {
      onSelect("terminal");
      return;
    }

    onSelect(id);
  };

  return (
    <nav className="cockpit-bottom-dock" aria-label="Main product navigation">
      <span aria-hidden="true" className="cockpit-bottom-dock__terminal-mask" />
      <div className="cockpit-bottom-dock__hitgrid">
        {DOCK_ITEMS.map(({ id, label, Icon }) => (
          <button
            aria-current={active === id ? "page" : undefined}
            aria-label={
              id === "transfers" && active === "transfers"
                ? "Hide transfer details"
                : `Open ${label.toLowerCase()}`
            }
            className={
              active === id ? "cockpit-bottom-dock__item is-active" : "cockpit-bottom-dock__item"
            }
            data-dock-id={id}
            title={label}
            key={id}
            onClick={() => handleSelect(id)}
            type="button"
          >
            <Icon aria-hidden="true" size={28} strokeWidth={1.7} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

export function CockpitWorkbenchShell({
  saberTheme = false,
  chrome,
  appInlineHintPanelProps,
  commandHistoryInspectorSectionProps,
  serverHealthInspectorContentProps,
  serverHealthInspectorSectionProps,
  sessionsInspectorSectionProps,
  sftpExplorerSectionProps,
  terminalWorkspaceProps,
  transferDockProps
}: CockpitWorkbenchShellProps) {
  const { activeDock } = chrome;

  return (
    <SaberWallpaperProvider enabled={saberTheme} language={terminalWorkspaceProps.language}>
    <SaberAppearanceSurface activePanel={activeDock}>
      <SaberWallpaperBackdrop />
      <div className="cockpit-scene">
        {saberTheme ? <SaberWorkbenchFrame /> : null}
        {saberTheme ? (
          <div className="saber-theme-banner" aria-hidden="true">
            <span className="saber-theme-banner__label">TermDock · SABER · Royal Watch</span>
          </div>
        ) : null}
        <CockpitTopHud
          autoReconnectEnabled={chrome.autoReconnectEnabled}
          hasReconnectTarget={chrome.hasReconnectTarget}
          onOpenSafety={chrome.onOpenSafety}
          onReconnect={chrome.onReconnect}
          reconnectBusy={chrome.reconnectBusy}
          reconnectDelaySeconds={chrome.reconnectDelaySeconds}
          safetyEnabled={chrome.safetyEnabled}
        />
        <div className="cockpit-stage">
          <aside className="cockpit-rail cockpit-rail--left">
            <CockpitModule focus={activeDock === "files"} testId="cockpit-files" title="SFTP FILES">
              <SftpExplorerSection {...sftpExplorerSectionProps} compactChrome={saberTheme} />
            </CockpitModule>
          </aside>
          <div className="cockpit-center">
            <section
              className={
                activeDock === "terminal" ? "cockpit-terminal is-focus" : "cockpit-terminal"
              }
              data-testid="cockpit-terminal"
            >
              <TerminalWorkspaceHost {...terminalWorkspaceProps} saberTheme={saberTheme} />
            </section>
            {saberTheme ? (
              <SaberHealthStrip
                disabled={serverHealthInspectorSectionProps.toggleDisabled}
                health={serverHealthInspectorContentProps}
                onOpenDetails={serverHealthInspectorSectionProps.onToggleDetail}
              />
            ) : null}
            <section
              className={
                activeDock === "transfers" ? "cockpit-transfer is-focus" : "cockpit-transfer"
              }
              data-testid="cockpit-transfers"
            >
              <CockpitTransferStrip
              compact={saberTheme}
                expanded={activeDock === "transfers"}
                onToggle={() =>
                  chrome.onDockSelect(activeDock === "transfers" ? "terminal" : "transfers")
                }
                transferDockProps={transferDockProps}
              />
              {activeDock === "transfers" ? <TransferDock {...transferDockProps} forceExpanded /> : null}
            </section>
            <CockpitBottomDock active={activeDock} onSelect={chrome.onDockSelect} />
          </div>
          <aside className="cockpit-rail cockpit-rail--right">
            <CockpitModule focus={false} testId="cockpit-sessions" title="SESSIONS">
              <SessionsInspectorSection {...sessionsInspectorSectionProps} compactChrome={saberTheme} />
            </CockpitModule>
            <CockpitModule
              focus={activeDock === "monitor"}
              testId="cockpit-health"
              title="SERVER HEALTH"
              trailing={
                <>
                  {!serverHealthInspectorSectionProps.toggleDisabled ? (
                    <button
                      className="cockpit-module__health-action"
                      onClick={serverHealthInspectorSectionProps.onToggleDetail}
                      title="Show server health details"
                      type="button"
                    >
                      Info
                    </button>
                  ) : null}
                  {serverHealthInspectorSectionProps.isMonitorPinned ? (
                    <button
                      className="cockpit-module__health-action"
                      disabled={
                        serverHealthInspectorSectionProps.checkMonitorDisabled ||
                        serverHealthInspectorSectionProps.monitorCheckBusy
                      }
                      onClick={serverHealthInspectorSectionProps.onCheckMonitor}
                      title="Run a Fleet Health check now"
                      type="button"
                    >
                      {serverHealthInspectorSectionProps.monitorCheckBusy ? "Checking" : "Check"}
                    </button>
                  ) : null}
                  <button
                    className={
                      serverHealthInspectorSectionProps.isMonitorPinned
                        ? "cockpit-module__health-action is-pinned"
                        : "cockpit-module__health-action"
                    }
                    disabled={
                      serverHealthInspectorSectionProps.pinMonitorDisabled ||
                      serverHealthInspectorSectionProps.monitorPinBusy
                    }
                    onClick={
                      serverHealthInspectorSectionProps.isMonitorPinned
                        ? serverHealthInspectorSectionProps.onOpenFleet
                        : serverHealthInspectorSectionProps.onPinMonitor
                    }
                    title={
                      serverHealthInspectorSectionProps.isMonitorPinned
                        ? "Open Fleet Health for this fixed monitor"
                        : "Pin this session for Fleet Health monitoring"
                    }
                    type="button"
                  >
                    {serverHealthInspectorSectionProps.monitorPinBusy
                      ? "Pinning..."
                      : serverHealthInspectorSectionProps.isMonitorPinned
                        ? "Fleet"
                        : "Pin"}
                  </button>
                </>
              }
            >
              {!saberTheme || activeDock === "monitor" ? <ServerHealthInspectorSection {...serverHealthInspectorSectionProps}>
                <ServerHealthInspectorContent {...serverHealthInspectorContentProps} />
              </ServerHealthInspectorSection> : null}
            </CockpitModule>
            <CockpitModule
              focus={
                activeDock === "history" ||
                activeDock === "operations" ||
                activeDock === "retry"
              }
              testId="cockpit-history"
              title="HISTORY / OPERATIONS"
              trailing={
                activeDock === "operations" ? <span className="cockpit-chip">OPS</span> : null
              }
            >
              <CommandHistoryInspectorSection {...commandHistoryInspectorSectionProps} />
            </CockpitModule>
          </aside>
        </div>
        <AppInlineHintPanel {...appInlineHintPanelProps} hideWhenEmpty />
        {saberTheme ? (
          <SaberCompanion status={
            <SaberWorkbenchStatus
              activeTabTitle={commandHistoryInspectorSectionProps.activeTabTitle}
              connected={commandHistoryInspectorSectionProps.activeTabConnected}
              language={terminalWorkspaceProps.language}
              tabCount={terminalWorkspaceProps.tabs.length}
              transferDockProps={transferDockProps}
            />
          } />
        ) : null}
      </div>
    </SaberAppearanceSurface>
    </SaberWallpaperProvider>
  );
}

function SaberWorkbenchStatus({ activeTabTitle, connected, language, tabCount, transferDockProps }: {
  activeTabTitle: string | null;
  connected: boolean;
  language: TerminalWorkspaceHostProps["language"];
  tabCount: number;
  transferDockProps: TransferDockProps;
}) {
  const zh = language === "zh-CN";
  const { uploadPanel, downloadPanel, failedRetryCandidateTotal } = transferDockProps;
  const running = uploadPanel.runningCount + downloadPanel.runningCount;
  const queued = uploadPanel.queuedCount + downloadPanel.queuedCount;
  const connectionLabel = !activeTabTitle
    ? zh ? "无会话" : "No session"
    : connected
      ? zh ? "已连接" : "Connected"
      : zh ? "未连接" : "Disconnected";
  return (
    <>
      <span className="saber-status__session" title={activeTabTitle ?? undefined}>
        <span className={`saber-status__connection${connected ? " is-connected" : ""}`}>
          {connectionLabel}
        </span>
        {activeTabTitle ? <strong>{activeTabTitle}</strong> : null}
      </span>
      <span>{zh ? "标签" : "Tabs"} <b>{tabCount}</b></span>
      <span>{zh ? "传输中" : "Transferring"} <b>{running}</b></span>
      <span>{zh ? "排队" : "Queued"} <b>{queued}</b></span>
      {failedRetryCandidateTotal > 0 ? <span className="saber-status__failed">{zh ? "失败" : "Failed"} <b>{failedRetryCandidateTotal}</b></span> : null}
    </>
  );
}
