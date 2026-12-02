import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { SaberMusicPlayer } from "./saber-music-player";
import { SaberAppearanceSettings } from "./saber-appearance-settings";

import {
  readSaberIdleMotionEnabled,
  writeSaberIdleMotionEnabled
} from "../workbench-ui-preferences";

const saberArtwork = new URL("../assets/saber/saber-idle-poster.png", import.meta.url).href;
const saberAnimation = new URL("../assets/saber/saber-idle-loop.webm", import.meta.url).href;

export function SaberCompanion({ status }: { status?: ReactNode }) {
  const [motionEnabled, setMotionEnabled] = useState(readSaberIdleMotionEnabled);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [isVisible, setIsVisible] = useState(() => !document.hidden);
  const [artworkReady, setArtworkReady] = useState(false);
  const [artworkFailed, setArtworkFailed] = useState(false);
  const [animationReady, setAnimationReady] = useState(false);
  const [animationFailed, setAnimationFailed] = useState(false);
  // Defer loading/decoding the video until motion is actually requested. Keep
  // it attached after first use so pausing and resuming retain the same frame.
  const [animationRequested, setAnimationRequested] = useState(
    () => motionEnabled && !reducedMotion && isVisible
  );
  const videoRef = useRef<HTMLVideoElement>(null);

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
    if (motionEnabled && !reducedMotion && isVisible) setAnimationRequested(true);
  }, [motionEnabled, reducedMotion, isVisible]);

  // Fixed motion is baked offline. Native playback owns bounded decode buffers;
  // there is no animation timer, mesh update or WebGL context in the workbench.
  const isPaused = !motionEnabled || reducedMotion || !isVisible || animationFailed;
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !animationReady) return;
    if (isPaused) { video.pause(); return; }
    let cancelled = false;
    void video.play().catch((error: unknown) => {
      if (!cancelled && !(error instanceof DOMException && error.name === "AbortError")) {
        setAnimationFailed(true);
      }
    });
    return () => { cancelled = true; video.pause(); };
  }, [isPaused, animationReady]);

  // Release the media source on skin change/unmount, including StrictMode cleanup.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !animationRequested) return;
    video.src = saberAnimation;
    video.load();
    return () => { video.pause(); video.removeAttribute("src"); video.load(); };
  }, [animationRequested]);

  const motionUnavailable = artworkFailed || animationFailed;
  const motionState = motionUnavailable ? "unavailable"
    : reducedMotion ? "reduced"
    : !motionEnabled ? "paused"
    : !isVisible ? "hidden"
    : !artworkReady || !animationReady ? "loading"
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
        {!artworkFailed ? (
          <img
            alt=""
            className="saber-companion__image"
            draggable={false}
            onError={() => setArtworkFailed(true)}
            onLoad={() => setArtworkReady(true)}
            src={saberArtwork}
            style={{ visibility: animationReady && !animationFailed && !reducedMotion ? "hidden" : "visible" }}
          />
        ) : null}
        <video
          aria-hidden="true"
          className="saber-companion__video"
          disablePictureInPicture
          disableRemotePlayback
          hidden={!animationReady || animationFailed || reducedMotion}
          loop
          muted
          onError={() => setAnimationFailed(true)}
          onLoadedData={() => { setAnimationReady(true); setAnimationFailed(false); }}
          playsInline
          preload={animationRequested ? "auto" : "none"}
          ref={videoRef}
          tabIndex={-1}
        />
      </div>
      <footer className="saber-companion__controls" aria-label="Workbench status">
        <div className="saber-companion__status">{status}</div>
        <span className="saber-companion__name" aria-hidden="true">SABER</span>
        <SaberAppearanceSettings>
          <SaberMusicPlayer />
          <button
            aria-label={motionLabel}
            aria-pressed={motionEnabled && !reducedMotion && !motionUnavailable && animationReady}
            className="saber-companion__motion"
            disabled={reducedMotion || motionUnavailable || (motionEnabled && !animationReady)}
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
