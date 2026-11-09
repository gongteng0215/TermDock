import { app } from "electron";
import { execFile } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { join } from "node:path";

import { appLogger } from "./logging/app-logger.js";

interface IconRefreshRequest {
  appId: string;
  iconPath: string;
  executablePath: string;
  shortcuts: string[];
}

// Keep the native helper in the compiled main bundle, so it also works from
// app.asar. No extra native module/ABI or separately installed script is needed.
// Input is data in a child-only environment variable, never PowerShell source.
const refreshScript = String.raw`
$ErrorActionPreference = 'Stop'
$request = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:TERMDOCK_ICON_REFRESH_REQUEST)) | ConvertFrom-Json
Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Text;
using System.Runtime.InteropServices;

[ComImport, Guid("000214FA-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface ITermDockExtractIcon {
 [PreserveSig] int GetIconLocation(uint flags, [Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder file, uint chars, out int index, out uint resultFlags);
 [PreserveSig] int Extract([MarshalAs(UnmanagedType.LPWStr)] string file, uint index, out IntPtr large, out IntPtr small, uint sizes);
}
[ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface ITermDockShellItem {
 [PreserveSig] int BindToHandler(IntPtr context, ref Guid handler, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out ITermDockExtractIcon result);
 [PreserveSig] int GetParent(out IntPtr parent);
 [PreserveSig] int GetDisplayName(uint flags, out IntPtr name);
 [PreserveSig] int GetAttributes(uint mask, out uint attributes);
 [PreserveSig] int Compare(IntPtr other, uint hint, out int order);
}
public static class TermDockShellIconRefresh {
 [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] public struct FileInfo {
  public IntPtr icon; public int index; public uint attributes;
  [MarshalAs(UnmanagedType.ByValTStr, SizeConst=260)] public string displayName;
  [MarshalAs(UnmanagedType.ByValTStr, SizeConst=80)] public string typeName;
 }
 [DllImport("shell32.dll", CharSet=CharSet.Unicode)] static extern void SHUpdateImage(string file, int index, uint flags, int systemIndex);
 [DllImport("shell32.dll")] static extern void SHChangeNotify(uint change, uint flags, IntPtr item1, IntPtr item2);
 [DllImport("shell32.dll")] static extern int SHGetIDListFromObject([MarshalAs(UnmanagedType.IUnknown)] object item, out IntPtr pidl);
 [DllImport("shell32.dll", CharSet=CharSet.Unicode)] static extern IntPtr SHGetFileInfo(IntPtr pidl, uint attributes, out FileInfo info, uint size, uint flags);
 [DllImport("shell32.dll", CharSet=CharSet.Unicode)] static extern int SHCreateItemInKnownFolder(ref Guid folder, uint flags, string item, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out ITermDockShellItem result);
 [DllImport("shell32.dll", CharSet=CharSet.Unicode)] static extern int SHCreateItemFromParsingName(string item, IntPtr context, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out ITermDockShellItem result);

 public static bool Refresh(string item, bool appsFolder, string expectedIcon) {
  Guid folder = new Guid("1e87508d-89c2-42f0-8a7e-645a0f50ca58"), iid = typeof(ITermDockShellItem).GUID;
  ITermDockShellItem shellItem;
  int hr = appsFolder ? SHCreateItemInKnownFolder(ref folder, 0, item, ref iid, out shellItem)
                      : SHCreateItemFromParsingName(item, IntPtr.Zero, ref iid, out shellItem);
  Marshal.ThrowExceptionForHR(hr);
  try {
   Guid handler = new Guid("3981e225-f559-11d3-8e3a-00c04f6837d5"), extractId = typeof(ITermDockExtractIcon).GUID;
   ITermDockExtractIcon extract;
   Marshal.ThrowExceptionForHR(shellItem.BindToHandler(IntPtr.Zero, ref handler, ref extractId, out extract));
   try {
    var path = new StringBuilder(32768); int index; uint flags;
    hr = extract.GetIconLocation(0, path, 32768, out index, out flags);
    Marshal.ThrowExceptionForHR(hr);
    // S_FALSE asks the caller to use a default icon; do not refresh that entry.
    // A later skin change may have superseded this queued request.
    if (hr != 0 || index != 0 || (flags & 8) != 0 ||
        !String.Equals(Path.GetFullPath(path.ToString()), Path.GetFullPath(expectedIcon), StringComparison.OrdinalIgnoreCase)) return false;
    IntPtr pidl;
    Marshal.ThrowExceptionForHR(SHGetIDListFromObject(shellItem, out pidl));
    try {
     FileInfo info;
     // SHGFI_PIDL (0x8) | SHGFI_SYSICONINDEX (0x4000), no icon handle allocated.
     if (SHGetFileInfo(pidl, 0, out info, (uint)Marshal.SizeOf(typeof(FileInfo)), 0x4008) == IntPtr.Zero)
      throw new InvalidOperationException("No system image index for TermDock");
     // The same targeted notifications that corrected the reported stale icon.
     // Never send SHCNE_ASSOCCHANGED or clear the system icon cache.
     SHUpdateImage(path.ToString(), index, flags & 9, info.index);
     SHChangeNotify(0x2000, 0x1000, pidl, IntPtr.Zero); // UPDATEITEM, IDLIST | FLUSH
     return true;
    } finally { Marshal.FreeCoTaskMem(pidl); }
   } finally { Marshal.FinalReleaseComObject(extract); }
  } finally { Marshal.FinalReleaseComObject(shellItem); }
 }
}
'@

$notified = 0
$failures = 0
$skipped = 0
$links = New-Object -ComObject WScript.Shell
$shell = New-Object -ComObject Shell.Application
try {
 foreach ($path in $request.shortcuts) {
  try {
   $link = $links.CreateShortcut($path)
   if (![string]::Equals($link.TargetPath, $request.executablePath, [StringComparison]::OrdinalIgnoreCase)) { $skipped++; continue }
   if ([TermDockShellIconRefresh]::Refresh($path, $false, $request.iconPath)) { $notified++ } else { $skipped++ }
  } catch { $failures++ }
 }
 try {
  $folder = $shell.Namespace('shell:AppsFolder')
  $item = @($folder.Items() | Where-Object { $_.Path -eq $request.appId }) | Select-Object -First 1
  if ($null -ne $item -and [string]::Equals($item.ExtendedProperty('System.Link.TargetParsingPath'), $request.executablePath, [StringComparison]::OrdinalIgnoreCase)) {
   if ([TermDockShellIconRefresh]::Refresh($request.appId, $true, $request.iconPath)) { $notified++ } else { $skipped++ }
  } else { $skipped++ }
 } catch { $failures++ }
} finally {
 [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($shell)
 [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($links)
}
@{ notified=$notified; failures=$failures; skipped=$skipped } | ConvertTo-Json -Compress
`;

let pendingRefresh: IconRefreshRequest | null = null;
let refreshRunning = false;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;
let quitting = false;
let activeChild: ChildProcess | undefined;

app.once("before-quit", () => {
  quitting = true;
  pendingRefresh = null;
  if (refreshTimer) clearTimeout(refreshTimer);
  activeChild?.kill();
});

export function requestWindowsShellIconRefresh(appId: string, iconPath: string, shortcuts: string[]): void {
  if (process.platform !== "win32" || !app.isPackaged || quitting || !shortcuts.length) return;
  pendingRefresh = { appId, iconPath, executablePath: process.execPath, shortcuts };
  // Coalesce initial restoration / ready-to-show and quick repeated selections.
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshTimer = undefined;
    void drainRefreshQueue();
  }, 150);
  refreshTimer.unref();
}

async function drainRefreshQueue(): Promise<void> {
  if (refreshRunning) return;
  refreshRunning = true;
  try {
    while (pendingRefresh && !quitting) {
      const request = pendingRefresh;
      pendingRefresh = null;
      try {
        const result = await runRefresh(request);
        if (quitting) break;
        // Notification delivery is not evidence that taskbar pixels refreshed.
        appLogger.log(result.failures || !result.notified ? "warn" : "info", "main:theme-icon",
          "Sent targeted Windows skin-icon refresh notifications.", result);
      } catch (error) {
        if (quitting) break;
        appLogger.log("warn", "main:theme-icon", "Could not refresh the Windows skin-icon cache.", error);
      }
    }
  } finally {
    refreshRunning = false;
  }
}

interface RefreshResult { notified: number; failures: number; skipped: number }

function runRefresh(request: IconRefreshRequest): Promise<RefreshResult> {
  return new Promise((resolve, reject) => {
    const powershell = join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
    activeChild = execFile(powershell, ["-NoProfile", "-NonInteractive", "-STA", "-EncodedCommand", Buffer.from(refreshScript, "utf16le").toString("base64")], {
      windowsHide: true,
      timeout: 15_000,
      maxBuffer: 64 * 1024,
      encoding: "utf8",
      env: { ...process.env, TERMDOCK_ICON_REFRESH_REQUEST: Buffer.from(JSON.stringify(request), "utf8").toString("base64") }
    }, (error, stdout) => {
      activeChild = undefined;
      if (error) {
        // execFile's default Error includes the full encoded helper command.
        reject(new Error(`Windows icon-refresh helper failed (${error.code ?? "unknown"}${error.killed ? ", terminated" : ""})`));
        return;
      }
      try {
        const result: unknown = JSON.parse(stdout.trim());
        if (!result || typeof result !== "object" || !("notified" in result) || !("failures" in result) || !("skipped" in result) ||
          ![result.notified, result.failures, result.skipped].every((value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0)) {
          throw new Error("Invalid Windows icon-refresh result");
        }
        resolve(result as RefreshResult);
      } catch (parseError) { reject(parseError); }
    });
  });
}
