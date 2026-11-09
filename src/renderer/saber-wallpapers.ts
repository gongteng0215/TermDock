// Separate scenery assets: never use a UI mockup as a live wallpaper.
export const SABER_WALLPAPERS = [
  { id: "fuyuki-bridge", name: "冬木大桥", nameEn: "Fuyuki Bridge", src: new URL("./assets/saber/backgrounds/fuyuki-bridge.png", import.meta.url).href },
  { id: "emiya-courtyard", name: "卫宫宅庭院", nameEn: "Emiya Courtyard", src: new URL("./assets/saber/backgrounds/emiya-courtyard.png", import.meta.url).href },
  { id: "ryuudou-gate", name: "柳洞寺月夜", nameEn: "Ryuudou Gate", src: new URL("./assets/saber/backgrounds/ryuudou-gate.png", import.meta.url).href },
  { id: "emiya-storehouse", name: "卫宫宅仓库", nameEn: "Emiya Storehouse", src: new URL("./assets/saber/backgrounds/emiya-storehouse.png", import.meta.url).href },
  { id: "tohsaka-residence", name: "远坂宅灯火", nameEn: "Tohsaka Residence", src: new URL("./assets/saber/backgrounds/tohsaka-residence.png", import.meta.url).href },
  { id: "school-gate", name: "学园校门薄暮", nameEn: "Academy Gate", src: new URL("./assets/saber/backgrounds/school-gate.png", import.meta.url).href },
  { id: "archery-hall", name: "弓道场静夜", nameEn: "Kyudo Hall", src: new URL("./assets/saber/backgrounds/archery-hall.png", import.meta.url).href },
  { id: "school-rooftop", name: "学园天台暮色", nameEn: "School Rooftop", src: new URL("./assets/saber/backgrounds/school-rooftop.png", import.meta.url).href },
  { id: "church-exterior", name: "冬木教会月夜", nameEn: "Fuyuki Church", src: new URL("./assets/saber/backgrounds/church-exterior.png", import.meta.url).href },
  { id: "church-chapel", name: "礼拜堂烛光", nameEn: "Church Chapel", src: new URL("./assets/saber/backgrounds/church-chapel.png", import.meta.url).href },
  { id: "temple-courtyard", name: "柳洞寺静庭", nameEn: "Temple Courtyard", src: new URL("./assets/saber/backgrounds/temple-courtyard.png", import.meta.url).href },
  { id: "einzbern-castle", name: "爱因兹贝伦雪夜", nameEn: "Einzbern Castle", src: new URL("./assets/saber/backgrounds/einzbern-castle.png", import.meta.url).href },
  { id: "residential-slope", name: "冬木坡道雨后", nameEn: "Residential Slope", src: new URL("./assets/saber/backgrounds/residential-slope.png", import.meta.url).href }
] as const;

export type SaberWallpaper = typeof SABER_WALLPAPERS[number];
export type SaberWallpaperId = SaberWallpaper["id"];
export const SABER_WALLPAPER_INTERVALS = [5, 15, 30, 60] as const;
export type SaberWallpaperInterval = number;
export const DEFAULT_SABER_WALLPAPER_INTERVAL: SaberWallpaperInterval = 30;

export interface SaberWallpaperPreferences {
  sceneId: SaberWallpaperId;
  automatic: boolean;
  intervalMinutes: SaberWallpaperInterval;
  rotationOrder: "sequence" | "random";
  transitionSeconds: number;
  brightness: number;
  backgroundBlur: number;
  sidebarOpacity: number;
  terminalOpacity: number;
  glassBlur: number;
}

export const DEFAULT_SABER_WALLPAPER_PREFERENCES: SaberWallpaperPreferences = {
  sceneId: SABER_WALLPAPERS[0].id,
  automatic: true,
  intervalMinutes: DEFAULT_SABER_WALLPAPER_INTERVAL,
  rotationOrder: "sequence",
  transitionSeconds: 2,
  brightness: 100,
  backgroundBlur: 0,
  sidebarOpacity: 44,
  terminalOpacity: 56,
  glassBlur: 1.5
};

const storageKey = "termdock.saber-wallpaper.v1";

export function getSaberWallpaper(id: string): SaberWallpaper {
  return SABER_WALLPAPERS.find((scene) => scene.id === id) ?? SABER_WALLPAPERS[0];
}

export function isSaberWallpaperId(value: unknown): value is SaberWallpaperId {
  return SABER_WALLPAPERS.some((scene) => scene.id === value);
}

export function isSaberWallpaperInterval(value: number): value is SaberWallpaperInterval {
  return Number.isInteger(value) && value >= 1 && value <= 1440;
}

function boundedNumber(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export function normalizeSaberWallpaperPreferences(value: Partial<SaberWallpaperPreferences>): SaberWallpaperPreferences {
  const defaults = DEFAULT_SABER_WALLPAPER_PREFERENCES;
  return {
    sceneId: isSaberWallpaperId(value.sceneId) ? value.sceneId : defaults.sceneId,
    automatic: typeof value.automatic === "boolean" ? value.automatic : defaults.automatic,
    intervalMinutes: typeof value.intervalMinutes === "number" && isSaberWallpaperInterval(value.intervalMinutes) ? value.intervalMinutes : defaults.intervalMinutes,
    rotationOrder: value.rotationOrder === "random" ? "random" : "sequence",
    transitionSeconds: boundedNumber(value.transitionSeconds, defaults.transitionSeconds, 0, 10),
    brightness: boundedNumber(value.brightness, defaults.brightness, 30, 120),
    backgroundBlur: boundedNumber(value.backgroundBlur, defaults.backgroundBlur, 0, 12),
    sidebarOpacity: boundedNumber(value.sidebarOpacity, defaults.sidebarOpacity, 0, 100),
    terminalOpacity: boundedNumber(value.terminalOpacity, defaults.terminalOpacity, 0, 100),
    glassBlur: boundedNumber(value.glassBlur, defaults.glassBlur, 0, 12)
  };
}

export function readSaberWallpaperPreferences(): SaberWallpaperPreferences {
  const defaults = { ...DEFAULT_SABER_WALLPAPER_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== "object") return defaults;
    return normalizeSaberWallpaperPreferences(parsed as Partial<SaberWallpaperPreferences>);
  } catch {
    return defaults;
  }
}

export function writeSaberWallpaperPreferences(value: SaberWallpaperPreferences): void {
  try { window.localStorage.setItem(storageKey, JSON.stringify(value)); }
  catch { /* A storage failure must not prevent manual switching. */ }
}
