import { ipcMain } from "electron";
import { performanceMetrics } from "../../shared/performance-metrics.js";

import type { CreatePortForwardInput, TerminalDimensions } from "../../shared/terminal.js";
import { TerminalService } from "../terminal/terminal-service.js";

export function registerTerminalHandlers(terminalService: TerminalService): void {
  ipcMain.on("terminal:outputParsed", (event, tabId: unknown, generation: unknown, sequence: unknown) => {
    if (event.senderFrame !== event.sender.mainFrame || typeof tabId !== "string" ||
        typeof generation !== "string" || typeof sequence !== "number") return;
    terminalService.acknowledgeOutput(tabId, generation, sequence, event.sender);
  });
  ipcMain.handle(
    "terminal:connect",
    async (event, tabId: string, sessionId: string, dimensions?: TerminalDimensions) =>
      terminalService.connect(tabId, sessionId, event.sender, dimensions)
  );
  ipcMain.handle("terminal:write", async (event, tabId: string, data: string) =>
    terminalService.write(tabId, data, event.sender)
  );
  ipcMain.on("terminal:input", (event, tabId: unknown, data: unknown) => {
    if (event.senderFrame !== event.sender.mainFrame || typeof tabId !== "string" || typeof data !== "string") return;
    const started = performanceMetrics.start();
    void terminalService.write(tabId, data, event.sender).catch(() => {
      if (!event.sender.isDestroyed()) {
        // A failed keystroke must not report a disconnected session or echo
        // the user's command text into logs/UI.
        event.sender.send("terminal:event", { type: "input-error", tabId, message: "Terminal input could not be sent." });
      }
    });
    // write() calls the channel synchronously before returning its Promise.
    // This excludes IPC queue time, socket flush and remote echo.
    performanceMetrics.finish("terminal.input.write.ms", started);
  });
  ipcMain.handle(
    "terminal:respondHostKeyPrompt",
    async (_event, tabId: string, promptId: string, decision: "trust" | "replace" | "reject") =>
      terminalService.respondHostKeyPrompt(tabId, promptId, decision)
  );
  ipcMain.handle(
    "terminal:respondKeyboardInteractivePrompt",
    async (_event, tabId: string, promptId: string, responses: string[]) =>
      terminalService.respondKeyboardInteractivePrompt(tabId, promptId, responses)
  );
  ipcMain.handle(
    "terminal:resize",
    async (_event, tabId: string, cols: number, rows: number) =>
      terminalService.resize(tabId, cols, rows)
  );
  ipcMain.handle("terminal:getServerHealth", async (_event, tabId: string) =>
    terminalService.getServerHealth(tabId)
  );
  ipcMain.handle("terminal:getServerProcesses", async (_event, tabId: string) =>
    terminalService.getServerProcesses(tabId)
  );
  ipcMain.handle("terminal:listPortForwards", async (_event, tabId: string) =>
    terminalService.listPortForwards(tabId)
  );
  ipcMain.handle(
    "terminal:listPortForwardEvents",
    async (_event, tabId: string, limit?: number) =>
      terminalService.listPortForwardEvents(tabId, limit)
  );
  ipcMain.handle(
    "terminal:createPortForward",
    async (_event, tabId: string, input: CreatePortForwardInput) =>
      terminalService.createPortForward(tabId, input)
  );
  ipcMain.handle("terminal:removePortForward", async (_event, tabId: string, forwardId: string) =>
    terminalService.removePortForward(tabId, forwardId)
  );
  ipcMain.handle("terminal:close", async (_event, tabId: string) =>
    terminalService.close(tabId)
  );
}
