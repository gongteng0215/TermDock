export const SABER_MUSIC_TRACKS = [
  { id: "knight-pride", title: "騎士王の誇り", src: new URL("./assets/saber/saber-knight-pride.mp3", import.meta.url).href },
  { id: "unmei-no-yoru", title: "運命の夜", src: new URL("./assets/saber/music/unmei-no-yoru.mp3", import.meta.url).href },
  { id: "kodoku-na-junrei", title: "孤独な巡礼", src: new URL("./assets/saber/music/kodoku-na-junrei.mp3", import.meta.url).href },
  { id: "seihai", title: "聖杯", src: new URL("./assets/saber/music/seihai.mp3", import.meta.url).href },
  { id: "eirei-chinkon", title: "英霊鎮魂", src: new URL("./assets/saber/music/eirei-chinkon.mp3", import.meta.url).href },
  { id: "kumo-wa-somariyuku", title: "雲は染まりゆく", src: new URL("./assets/saber/music/kumo-wa-somariyuku.mp3", import.meta.url).href },
  { id: "kuchita-kettou", title: "朽ちた血統", src: new URL("./assets/saber/music/kuchita-kettou.mp3", import.meta.url).href },
  { id: "uruwashiki-hanabana", title: "麗しき花々", src: new URL("./assets/saber/music/uruwashiki-hanabana.mp3", import.meta.url).href },
  { id: "ima-wa-sono-ken-wo-oite", title: "今はその剣を置いて", src: new URL("./assets/saber/music/ima-wa-sono-ken-wo-oite.mp3", import.meta.url).href },
  { id: "yakusoku-sareta-shouri", title: "約束された勝利 - Kenji Kawai ver.", src: new URL("./assets/saber/music/yakusoku-sareta-shouri.mp3", import.meta.url).href },
  { id: "kizuna", title: "絆", src: new URL("./assets/saber/music/kizuna.mp3", import.meta.url).href },
  { id: "kyouchou", title: "凶兆", src: new URL("./assets/saber/music/kyouchou.mp3", import.meta.url).href },
  { id: "tenchi-houkou", title: "天地咆哮", src: new URL("./assets/saber/music/tenchi-houkou.mp3", import.meta.url).href },
  { id: "gunyuu-shissou", title: "群雄疾走", src: new URL("./assets/saber/music/gunyuu-shissou.mp3", import.meta.url).href },
  { id: "anata-ga-ita-mori-tv", title: "あなたがいた森 (TVサイズ)", src: new URL("./assets/saber/music/anata-ga-ita-mori-tv.mp3", import.meta.url).href },
  { id: "hikari", title: "ヒカリ · 樹海", src: new URL("./assets/saber/music/hikari.mp3", import.meta.url).href },
  { id: "last-stardust", title: "LAST STARDUST · Aimer", src: new URL("./assets/saber/music/last-stardust.mp3", import.meta.url).href }
] as const;

export type SaberMusicTrackId = typeof SABER_MUSIC_TRACKS[number]["id"];
export type SaberMusicMode = "list" | "single" | "shuffle";
const trackStorageKey = "termdock.saber-music-track.v1";
const modeStorageKey = "termdock.saber-music-mode.v1";

export function isSaberMusicTrackId(value: unknown): value is SaberMusicTrackId {
  return SABER_MUSIC_TRACKS.some((track) => track.id === value);
}

export function getSaberMusicTrack(id: string) {
  return SABER_MUSIC_TRACKS.find((track) => track.id === id) ?? SABER_MUSIC_TRACKS[0];
}

export function readSaberMusicTrackId(): SaberMusicTrackId {
  try {
    const value = window.localStorage.getItem(trackStorageKey);
    return isSaberMusicTrackId(value) ? value : SABER_MUSIC_TRACKS[0].id;
  } catch { return SABER_MUSIC_TRACKS[0].id; }
}

export function writeSaberMusicTrackId(id: SaberMusicTrackId): void {
  try { window.localStorage.setItem(trackStorageKey, id); }
  catch { /* Runtime selection still works if storage is unavailable. */ }
}

export function readSaberMusicMode(): SaberMusicMode {
  try {
    const value = window.localStorage.getItem(modeStorageKey);
    return value === "single" || value === "shuffle" ? value : "list";
  } catch { return "list"; }
}

export function writeSaberMusicMode(mode: SaberMusicMode): void {
  try { window.localStorage.setItem(modeStorageKey, mode); }
  catch { /* Playback does not depend on persistence. */ }
}
