import { createContext, memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SaberWallpaperRasterizer, type WallpaperRaster } from "../saber-wallpaper-raster";

import {
  getSaberWallpaper, isSaberWallpaperId, normalizeSaberWallpaperPreferences,
  readSaberWallpaperPreferences, writeSaberWallpaperPreferences,
  SABER_WALLPAPERS, DEFAULT_SABER_WALLPAPER_PREFERENCES,
  type SaberWallpaper, type SaberWallpaperPreferences
} from "../saber-wallpapers";

type PreparedWallpaper = WallpaperRaster & { id: SaberWallpaper["id"]; key: string };
interface BackdropState { current: PreparedWallpaper | null; previous: PreparedWallpaper | null; transitionMs: number }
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
  const desiredBackdropRef = useRef(backdrop);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [visible, setVisible] = useState(() => !document.hidden);
  const currentRef = useRef<PreparedWallpaper | null>(null);
  const rasterizerRef = useRef<SaberWallpaperRasterizer | null>(null);
  const assetsRef = useRef(new Set<PreparedWallpaper>());
  const [viewport, setViewport] = useState(() => ({ width: Math.max(1, window.innerWidth), height: Math.max(1, window.innerHeight) }));
  const dueAtRef = useRef(0);
  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;

  useEffect(() => {
    if (!enabled) return;
    const rasterizer = new SaberWallpaperRasterizer();
    rasterizerRef.current = rasterizer;
    return () => {
      rasterizer.dispose();
      rasterizerRef.current = null;
      currentRef.current = null;
      for (const asset of assetsRef.current) asset.release();
      assetsRef.current.clear();
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    let timer: number | undefined;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const width = Math.max(1, window.innerWidth), height = Math.max(1, window.innerHeight);
        setViewport((previous) => previous.width === width && previous.height === height ? previous : { width, height });
      }, 150);
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => { window.clearTimeout(timer); window.removeEventListener("resize", onResize); };
  }, [enabled]);

  useEffect(() => {
    // A newer result may already be queued when an older passive effect runs.
    const desired = desiredBackdropRef.current;
    const retained = new Set([backdrop.current, backdrop.previous, desired.current, desired.previous]);
    for (const asset of assetsRef.current) if (!retained.has(asset)) {
      asset.release();
      assetsRef.current.delete(asset);
    }
  }, [backdrop]);

  useEffect(() => {
    if (!backdrop.previous) return;
    const timer = window.setTimeout(() => {
      const desired = desiredBackdropRef.current;
      if (desired.current !== backdrop.current) return;
      const next = { ...desired, previous: null, transitionMs: 0 };
      desiredBackdropRef.current = next;
      setBackdrop(next);
    }, backdrop.transitionMs);
    return () => window.clearTimeout(timer);
  }, [backdrop.current, backdrop.previous, backdrop.transitionMs]);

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
      const next = { current: null, previous: null, transitionMs: 0 };
      desiredBackdropRef.current = next;
      setBackdrop(next);
      setLoading(false);
      setFailed(false);
      return;
    }
    if (!visible) return;
    const key = [preferences.sceneId, viewport.width, viewport.height, preferences.brightness, preferences.backgroundBlur, preferences.glassBlur, retryKey].join(":");
    if (currentRef.current?.key === key) { setLoading(false); return; }
    const controller = new AbortController();
    const nextScene = getSaberWallpaper(preferences.sceneId);
    const image = new window.Image();
    const commit = (raster: WallpaperRaster, failed: boolean) => {
      if (controller.signal.aborted) { raster.release(); return; }
      const next: PreparedWallpaper = { ...raster, id: nextScene.id, key };
      const previous = currentRef.current;
      const transitionMs = preferencesRef.current.transitionSeconds * 1000;
      const animate = transitionMs > 0 && previous && previous.id !== nextScene.id && !document.hidden &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      assetsRef.current.add(next);
      currentRef.current = next;
      const desired = { current: next, previous: animate ? previous : null, transitionMs };
      desiredBackdropRef.current = desired;
      setBackdrop(desired);
      setLoading(false);
      setFailed(failed);
    };
    // Coalesce sliders before decoding/processing. Heavy work stays in a worker.
    const timer = window.setTimeout(() => {
      if (controller.signal.aborted) return;
      setLoading(true);
      setFailed(false);
      image.onload = async () => {
        try {
          await image.decode();
          if (controller.signal.aborted) return;
          const rasterizer = rasterizerRef.current;
          if (!rasterizer) throw new Error("Wallpaper worker unavailable");
          const raster = await rasterizer.prepare(image, {
            ...viewport, brightness: preferences.brightness,
            backgroundBlur: preferences.backgroundBlur, glassBlur: preferences.glassBlur
          }, controller.signal);
          commit(raster, false);
        } catch {
          if (!controller.signal.aborted) {
            // Keep existing scenery on processing failure. On first entry use
            // the original image, without re-enabling expensive CSS filters.
            if (!currentRef.current) commit({ src: nextScene.src, glassSrc: null, release: () => {} }, true);
            else { setLoading(false); setFailed(true); }
          }
        }
      };
      image.onerror = () => {
        if (!controller.signal.aborted) { setLoading(false); setFailed(true); }
      };
      image.src = nextScene.src;
    }, 120);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      image.removeAttribute("src");
    };
  }, [enabled, visible, viewport, preferences.sceneId, preferences.brightness, preferences.backgroundBlur, preferences.glassBlur, retryKey]);

  // Warm only the next scene, not all thirteen decoded images at startup.
  useEffect(() => {
    if (!enabled || !visible || !preferences.automatic || preferences.rotationOrder === "random" || !backdrop.current) return;
    const index = SABER_WALLPAPERS.findIndex((scene) => scene.id === backdrop.current?.id);
    const image = new window.Image();
    image.src = SABER_WALLPAPERS[(index + 1) % SABER_WALLPAPERS.length].src;
    return () => image.removeAttribute("src");
  }, [enabled, visible, preferences.automatic, preferences.rotationOrder, backdrop.current?.id]);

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
    "--saber-terminal-opacity": preferences.terminalOpacity / 100
  } as CSSProperties : undefined;
  return <div className="cockpit-shell" data-active-panel={activePanel} style={style}>{children}</div>;
}

function PreparedGlassLayer({ children }: { children: ReactNode }) {
  const layerRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const layer = layerRef.current;
    const root = layer?.closest(".cockpit-shell");
    if (!layer || !root) return;
    const panels = [...root.querySelectorAll<HTMLElement>(".cockpit-module, .cockpit-transfer, .cockpit-terminal")];
    let frame: number | null = null;
    const measure = () => {
      frame = null;
      const paths = panels.flatMap((panel) => {
        const rect = panel.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return [];
        const style = getComputedStyle(panel);
        if (style.visibility === "hidden") return [];
        const { x, y, width: w, height: h } = rect;
        const r = Math.min(parseFloat(style.borderTopLeftRadius) || 0, w / 2, h / 2);
        return [`M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`];
      });
      // One shared image, clipped to the panels. No per-panel filtered surface.
      layer.style.clipPath = paths.length ? `path("${paths.join(" ")}")` : "inset(100%)";
    };
    const schedule = () => { if (frame === null) frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    const scene = root.querySelector(".cockpit-scene");
    if (scene) observer.observe(scene);
    panels.forEach((panel) => observer.observe(panel));
    // Dock changes can reposition equal-sized panels without resizing them.
    // Observe only the shell attribute, never the terminal's busy DOM subtree.
    const attributes = new MutationObserver(schedule);
    attributes.observe(root, { attributes: true, attributeFilter: ["data-active-panel"] });
    window.addEventListener("resize", schedule);
    measure();
    return () => {
      observer.disconnect();
      attributes.disconnect();
      window.removeEventListener("resize", schedule);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);
  return <div ref={layerRef} className="saber-wallpaper__glass">{children}</div>;
}

export const SaberWallpaperBackdrop = memo(function SaberWallpaperBackdrop() {
  const state = useContext(WallpaperContext);
  if (!state?.enabled) return null;
  const { current, previous, transitionMs } = state.backdrop;
  return (
    <div className="saber-wallpaper" aria-hidden="true" style={{ "--saber-wallpaper-fade-duration": `${transitionMs}ms` } as CSSProperties}>
      {previous ? <img className="saber-wallpaper__image" alt="" draggable={false} src={previous.src} /> : null}
      {current ? <img key={current.key} className={`saber-wallpaper__image${previous ? " is-entering" : ""}`} alt="" draggable={false} src={current.src} /> : null}
      <PreparedGlassLayer>
        {previous?.glassSrc ? <img className="saber-wallpaper__image" alt="" draggable={false} src={previous.glassSrc} /> : null}
        {current?.glassSrc ? <img key={current.key} className={`saber-wallpaper__image${previous ? " is-entering" : ""}`} alt="" draggable={false} src={current.glassSrc} /> : null}
      </PreparedGlassLayer>
    </div>
  );
});
