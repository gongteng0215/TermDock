// Only runs when a scene, appearance setting, or viewport size changes.
export interface WallpaperRasterRequest {
  id: number;
  bitmap: ImageBitmap;
  width: number;
  height: number;
  brightness: number;
  backgroundBlur: number;
  glassBlur: number;
}
export type WallpaperRasterResponse = {
  id: number;
  base?: Blob;
  glass?: Blob;
  original?: boolean;
  error?: string;
};

const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<WallpaperRasterRequest>) => void) | null;
  postMessage: (response: WallpaperRasterResponse) => void;
};
let pending: WallpaperRasterRequest | null = null;
let running = false;

function context(canvas: OffscreenCanvas): OffscreenCanvasRenderingContext2D {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Wallpaper raster context unavailable");
  return ctx;
}

async function render(request: WallpaperRasterRequest): Promise<WallpaperRasterResponse> {
  // Bound working surfaces, even on a 4K/HiDPI display. No DPR multiplication.
  const ratio = Math.min(1, Math.sqrt(2_073_600 / (request.width * request.height)));
  const width = Math.max(1, Math.round(request.width * ratio));
  const height = Math.max(1, Math.round(request.height * ratio));
  const scale = Math.max(width / request.bitmap.width, height / request.bitmap.height);
  const source = new OffscreenCanvas(width, height);
  const sourceContext = context(source);
  sourceContext.drawImage(request.bitmap,
    (width - request.bitmap.width * scale) / 2,
    (height - request.bitmap.height * scale) / 2,
    request.bitmap.width * scale, request.bitmap.height * scale);
  const rasterize = async (blur: number) => {
    const radius = blur * ratio;
    const padding = Math.ceil(radius * 3) + 1;
    const padded = new OffscreenCanvas(width + padding * 2, height + padding * 2);
    const paddedContext = context(padded);
    // Extend edge pixels so cached blur cannot introduce dark viewport borders.
    paddedContext.drawImage(source, padding, padding);
    paddedContext.drawImage(source, 0, 0, width, 1, padding, 0, width, padding);
    paddedContext.drawImage(source, 0, height - 1, width, 1, padding, height + padding, width, padding);
    paddedContext.drawImage(source, 0, 0, 1, height, 0, padding, padding, height);
    paddedContext.drawImage(source, width - 1, 0, 1, height, width + padding, padding, padding, height);
    for (const [sx, sy, dx, dy] of [
      [0, 0, 0, 0], [width - 1, 0, width + padding, 0],
      [0, height - 1, 0, height + padding], [width - 1, height - 1, width + padding, height + padding]
    ]) paddedContext.drawImage(source, sx, sy, 1, 1, dx, dy, padding, padding);
    const result = new OffscreenCanvas(width, height);
    const ctx = context(result);
    ctx.filter = `brightness(${request.brightness / 100}) blur(${radius}px)`;
    ctx.drawImage(padded, -padding, -padding);
    try { return await result.convertToBlob({ type: "image/png" }); }
    finally { padded.width = padded.height = result.width = result.height = 1; }
  };
  try {
    // Preserve the original full-resolution base when no processing is needed.
    const base = request.backgroundBlur === 0 && request.brightness === 100
      ? undefined : await rasterize(request.backgroundBlur);
    // Two Gaussian blurs compose by adding variances, not radii.
    const glass = request.glassBlur > 0
      ? await rasterize(Math.hypot(request.backgroundBlur, request.glassBlur)) : undefined;
    return { id: request.id, base, glass, original: !base };
  } finally { source.width = source.height = 1; }
}

async function drain() {
  if (running) return;
  running = true;
  try {
    while (pending) {
      const request = pending;
      pending = null;
      try { scope.postMessage(await render(request)); }
      catch { scope.postMessage({ id: request.id, error: "Wallpaper preparation failed" }); }
      finally { request.bitmap.close(); }
    }
  } finally { running = false; }
}
scope.onmessage = ({ data }) => {
  // Collapse rapid slider/resize changes; never build an unbounded work queue.
  if (pending) {
    pending.bitmap.close();
    scope.postMessage({ id: pending.id, error: "Wallpaper preparation superseded" });
  }
  pending = data;
  void drain();
};
