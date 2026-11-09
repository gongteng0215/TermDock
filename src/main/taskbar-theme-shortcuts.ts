import { app, shell } from "electron";
import type { ShortcutDetails } from "electron";
import { createHash } from "node:crypto";
import { constants, copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { appLogger } from "./logging/app-logger.js";

export const TERMDOCK_APP_ID = "com.termdock.app";

function samePath(left: string | undefined, right: string): boolean {
  return !!left && resolve(left).toLowerCase() === resolve(right).toLowerCase();
}

function belongsToThisInstall(details: ShortcutDetails): boolean {
  return samePath(details.target, process.execPath) &&
    (!details.appUserModelId || details.appUserModelId === TERMDOCK_APP_ID);
}

function preserveShortcut(shortcutPath: string, existed: boolean): void {
  const directory = join(app.getPath("userData"), "theme-icons", "shortcut-backups");
  mkdirSync(directory, { recursive: true });
  const key = createHash("sha256").update(shortcutPath.toLowerCase()).digest("hex").slice(0, 24);
  const receipt = join(directory, `${key}.json`);
  if (existsSync(receipt)) return;
  const backup = existed ? join(directory, `${key}.lnk`) : null;
  if (backup && !existsSync(backup)) copyFileSync(shortcutPath, backup, constants.COPYFILE_EXCL);
  writeFileSync(receipt, JSON.stringify({ shortcutPath, existed, backup }, null, 2), { flag: "wx" });
}

function updateShortcut(shortcutPath: string, iconPath: string): boolean | null {
  const details = shell.readShortcutLink(shortcutPath);
  // Do not repurpose another installation's launcher or a custom app identity.
  if (!belongsToThisInstall(details)) return null;
  if (samePath(details.icon, iconPath) && details.iconIndex === 0 && details.appUserModelId === TERMDOCK_APP_ID) return false;
  preserveShortcut(shortcutPath, true);
  // Update the existing link rather than replacing it: arguments, working
  // directory, description and toast identity remain as the user configured.
  if (!shell.writeShortcutLink(shortcutPath, "update", {
    target: details.target,
    icon: iconPath,
    iconIndex: 0,
    appUserModelId: TERMDOCK_APP_ID
  })) throw new Error("Could not update the TermDock taskbar launcher icon");
  const updated = shell.readShortcutLink(shortcutPath);
  if (!samePath(updated.icon, iconPath) || updated.appUserModelId !== TERMDOCK_APP_ID) {
    throw new Error("The TermDock launcher did not retain its selected icon");
  }
  return true;
}

function shortcutFiles(directory: string, depth = 0): string[] {
  if (!existsSync(directory)) return [];
  const paths: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    const path = join(directory, entry.name);
    if (entry.isFile() && entry.name.toLowerCase().endsWith(".lnk")) paths.push(path);
    else if (entry.isDirectory() && depth > 0) paths.push(...shortcutFiles(path, depth - 1));
  }
  return paths;
}

export function syncTaskbarThemeShortcuts(iconPath: string): string[] {
  if (process.platform !== "win32" || !app.isPackaged) return [];
  const appData = app.getPath("appData");
  const programs = join(appData, "Microsoft", "Windows", "Start Menu", "Programs");
  const launcher = join(programs, "TermDock.lnk");
  let changed = 0;
  const matchedShortcuts = new Set<string>();
  const synchronize = (shortcutPath: string): void => {
    const updated = updateShortcut(shortcutPath, iconPath);
    if (updated === null) return;
    if (updated) changed += 1;
    matchedShortcuts.add(shortcutPath);
  };

  try {
    if (existsSync(launcher)) {
      synchronize(launcher);
    } else {
      // Use a per-user entry with the installer's existing app ID. This supplies
      // Explorer's app-level icon without editing the machine-wide installer link.
      let template: ShortcutDetails = { target: process.execPath, cwd: dirname(process.execPath), description: "TermDock" };
      const commonLauncher = process.env.ProgramData
        ? join(process.env.ProgramData, "Microsoft", "Windows", "Start Menu", "Programs", "TermDock.lnk")
        : null;
      if (commonLauncher && existsSync(commonLauncher)) {
        const commonDetails = shell.readShortcutLink(commonLauncher);
        if (belongsToThisInstall(commonDetails)) template = commonDetails;
      }
      preserveShortcut(launcher, false);
      mkdirSync(programs, { recursive: true });
      if (!shell.writeShortcutLink(launcher, "create", {
        ...template, icon: iconPath, iconIndex: 0, appUserModelId: TERMDOCK_APP_ID
      })) throw new Error("Could not create the per-user TermDock launcher");
      const created = shell.readShortcutLink(launcher);
      if (!belongsToThisInstall(created) || !samePath(created.icon, iconPath)) throw new Error("The per-user TermDock launcher is inconsistent");
      changed += 1;
      matchedShortcuts.add(launcher);
    }
  } catch (error) {
    appLogger.log("warn", "main:theme-icon", "Could not synchronize the TermDock Start Menu icon.", error);
  }

  // Existing pins can have arbitrary names. Match the resolved EXE/app ID,
  // rather than their filename, and never create/remove/reorder taskbar pins.
  const pinned = join(appData, "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned");
  for (const [directory, depth] of [[join(pinned, "TaskBar"), 0], [join(pinned, "ImplicitAppShortcuts"), 1]] as const) {
    try {
      for (const shortcutPath of shortcutFiles(directory, depth)) {
        try { synchronize(shortcutPath); }
        catch (error) { appLogger.log("warn", "main:theme-icon", "Could not synchronize a TermDock taskbar shortcut.", error); }
      }
    } catch (error) {
      appLogger.log("warn", "main:theme-icon", "Could not inspect the user taskbar shortcut directory.", error);
    }
  }
  // Link create/update notifications alone can leave the app-level image stale.
  // Return matching links even when unchanged, so startup/selection can request
  // the targeted image refresh after the native window icon is assigned.
  if (changed) appLogger.log("info", "main:theme-icon", "Synchronized skin icons for TermDock shell launchers.", { changed });
  return [...matchedShortcuts];
}
