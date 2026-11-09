export type UiThemeId = "default" | "tech" | "industrial" | "saber";

export interface UiThemeOption {
  id: UiThemeId;
  label: string;
  description: string;
}

const UI_THEME_OPTIONS_EN: readonly UiThemeOption[] = [
  {
    id: "default",
    label: "Default",
    description: "Current editor-workbench shell: soft dark panels and rounded controls."
  },
  {
    id: "tech",
    label: "Tech",
    description:
      "Cockpit shell: floating neon panels with clear gaps that show the desktop behind the window."
  },
  {
    id: "industrial",
    label: "Industrial",
    description:
      "Restrained operations shell: quieter surfaces, compact navigation, and low-glow status chrome."
  },
  {
    id: "saber",
    label: "Saber",
    description: "Royal-blue workbench with a unified Saber gold palette, full-body artwork and pausable idle motion."
  }
] as const;

const UI_THEME_OPTIONS_ZH: readonly UiThemeOption[] = [
  {
    id: "default",
    label: "默认",
    description: "当前编辑器工作台壳层：柔和深色面板与圆角控件。"
  },
  {
    id: "tech",
    label: "科技风",
    description: "Cockpit 浮动霓虹面板；面板外空隙透明，可透出桌面。"
  },
  {
    id: "industrial",
    label: "工业风",
    description: "克制的运维控制台：低辉光实体面板、紧凑导航与更安静的状态层级。"
  },
  {
    id: "saber",
    label: "Saber 风格",
    description: "统一 Saber 皇家金色的深蓝工作台，右侧全身人物靠窗站立，支持待机动画与暂停。"
  }
] as const;

export const UI_THEME_OPTIONS = UI_THEME_OPTIONS_EN;

export const DEFAULT_UI_THEME_ID: UiThemeId = "default";

export function isUiThemeId(value: unknown): value is UiThemeId {
  return value === "default" || value === "tech" || value === "industrial" || value === "saber";
}

export function isCockpitUiThemeId(value: UiThemeId): boolean {
  return value === "tech" || value === "industrial" || value === "saber";
}

export function getUiThemeOptions(language: "en" | "zh"): readonly UiThemeOption[] {
  return language === "zh" ? UI_THEME_OPTIONS_ZH : UI_THEME_OPTIONS_EN;
}

export function getUiThemeOption(id: UiThemeId, language: "en" | "zh" = "en"): UiThemeOption {
  const options = getUiThemeOptions(language);
  return options.find((option) => option.id === id) ?? options[0]!;
}

export function applyUiThemeToDocument(themeId: UiThemeId): void {
  if (typeof document === "undefined") {
    return;
  }
  document.documentElement.dataset.uiTheme = themeId;
  let favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!favicon) {
    favicon = document.createElement("link");
    favicon.rel = "icon";
    document.head.appendChild(favicon);
  }
  favicon.href = new URL(`theme-icons/${themeId}.png`, document.baseURI).href;
  // Runs on initial preference restoration as well as every later skin change.
  // Only a known theme ID crosses the bridge; native paths stay in the main process.
  if (typeof window !== "undefined" && window.termdock?.system?.setThemeIcon) {
    void window.termdock.system.setThemeIcon(themeId).catch((error: unknown) => {
      console.warn("Could not apply the selected theme icon", error);
    });
  }
  // Tech/Industrial keep transparent gaps; Saber paints its own opaque scene.
  if (themeId === "tech" || themeId === "industrial") {
    document.documentElement.dataset.cockpitTransparent = "1";
  } else {
    delete document.documentElement.dataset.cockpitTransparent;
  }
}
