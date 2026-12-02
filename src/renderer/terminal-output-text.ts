import type { IBuffer } from "@xterm/xterm";

// Keep a finite per-tab history: xterm allocates lines only as output arrives.
// This is display history, not an unlimited recording of the SSH session.
export const TERMINAL_SCROLLBACK_LINES = 100_000;

/** Copy parsed text (not ANSI bytes), joining soft-wrapped physical rows without
 * adding newlines inside long commands/JSON strings. Preserve real blank lines.
 */
export function readTerminalOutputText(buffer: IBuffer): string {
  const parts: string[] = [];
  for (let index = 0; index < buffer.length; index += 1) {
    const line = buffer.getLine(index);
    if (!line) continue;
    if (index > 0 && !line.isWrapped) parts.push("\n");
    const continues = buffer.getLine(index + 1)?.isWrapped ?? false;
    parts.push(line.translateToString(!continues));
  }
  // Empty cells below the prompt are not printed output. Do not trim spaces at
  // the beginning of lines or inside wrapped content.
  return parts.join("").replace(/\n+$/, "");
}
