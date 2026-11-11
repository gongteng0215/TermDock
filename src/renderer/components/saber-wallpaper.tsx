import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import {
  getSaberWallpaper, isSaberWallpaperId, normalizeSaberWallpaperPreferences,
  readSaberWallpaperPreferences, writeSaberWallpaperPreferences,
  SABER_WALLPAPERS, DEFAULT_SABER_WALLPAPER_PREFERENCES,
  type SaberWallpaper, type SaberWallpaperPreferences
} from "../saber-wallpapers";

interface BackdropState { current: SaberWallpaper | null; previous: SaberWallpaper | null; transitionMs: number }
interface WallpaperContextValue {
  enabled: boolean;
  zh: boolean;
  preferences: SaberWallpaperPreferences;
  backdrop: BackdropState;
  loading: boolean;
  failed: boolean;
  select: (id: string) => void;
  step: (direction: number) => void;
  update: (patch: Partial<SaberWallpaperPreferences>) => void;
  reset: () => void;
  retry: () => void;
}
const WallpaperContext = createContext<WallpaperContextValue | null>(null);
export const useSaberWallpaper = () => useContext(WallpaperContext);

export function SaberWallpaperProvider({ enabled, language, children }: {
  enabled: boolean; language: string; children: ReactNode;
}) {
  const [preferences, setPreferences] = useState(readSaberWallpaperPreferences);
  const [backdrop, setBackdrop] = useState<BackdropState>({ current: null, previous: null, transitionMs: 0 });
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [visible, setVisible] = useState(() => !document.hidden);
  const currentRef = useRef<SaberWallpaper | null>(null);
  const dueAtRef = useRef(0);
  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;

  useEffect(() => {
    const onVisibility = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const advanceAutomatic = useCallback(() => {
    setPreferences((previous) => {
      if (!previous.automatic) return previous;
      const index = SABER_WALLPAPERS.findIndex((scene) => scene.id === previous.sceneId);
      const offset = previous.rotationOrder === "random" ? 1 + Math.floor(Math.random() * (SABER_WALLPAPERS.length - 1)) : 1;
      return { ...previous, sceneId: SABER_WALLPAPERS[(index + offset) % SABER_WALLPAPERS.length].id };
    });
  }, []);

  useEffect(() => { if (enabled) writeSaberWallpaperPreferences(preferences); }, [enabled, preferences]);

  const step = useCallback((direction: number) => {
    setPreferences((previous) => {
      const index = SABER_WALLPAPERS.findIndex((scene) => scene.id === previous.sceneId);
      const next = (index + direction + SABER_WALLPAPERS.length) % SABER_WALLPAPERS.length;
      return { ...previous, sceneId: SABER_WALLPAPERS[next].id };
    });
  }, []);

  // A manual choice, interval change, resumption or skin entry starts a fresh
  // interval. Hidden windows stop scheduling; visibility resumes the same due time.
  useEffect(() => {
    dueAtRef.current = Date.now() + preferences.intervalMinutes * 60_000;
  }, [enabled, preferences.sceneId, preferences.automatic, preferences.intervalMinutes]);

  useEffect(() => {
    if (!enabled || !visible || !preferences.automatic) return;
    // After sleep/long background time advance once, never replay missed changes.
    const timer = window.setTimeout(advanceAutomatic, Math.max(0, dueAtRef.current - Date.now()));
    return () => window.clearTimeout(timer);
  }, [enabled, visible, preferences.automatic, preferences.intervalMinutes, preferences.sceneId, advanceAutomatic]);

  useEffect(() => {
    if (!enabled) {
      currentRef.current = null;
      setBackdrop({ current: null, previous: null, transitionMs: 0 });
      setLoading(false);
      setFailed(false);
      return;
    }
    let cancelled = false;
    let fadeTimer: number | undefined;
    const nextScene = getSaberWallpaper(preferences.sceneId);
    const image = new window.Image();
    setLoading(true);
    setFailed(false);
    image.onload = async () => {
      // Decode before replacing the visible layer; the old background remains
      // available if this asset cannot load or a later choice supersedes it.
      try { await image.decode(); } catch { /* onload already confirmed pixels. */ }
      if (cancelled) return;
      const previous = currentRef.current;
      const transitionMs = preferencesRef.current.transitionSeconds * 1000;
      const animate = transitionMs > 0 && previous && previous.id !== nextScene.id && !document.hidden &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      currentRef.current = nextScene;
      setBackdrop({ current: nextScene, previous: animate ? previous : null, transitionMs });
      setLoading(false);
      if (animate) fadeTimer = window.setTimeout(() => {
        if (!cancelled) setBackdrop({ current: nextScene, previous: null, transitionMs: 0 });
      }, transitionMs);
    };
    image.onerror = () => {
      if (!cancelled) { setLoading(false); setFailed(true); }
    };
    image.src = nextScene.src;
    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
      image.removeAttribute("src");
      if (fadeTimer !== undefined) window.clearTimeout(fadeTimer);
    };
  }, [enabled, preferences.sceneId, retryKey]);

  // Warm only the next scene, not all thirteen decoded images at startup.
  useEffect(() => {
    if (!enabled || !visible || !preferences.automatic || preferences.rotationOrder === "random" || !backdrop.current) return;
    const index = SABER_WALLPAPERS.findIndex((scene) => scene.id === backdrop.current?.id);
    const image = new window.Image();
    image.src = SABER_WALLPAPERS[(index + 1) % SABER_WALLPAPERS.length].src;
    return () => image.removeAttribute("src");
  }, [enabled, visible, preferences.automatic, preferences.rotationOrder, backdrop.current]);

  // Health/transfer updates in the parent must not notify every scenery
  // consumer when none of the actual appearance state has changed.
  const value = useMemo<WallpaperContextValue>(() => ({
    enabled, zh: language === "zh-CN", preferences, backdrop, loading, failed,
    step,
    select: (id) => {
      if (isSaberWallpaperId(id)) {
        setPreferences((previous) => ({ ...previous, sceneId: id }));
        if (id === preferences.sceneId && failed) setRetryKey((key) => key + 1);
      }
    },
    update: (patch) => setPreferences((previous) => normalizeSaberWallpaperPreferences({ ...previous, ...patch })),
    reset: () => setPreferences({ ...DEFAULT_SABER_WALLPAPER_PREFERENCES }),
    retry: () => setRetryKey((key) => key + 1)
  }), [enabled, language, preferences, backdrop, loading, failed, step]);
  return <WallpaperContext.Provider value={value}>{children}</WallpaperContext.Provider>;
}

export function SaberAppearanceSurface({ activePanel, children }: { activePanel: string; children: ReactNode }) {
  const state = useSaberWallpaper();
  const preferences = state?.preferences;
  const style = state?.enabled && preferences ? {
    "--saber-sidebar-opacity": preferences.sidebarOpacity / 100,
    "--saber-terminal-opacity": preferences.terminalOpacity / 100,
    "--saber-glass-blur": `${preferences.glassBlur}px`,
    "--saber-wallpaper-brightness": preferences.brightness / 100,
    "--saber-wallpaper-blur": `${preferences.backgroundBlur}px`
  } as CSSProperties : undefined;
  return <div className="cockpit-shell" data-active-panel={activePanel} style={style}>{children}</div>;
}

export const SaberWallpaperBackdrop = memo(function SaberWallpaperBackdrop() {
  const state = useContext(WallpaperContext);
  if (!state?.enabled) return null;
  const { current, previous, transitionMs } = state.backdrop;
  return (
    <div className="saber-wallpaper" aria-hidden="true" style={{ "--saber-wallpaper-fade-duration": `${transitionMs}ms` } as CSSProperties}>
      {previous ? <img className="saber-wallpaper__image" alt="" draggable={false} src={previous.src} /> : null}
      {current ? <img key={current.id} className={`saber-wallpaper__image${previous ? " is-entering" : ""}`} alt="" draggable={false} src={current.src} /> : null}
    </div>
  );
});
