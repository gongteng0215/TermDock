import { app, nativeImage } from "electron";
import type { BrowserWindow } from "electron";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { isUiThemeIconId, type UiThemeIconId } from "../shared/ui-theme-icon.js";
import { syncTaskbarThemeShortcuts, TERMDOCK_APP_ID } from "./taskbar-theme-shortcuts.js";
import { requestWindowsShellIconRefresh } from "./windows-shell-icon-refresh.js";

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const iconCache = new Map<UiThemeIconId, string>();

export function applyThemeIcon(windowRef: BrowserWindow, value: unknown): void {
  if (!isUiThemeIconId(value) || windowRef.isDestroyed()) return;
  let iconPath = iconCache.get(value);
  if (!iconPath) {
    // Windows shell cannot load an ICO from inside app.asar. Materialize a
    // content-addressed copy; old pinned shortcuts retain a valid icon path.
    const extension = process.platform === "win32" ? "ico" : "png";
    const bytes = readFileSync(join(projectRoot, app.isPackaged ? "dist" : "public", "theme-icons", `${value}.${extension}`));
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
    const directory = join(app.getPath("userData"), "theme-icons");
    mkdirSync(directory, { recursive: true });
    iconPath = join(directory, `${value}-${hash}.${extension}`);
    if (!existsSync(iconPath)) writeFileSync(iconPath, bytes);
    iconCache.set(value, iconPath);
  }
  const icon = nativeImage.createFromPath(iconPath);
  if (icon.isEmpty()) throw new Error("Theme icon is unavailable");
  if (process.platform === "darwin") {
    app.dock?.setIcon(icon);
  } else {
    let shortcuts: string[] = [];
    if (process.platform === "win32") {
      shortcuts = syncTaskbarThemeShortcuts(iconPath);
      // Populate the shell's grouping/relaunch properties BEFORE WM_SETICON.
      // That icon-change notification must not observe the previous skin's
      // relaunch information (the window icon can be right while its taskbar
      // group still paints the old executable icon).
      windowRef.setAppDetails({
        appId: TERMDOCK_APP_ID,
        appIconPath: iconPath,
        appIconIndex: 0,
        relaunchCommand: `"${process.execPath}"`,
        relaunchDisplayName: "TermDock"
      });
    }
    windowRef.setIcon(icon);
    requestWindowsShellIconRefresh(TERMDOCK_APP_ID, iconPath, shortcuts);
  }
}
