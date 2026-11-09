import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Pause, Play, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { readSaberMusicVolume, writeSaberMusicVolume } from "../workbench-ui-preferences";
import {
  SABER_MUSIC_TRACKS, getSaberMusicTrack, isSaberMusicTrackId,
  readSaberMusicMode, readSaberMusicTrackId, writeSaberMusicMode, writeSaberMusicTrackId,
  type SaberMusicMode, type SaberMusicTrackId
} from "../saber-music";

type PlaybackState = "paused" | "loading" | "playing" | "error";

export function SaberMusicPlayer() {
  const text = {
    player: "Saber music player", track: "Track", selectTrack: "Music track",
    previous: "Previous track", next: "Next track", retryLabel: "Music failed to load. Click to retry",
    cancelLoading: "Cancel music loading", pauseLabel: "Pause music", playLabel: "Play music",
    retry: "Retry", loading: "Loading", pause: "Pause", play: "Play",
    unmute: "Unmute music", mute: "Mute music", volume: "Music volume",
    mode: "Playback", selectMode: "Music playback mode", list: "Repeat all",
    single: "Repeat one", shuffle: "Shuffle", error: "Music failed to load. Retry or select another track."
  };
  const [trackId, setTrackId] = useState(readSaberMusicTrackId);
  const [mode, setMode] = useState(readSaberMusicMode);
  const [volume, setVolume] = useState(readSaberMusicVolume);
  const [playback, setPlayback] = useState<PlaybackState>("paused");
  const audioRef = useRef<HTMLAudioElement>(null);
  const mountedRef = useRef(false);
  const requestRef = useRef(0);
  const playIntentRef = useRef(false);
  const switchingRef = useRef(false);
  const activeIdRef = useRef(trackId);
  const loadedIdRef = useRef<SaberMusicTrackId | null>(null);
  const modeRef = useRef(mode);
  const volumeRef = useRef(volume);
  const historyRef = useRef<SaberMusicTrackId[]>([]);
  const lastAudibleVolume = useRef(volume > 0 ? volume : .25);
  const track = getSaberMusicTrack(trackId);

  const startPlayback = useCallback(async (audio: HTMLAudioElement) => {
    const request = ++requestRef.current;
    setPlayback("loading");
    audio.volume = volumeRef.current;
    try {
      await audio.play();
      if (mountedRef.current && request === requestRef.current && audioRef.current === audio && playIntentRef.current) {
        switchingRef.current = false;
        setPlayback(audio.paused ? "loading" : "playing");
      }
    } catch {
      if (mountedRef.current && request === requestRef.current && audioRef.current === audio) {
        playIntentRef.current = false;
        switchingRef.current = false;
        setPlayback("error");
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      playIntentRef.current = false;
      requestRef.current += 1;
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    loadedIdRef.current = trackId;
    audio.volume = volumeRef.current;
    if (playIntentRef.current) void startPlayback(audio);
    else {
      switchingRef.current = false;
      setPlayback("paused");
    }
    return () => {
      requestRef.current += 1;
      // A keyed audio element isolates events and pending requests between tracks.
      audio.pause();
    };
  }, [trackId, startPlayback]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const changeVolume = (value: number) => {
    const next = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : .25;
    if (next > 0) lastAudibleVolume.current = next;
    volumeRef.current = next;
    setVolume(next);
    writeSaberMusicVolume(next);
  };

  const changeTrack = (id: SaberMusicTrackId, rememberPrevious = true) => {
    if (id === activeIdRef.current) return;
    if (rememberPrevious) historyRef.current = [...historyRef.current.slice(-79), activeIdRef.current];
    switchingRef.current = true;
    requestRef.current += 1;
    audioRef.current?.pause();
    activeIdRef.current = id;
    setTrackId(id);
    writeSaberMusicTrackId(id);
    setPlayback(playIntentRef.current ? "loading" : "paused");
  };

  const nextTrack = () => {
    const index = SABER_MUSIC_TRACKS.findIndex((item) => item.id === activeIdRef.current);
    const offset = modeRef.current === "shuffle" ? 1 + Math.floor(Math.random() * (SABER_MUSIC_TRACKS.length - 1)) : 1;
    changeTrack(SABER_MUSIC_TRACKS[(index + offset) % SABER_MUSIC_TRACKS.length].id);
  };

  const previousTrack = () => {
    const previous = historyRef.current.pop();
    const index = SABER_MUSIC_TRACKS.findIndex((item) => item.id === activeIdRef.current);
    changeTrack(previous ?? SABER_MUSIC_TRACKS[(index + SABER_MUSIC_TRACKS.length - 1) % SABER_MUSIC_TRACKS.length].id, false);
  };

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playIntentRef.current) {
      playIntentRef.current = false;
      switchingRef.current = false;
      requestRef.current += 1;
      audio.pause();
      setPlayback("paused");
      return;
    }
    // Playback intent is never persisted: entering the skin always starts silent.
    playIntentRef.current = true;
    if (loadedIdRef.current !== activeIdRef.current) {
      setPlayback("loading");
      return;
    }
    if (audio.error) audio.load();
    void startPlayback(audio);
  };

  const playing = playback === "playing";
  const pending = playback === "loading";
  const label = playback === "error" ? text.retryLabel
    : pending ? text.cancelLoading : playing ? text.pauseLabel : text.playLabel;
  const percent = Math.round(volume * 100);

  return (
    <div className="saber-music-player" role="group" aria-label={text.player} data-playback={playback}>
      <audio
        key={trackId} hidden loop={mode === "single"} preload="none" ref={audioRef} src={track.src}
        onPlaying={(event) => {
          if (mountedRef.current && event.currentTarget === audioRef.current && playIntentRef.current && !event.currentTarget.paused) {
            switchingRef.current = false;
            setPlayback("playing");
          }
        }}
        onPause={(event) => {
          if (!mountedRef.current || event.currentTarget !== audioRef.current || switchingRef.current || event.currentTarget.ended) return;
          playIntentRef.current = false;
          requestRef.current += 1;
          setPlayback("paused");
        }}
        onWaiting={(event) => {
          if (mountedRef.current && event.currentTarget === audioRef.current && playIntentRef.current) setPlayback("loading");
        }}
        onEnded={(event) => {
          if (!mountedRef.current || event.currentTarget !== audioRef.current || !playIntentRef.current) return;
          if (modeRef.current === "single") void startPlayback(event.currentTarget);
          else nextTrack();
        }}
        onError={(event) => {
          if (!mountedRef.current || event.currentTarget !== audioRef.current || !event.currentTarget.error) return;
          requestRef.current += 1;
          playIntentRef.current = false;
          switchingRef.current = false;
          setPlayback("error");
        }}
      />
      <label className="saber-music-player__track">
        <span>{text.track} <span className="saber-music-player__count">{SABER_MUSIC_TRACKS.findIndex((item) => item.id === trackId) + 1} / {SABER_MUSIC_TRACKS.length}</span></span>
        <select aria-label={text.selectTrack} value={trackId} title={track.title} onChange={(event) => {
          const id = event.currentTarget.value;
          if (isSaberMusicTrackId(id)) changeTrack(id);
        }}>
          {SABER_MUSIC_TRACKS.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {item.title}</option>)}
        </select>
      </label>
      <div className="saber-music-player__transport">
        <button className="saber-music-player__skip" aria-label={text.previous} title={text.previous} type="button" onClick={previousTrack}><SkipBack size={14} aria-hidden="true" /></button>
        <button className="saber-music-player__play" aria-label={`${label}: ${track.title}`} aria-pressed={playing || pending} onClick={togglePlayback} title={`${track.title} · ${label}`} type="button">
          {playing || pending ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
          <span>{playback === "error" ? text.retry : pending ? text.loading : playing ? text.pause : text.play}</span>
        </button>
        <button className="saber-music-player__skip" aria-label={text.next} title={text.next} type="button" onClick={nextTrack}><SkipForward size={14} aria-hidden="true" /></button>
        <button className="saber-music-player__mute" aria-label={volume === 0 ? text.unmute : text.mute} aria-pressed={volume === 0} onClick={() => changeVolume(volume === 0 ? lastAudibleVolume.current : 0)} title={volume === 0 ? text.unmute : text.mute} type="button">
          {volume === 0 ? <VolumeX size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
        </button>
        <input className="saber-music-player__volume" aria-label={text.volume} aria-valuetext={`${percent}%`} type="range" min="0" max="100" step="1" value={percent} style={{ "--saber-music-volume": `${percent}%` } as CSSProperties} onChange={(event) => changeVolume(Number(event.currentTarget.value) / 100)} title={`${text.volume} ${percent}%`} />
        <span className="saber-music-player__level" aria-hidden="true">{percent}%</span>
      </div>
      <label className="saber-music-player__mode">
        <span>{text.mode}</span>
        <select aria-label={text.selectMode} value={mode} onChange={(event) => {
          const value = event.currentTarget.value;
          const next: SaberMusicMode = value === "single" || value === "shuffle" ? value : "list";
          modeRef.current = next;
          setMode(next);
          writeSaberMusicMode(next);
        }}>
          <option value="list">{text.list}</option>
          <option value="single">{text.single}</option>
          <option value="shuffle">{text.shuffle}</option>
        </select>
      </label>
      {playback === "error" && <p className="saber-music-player__error" role="status">{text.error}</p>}
    </div>
  );
}
