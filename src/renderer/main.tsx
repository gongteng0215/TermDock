import React from "react";
import { createRoot } from "react-dom/client";
import "@xterm/xterm/css/xterm.css";
import "@fontsource/rajdhani/500.css";
import "@fontsource/rajdhani/600.css";
import "@fontsource/rajdhani/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";

import { App } from "./App";
import { performanceDiagnostics } from "./performance/diagnostics";
import { applyUiAccentToDocument } from "./ui-accent";
import { applyUiDensityToDocument } from "./ui-density";
import { applyUiThemeToDocument } from "./ui-theme";
import {
  readUiAccentId,
  readUiDensityId,
  readUiThemeId
} from "./workbench-ui-preferences";
import "./styles/themes.css";
import "./styles.css";
import "./styles/workbench-shell.css";
import "./styles/cockpit-shell.css";
import "./styles/terminal.css";
import "./styles/cockpit-industrial.css";
import "./styles/cockpit-saber.css";
import "./styles/cockpit-saber-gold.css";
import "./styles/saber-wallpaper.css";

applyUiThemeToDocument(readUiThemeId());
// Inspection-only API; inert until explicitly enabled for this renderer session.
Object.defineProperty(window, "termdockPerformance", { value: performanceDiagnostics, configurable: true });
applyUiAccentToDocument(readUiAccentId());
applyUiDensityToDocument(readUiDensityId());

const root = document.getElementById("root");
if (!root) {
  throw new Error("Root element not found");
}

createRoot(root).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
