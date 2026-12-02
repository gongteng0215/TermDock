import { randomUUID } from "node:crypto";
import { performanceMetrics } from "../../shared/performance-metrics.js";

// Budgets are UTF-16 code units, not network bytes. SSH has its own bounded
// channel/socket buffers; pause this channel only, never the shared TCP socket.
const BATCH = 16 * 1024;
const WINDOW = 128 * 1024;
const HIGH = 512 * 1024;
const LOW = 128 * 1024;

export class TerminalOutputBuffer {
  readonly generation = randomUUID();
  private chunks: string[] = [];
  private head = 0;
  private pending = 0;
  private outstanding = 0;
  private sequence = 0;
  private acknowledged = 0;
  private readonly sent = new Map<number, number>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private paused = false;
  private disposed = false;
  private finishing: (() => void) | null = null;
  private finishTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly send: (data: string, generation: string, sequence: number) => void,
    private readonly flow: (paused: boolean) => void
  ) {}

  push(data: string): void {
    if (this.disposed || !data) return;
    this.chunks.push(data);
    this.pending += data.length;
    this.updateFlow();
    // No artificial delay for an isolated echo. Coalesce only while busy.
    if (this.outstanding === 0) this.flush();
    else this.schedule();
  }
  acknowledge(sequence: number): void {
    if (!Number.isSafeInteger(sequence) || sequence <= this.acknowledged || sequence > this.sequence) return;
    this.acknowledged = sequence;
    for (const [key, size] of this.sent) {
      if (key > sequence) break;
      this.outstanding -= size;
      this.sent.delete(key);
    }
    this.updateFlow();
    this.flush();
  }
  finish(done: () => void, stalled: () => void = done): void {
    if (this.disposed) { done(); return; }
    this.finishing = done;
    this.finishTimer = setTimeout(() => { this.dispose(); stalled(); }, 30_000);
    this.flush();
  }
  dispose(): void {
    this.disposed = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.finishTimer) clearTimeout(this.finishTimer);
    this.finishTimer = null;
    this.timer = null;
    this.chunks = [];
    this.sent.clear();
    this.pending = this.outstanding = 0;
    this.finishing = null;
  }
  private schedule(): void {
    if (this.timer || this.disposed) return;
    this.timer = setTimeout(() => { this.timer = null; this.flush(); }, 4);
  }
  private flush(): void {
    if (this.disposed) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    while (this.pending > 0 && this.outstanding < WINDOW) {
      let remaining = Math.min(BATCH, WINDOW - this.outstanding);
      const parts: string[] = [];
      while (remaining > 0 && this.head < this.chunks.length) {
        const chunk = this.chunks[this.head];
        let count = Math.min(chunk.length, remaining);
        // Do not split a surrogate pair at the IPC boundary.
        const last = chunk.charCodeAt(count - 1);
        if (count < chunk.length && last >= 0xD800 && last <= 0xDBFF) count -= 1;
        if (count === 0) break;
        parts.push(chunk.slice(0, count));
        this.pending -= count;
        remaining -= count;
        if (count === chunk.length) this.head += 1;
        else this.chunks[this.head] = chunk.slice(count);
      }
      const data = parts.join("");
      if (!data) break;
      const sequence = ++this.sequence;
      this.sent.set(sequence, data.length);
      this.outstanding += data.length;
      performanceMetrics.record("terminal.output.batch.characters", data.length);
      this.send(data, this.generation, sequence);
    }
    if (this.head === this.chunks.length) { this.chunks = []; this.head = 0; }
    else if (this.head > 128) { this.chunks = this.chunks.slice(this.head); this.head = 0; }
    this.updateFlow();
    performanceMetrics.record("terminal.output.pending.characters", this.pending + this.outstanding);
    if (this.pending === 0 && this.outstanding === 0 && this.finishing) {
      const done = this.finishing;
      this.dispose();
      done();
    }
  }
  private updateFlow(): void {
    const size = this.pending + this.outstanding;
    if (!this.paused && size >= HIGH) { this.paused = true; this.flow(true); }
    else if (this.paused && size <= LOW) { this.paused = false; this.flow(false); }
  }
}
