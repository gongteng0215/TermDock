import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { SaberMusicPlayer } from "./saber-music-player";
import { SaberAppearanceSettings } from "./saber-appearance-settings";

import {
  createSaberClothRenderer,
  saberClothCanvasHeight,
  saberClothCanvasWidth,
  type SaberClothRenderer
} from "./saber-cloth-renderer";
import {
  readSaberIdleMotionEnabled,
  writeSaberIdleMotionEnabled
} from "../workbench-ui-preferences";

const saberArtwork = new URL("../assets/saber/saber-idle.png", import.meta.url).href;
const closedEyesArtwork = new URL("../assets/saber/saber-eyes-closed.png", import.meta.url).href;

export function SaberCompanion({ status }: { status?: ReactNode }) {
  const [motionEnabled, setMotionEnabled] = useState(readSaberIdleMotionEnabled);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [isVisible, setIsVisible] = useState(() => !document.hidden);
  const [artworkReady, setArtworkReady] = useState(false);
  const [artworkFailed, setArtworkFailed] = useState(false);
  const [rendererReady, setRendererReady] = useState(false);
  const [animationFailed, setAnimationFailed] = useState(false);
  const [closedEyesImage, setClosedEyesImage] = useState<HTMLImageElement | null>(null);
  const [closedEyesSettled, setClosedEyesSettled] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<SaberClothRenderer | null>(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    const image = new Image();
    let cancelled = false;
    image.onload = () => {
      if (cancelled) return;
      setClosedEyesImage(image);
      setClosedEyesSettled(true);
    };
    image.onerror = () => {
      if (cancelled) return;
      // Missing cosmetic eye art must not stop cloth or sword animation.
      setClosedEyesImage(null);
      setClosedEyesSettled(true);
    };
    image.src = closedEyesArtwork;
    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotionChange = () => setReducedMotion(media.matches);
    const onVisibilityChange = () => setIsVisible(!document.hidden);
    media.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      media.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!artworkReady || artworkFailed || !closedEyesSettled || !canvas || !image) return;
    const stopRenderer = () => {
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
    const setupRenderer = () => {
      stopRenderer();
      try {
        const renderer = createSaberClothRenderer(canvas, image, closedEyesImage);
        rendererRef.current = renderer;
        renderer.draw(elapsedRef.current / 6000);
        setAnimationFailed(false);
        setRendererReady(true);
      } catch {
        stopRenderer();
        setAnimationFailed(true);
        setRendererReady(false);
      }
    };
    const onContextLost = (event: Event) => {
      event.preventDefault();
      stopRenderer();
      setAnimationFailed(true);
      setRendererReady(false);
    };
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", setupRenderer);
    setupRenderer();
    return () => {
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", setupRenderer);
      stopRenderer();
    };
  }, [artworkReady, artworkFailed, closedEyesSettled, closedEyesImage]);

  // Keep animating while visible, including when another window has focus.
  const isPaused = !motionEnabled || reducedMotion || !isVisible || !rendererReady;
  useEffect(() => {
    if (isPaused) return;
    let frame = 0;
    let lastTime: number | null = null;
    let sinceDraw = 0;
    const tick = (now: number) => {
      const renderer = rendererRef.current;
      if (!renderer) return;
      if (lastTime !== null) {
        const delta = Math.max(0, Math.min(now - lastTime, 100));
        elapsedRef.current += delta;
        sinceDraw += delta;
      }
      lastTime = now;
      // Match the approved GIF's 20 fps and avoid drawing at monitor refresh rate.
      if (sinceDraw >= 50) {
        sinceDraw %= 50;
        try {
          renderer.draw(elapsedRef.current / 6000);
        } catch {
          renderer.dispose();
          rendererRef.current = null;
          setAnimationFailed(true);
          setRendererReady(false);
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPaused]);

  const motionUnavailable = artworkFailed || animationFailed;
  const motionState = motionUnavailable ? "unavailable"
    : !artworkReady || !rendererReady ? "loading"
    : reducedMotion ? "reduced"
    : !motionEnabled ? "paused"
    : !isVisible ? "hidden"
    : "playing";
  const motionText = {
    unavailable: "Unavailable",
    loading: "Loading…",
    reduced: "Reduced motion",
    paused: "Paused",
    hidden: "Paused in background",
    playing: "Animating"
  }[motionState];
  const motionLabel = {
    unavailable: "Saber animation is unavailable; showing static artwork",
    loading: "Loading Saber animation",
    reduced: "Saber animation follows the system reduced motion setting",
    paused: "Play Saber animation",
    hidden: "Animation paused while the window is hidden",
    playing: "Pause Saber animation"
  }[motionState];

  return (
    <aside className="saber-companion" aria-label="Saber" data-motion-state={motionState}>
      <div className="saber-companion__art" aria-hidden="true">
        {!artworkFailed ? <div className="saber-companion__aura" /> : null}
        {!artworkFailed ? <div className="saber-companion__silhouette" /> : null}
        {!artworkFailed ? (
          <img
            alt=""
            className="saber-companion__image"
            draggable={false}
            onError={() => setArtworkFailed(true)}
            onLoad={() => setArtworkReady(true)}
            ref={imageRef}
            src={saberArtwork}
            style={{ visibility: rendererReady && !reducedMotion ? "hidden" : "visible" }}
          />
        ) : null}
        <canvas
          className="saber-companion__canvas"
          height={saberClothCanvasHeight}
          hidden={!rendererReady || reducedMotion}
          ref={canvasRef}
          width={saberClothCanvasWidth}
        />
      </div>
      <footer className="saber-companion__controls" aria-label="Workbench status">
        <div className="saber-companion__status">{status}</div>
        <span className="saber-companion__name" aria-hidden="true">SABER</span>
        <SaberAppearanceSettings>
          <SaberMusicPlayer />
          <button
            aria-label={motionLabel}
            aria-pressed={motionEnabled && !reducedMotion && !motionUnavailable && rendererReady}
            className="saber-companion__motion"
            disabled={reducedMotion || motionUnavailable || !rendererReady}
            onClick={() => {
              const next = !motionEnabled;
              setMotionEnabled(next);
              writeSaberIdleMotionEnabled(next);
            }}
            title={motionLabel}
            type="button"
          >
            {motionState === "playing" ? <Pause aria-hidden="true" size={13} /> : <Play aria-hidden="true" size={13} />}
            {motionText}
          </button>
        </SaberAppearanceSettings>
      </footer>
    </aside>
  );
}
