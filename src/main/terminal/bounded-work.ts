export async function mapConcurrent<T>(items: readonly T[], limit: number, visit: (item: T) => Promise<void>): Promise<void> {
  let index = 0;
  let error: unknown;
  let failed = false;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (!failed && index < items.length) {
      const item = items[index++];
      try { await visit(item); } catch (caught) { failed = true; error = caught; }
    }
  }));
  if (failed) throw error;
}

export function walkConcurrent<T>(root: T, limit: number, visit: (item: T) => Promise<T[]>): Promise<void> {
  return new Promise((resolve, reject) => {
    const queue = [root];
    let head = 0, active = 0, count = 1;
    let failure: unknown;
    let failed = false;
    const drain = () => {
      while (!failed && active < limit && head < queue.length) {
        const item = queue[head++];
        active += 1;
        void visit(item).then((children) => {
          count += children.length;
          if (count > 50_000) throw new Error("Sync preview is limited to 50,000 directories.");
          if (!failed) queue.push(...children);
        }).catch((error) => { failed = true; failure = error; }).finally(() => {
          active -= 1;
          if (head > 1024) { queue.splice(0, head); head = 0; }
          drain();
        });
      }
      if (active === 0) { if (failed) reject(failure); else resolve(); }
    };
    drain();
  });
}
