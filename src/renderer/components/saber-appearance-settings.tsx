import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { RefreshCw, SkipBack, SkipForward, SlidersHorizontal, X } from "lucide-react";

import { getSaberWallpaper, isSaberWallpaperInterval, SABER_WALLPAPERS } from "../saber-wallpapers";
import { useSaberWallpaper } from "./saber-wallpaper";

function AppearanceSlider({ id, label, value, min = 0, max = 100, step = 1, unit = "%", onChange }: {
  id: string; label: string; value: number; min?: number; max?: number;
  step?: number; unit?: string; onChange: (value: number) => void;
}) {
  return (
    <div className="saber-settings__slider">
      <div><label htmlFor={id}>{label}</label><output htmlFor={id}>{value}{unit}</output></div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.currentTarget.value))} />
    </div>
  );
}

export function SaberAppearanceSettings({ children }: { children?: ReactNode }) {
  const state = useSaberWallpaper();
  const [open, setOpen] = useState(false);
  const [intervalDraft, setIntervalDraft] = useState(() => String(state?.preferences.intervalMinutes ?? 30));
  // Keep the portal target and child components stable: closing settings must
  // not remount the audio player or stop music that the user already started.
  const [portalTarget, setPortalTarget] = useState<Element | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    // Resolve after the parent app commits its overlay host, then keep it fixed.
    setPortalTarget(document.querySelector(".app__overlays") ?? document.body);
  }, []);

  useEffect(() => {
    if (state) setIntervalDraft(String(state.preferences.intervalMinutes));
  }, [state?.preferences.intervalMinutes]);

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open || !state?.enabled) return;
    panelRef.current?.querySelector<HTMLSelectElement>("select")?.focus({ preventScroll: true });
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) {
        // Let the outside click continue to its original target (e.g. terminal).
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
      buttonRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, state?.enabled]);

  if (!state?.enabled) return null;
  const { preferences, loading, failed } = state;
  const scene = getSaberWallpaper(preferences.sceneId);
  const sceneName = scene.nameEn;
  const status = loading ? "Loading wallpaper…"
    : failed ? "Wallpaper unavailable; keeping the current scene"
    : preferences.automatic
      ? `${sceneName} · Every ${preferences.intervalMinutes} minutes`
      : `${sceneName} · Fixed wallpaper`;

  return (
    <div className="saber-appearance-controls">
      <button ref={buttonRef} className="saber-appearance-controls__toggle" type="button" onClick={() => setOpen((value) => !value)} aria-haspopup="dialog" aria-expanded={open} aria-controls={id} title={status}>
        <SlidersHorizontal size={14} aria-hidden="true" />
        <span>Appearance</span>
      </button>
      {portalTarget ? createPortal(
        <div ref={panelRef} id={id} className="saber-settings" role="dialog" aria-modal={false} aria-labelledby={`${id}-title`} hidden={!open} onKeyDown={(event) => event.stopPropagation()}>
          <header className="saber-settings__header">
            <div><strong id={`${id}-title`}>Saber appearance</strong><small>Live adjustments · Saved automatically</small></div>
            <button type="button" onClick={close} aria-label="Close appearance settings"><X size={16} aria-hidden="true" /></button>
          </header>
          <div className="saber-settings__body">
            <fieldset>
              <legend>Wallpaper and rotation</legend>
              <label className="saber-settings__field" htmlFor={`${id}-scene`}>
                <span>Selected scene</span>
                <select id={`${id}-scene`} value={preferences.sceneId} onChange={(event) => state.select(event.currentTarget.value)}>
                  {SABER_WALLPAPERS.map((entry) => <option key={entry.id} value={entry.id}>{entry.nameEn}</option>)}
                </select>
              </label>
              <div className="saber-settings__switch-row">
                <button type="button" onClick={() => state.step(-1)}><SkipBack size={13} aria-hidden="true" />Previous</button>
                <button type="button" onClick={() => state.step(1)}>Next<SkipForward size={13} aria-hidden="true" /></button>
                <span>{SABER_WALLPAPERS.length} scenes</span>
              </div>
              <label className="saber-settings__checkbox">
                <input type="checkbox" checked={preferences.automatic} onChange={(event) => state.update({ automatic: event.currentTarget.checked })} />
                <span>Rotate wallpapers automatically</span>
              </label>
              <p className="saber-settings__hint">Turn off to keep one scene. Manual selection remains available.</p>
              <div className="saber-settings__columns">
                <label className="saber-settings__field" htmlFor={`${id}-interval`}>
                  <span>Interval (minutes)</span>
                  <input id={`${id}-interval`} type="number" min="1" max="1440" step="1" disabled={!preferences.automatic} value={intervalDraft} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} onChange={(event) => {
                    setIntervalDraft(event.currentTarget.value);
                    const value = event.currentTarget.valueAsNumber;
                    if (isSaberWallpaperInterval(value)) state.update({ intervalMinutes: value });
                  }} onBlur={(event) => {
                    const value = event.currentTarget.valueAsNumber;
                    const next = Number.isFinite(value) ? Math.max(1, Math.min(1440, Math.round(value))) : preferences.intervalMinutes;
                    setIntervalDraft(String(next));
                    state.update({ intervalMinutes: next });
                  }} />
                </label>
                <label className="saber-settings__field" htmlFor={`${id}-order`}>
                  <span>Automatic order</span>
                  <select id={`${id}-order`} value={preferences.rotationOrder} disabled={!preferences.automatic} onChange={(event) => state.update({ rotationOrder: event.currentTarget.value === "random" ? "random" : "sequence" })}>
                    <option value="sequence">In order</option><option value="random">Random (no repeat)</option>
                  </select>
                </label>
              </div>
              <AppearanceSlider id={`${id}-transition`} label="Crossfade (0 for an instant change)" value={preferences.transitionSeconds} max={10} step={0.5} unit=" s" onChange={(transitionSeconds) => state.update({ transitionSeconds })} />
            </fieldset>
            <fieldset>
              <legend>Scenery</legend>
              <AppearanceSlider id={`${id}-brightness`} label="Wallpaper brightness" value={preferences.brightness} min={30} max={120} onChange={(brightness) => state.update({ brightness })} />
              <AppearanceSlider id={`${id}-background-blur`} label="Wallpaper blur" value={preferences.backgroundBlur} max={12} step={0.5} unit=" px" onChange={(backgroundBlur) => state.update({ backgroundBlur })} />
            </fieldset>
            <fieldset>
              <legend>Glass panels</legend>
              <AppearanceSlider id={`${id}-sidebar`} label="Files / Sessions transparency" value={100 - preferences.sidebarOpacity} onChange={(value) => state.update({ sidebarOpacity: 100 - value })} />
              <AppearanceSlider id={`${id}-terminal`} label="Terminal transparency" value={100 - preferences.terminalOpacity} onChange={(value) => state.update({ terminalOpacity: 100 - value })} />
              <AppearanceSlider id={`${id}-glass`} label="Glass blur" value={preferences.glassBlur} max={12} step={0.5} unit=" px" onChange={(glassBlur) => state.update({ glassBlur })} />
              <p className="saber-settings__hint">Higher transparency reveals more scenery. Glass blur softens the scenery behind panels.</p>
            </fieldset>
            {children ? <fieldset><legend>Companion and music</legend><div className="saber-settings__companion">{children}</div></fieldset> : null}
            <p className={`saber-settings__status${failed ? " is-error" : ""}`} role="status">{status}</p>
            {failed ? <button type="button" onClick={state.retry}><RefreshCw size={13} aria-hidden="true" />Retry wallpaper</button> : null}
          </div>
          <footer className="saber-settings__footer">
            <button type="button" onClick={state.reset}>Restore defaults</button>
            <button type="button" onClick={close}>Done</button>
          </footer>
        </div>, portalTarget
      ) : null}
    </div>
  );
}
