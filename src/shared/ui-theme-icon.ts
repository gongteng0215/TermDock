export type UiThemeIconId = "default" | "tech" | "industrial" | "saber";

export function isUiThemeIconId(value: unknown): value is UiThemeIconId {
  return value === "default" || value === "tech" || value === "industrial" || value === "saber";
}
