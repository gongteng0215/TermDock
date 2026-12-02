/** Process-wide limit, independent of the interactive PTY. Waiting probes can
 * be cancelled when a tab closes without starting another remote exec. */
class ActivityQueryBudget {
  private active = 0;
  private waiting: Array<{ signal: AbortSignal; grant: (release: () => void) => void; cancel: () => void }> = [];
  acquire(signal: AbortSignal): Promise<() => void> {
    return new Promise((resolve, reject) => {
      const waiter = {
        signal, grant: resolve,
        cancel: () => {
          this.waiting = this.waiting.filter((entry) => entry !== waiter);
          reject(new Error("Activity probe cancelled."));
        }
      };
      if (signal.aborted) { waiter.cancel(); return; }
      signal.addEventListener("abort", waiter.cancel, { once: true });
      this.waiting.push(waiter);
      this.drain();
    });
  }
  private drain(): void {
    while (this.active < 4 && this.waiting.length) {
      const waiter = this.waiting.shift()!;
      waiter.signal.removeEventListener("abort", waiter.cancel);
      if (waiter.signal.aborted) { waiter.cancel(); continue; }
      this.active += 1;
      let released = false;
      waiter.grant(() => {
        if (released) return;
        released = true;
        this.active -= 1;
        this.drain();
      });
    }
  }
}
export const activityQueryBudget = new ActivityQueryBudget();
