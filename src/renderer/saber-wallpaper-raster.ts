import type { WallpaperRasterRequest, WallpaperRasterResponse } from "./saber-wallpaper-raster.worker";

export interface WallpaperRaster {
  src: string;
  glassSrc: string | null;
  release: () => void;
}
export class SaberWallpaperRasterizer {
  private worker: Worker | null = null;
  private sequence = 0;
  private jobs = new Map<number, { resolve: (value: WallpaperRasterResponse) => void; reject: (error: Error) => void }>();
  private disposed = false;

  private getWorker(): Worker {
    if (this.disposed) throw new Error("Wallpaper rasterizer disposed");
    if (this.worker) return this.worker;
    const worker = new Worker(new URL("./saber-wallpaper-raster.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<WallpaperRasterResponse>) => {
      const job = this.jobs.get(data.id);
      this.jobs.delete(data.id);
      if (data.error) job?.reject(new Error(data.error));
      else job?.resolve(data);
    };
    worker.onerror = () => {
      worker.terminate();
      if (this.worker === worker) this.worker = null;
      for (const job of this.jobs.values()) job.reject(new Error("Wallpaper worker unavailable"));
      this.jobs.clear();
    };
    this.worker = worker;
    return worker;
  }

  async prepare(image: HTMLImageElement, options: Omit<WallpaperRasterRequest, "id" | "bitmap">, signal: AbortSignal): Promise<WallpaperRaster> {
    if (signal.aborted || this.disposed) throw new DOMException("Cancelled", "AbortError");
    if (options.brightness === 100 && options.backgroundBlur === 0 && options.glassBlur === 0) {
      return { src: image.src, glassSrc: null, release: () => {} };
    }
    const bitmap = await createImageBitmap(image);
    if (signal.aborted || this.disposed) { bitmap.close(); throw new DOMException("Cancelled", "AbortError"); }
    let worker: Worker;
    try { worker = this.getWorker(); } catch (error) { bitmap.close(); throw error; }
    const id = ++this.sequence;
    let abort = () => {};
    const result = await new Promise<WallpaperRasterResponse>((resolve, reject) => {
      abort = () => { this.jobs.delete(id); reject(new DOMException("Cancelled", "AbortError")); };
      signal.addEventListener("abort", abort, { once: true });
      this.jobs.set(id, { resolve, reject });
      try { worker.postMessage({ ...options, id, bitmap } satisfies WallpaperRasterRequest, [bitmap]); }
      catch (error) { bitmap.close(); this.jobs.delete(id); reject(error); }
    }).finally(() => signal.removeEventListener("abort", abort));
    if (signal.aborted || (!result.base && !result.original)) throw new DOMException("Cancelled", "AbortError");
    const src = result.base ? URL.createObjectURL(result.base) : image.src;
    const glassSrc = result.glass ? URL.createObjectURL(result.glass) : null;
    const release = () => {
      if (result.base) URL.revokeObjectURL(src);
      if (glassSrc) URL.revokeObjectURL(glassSrc);
    };
    try {
      await Promise.all([src, glassSrc].filter((url): url is string => !!url).map(async (url) => {
        const ready = new Image();
        ready.src = url;
        await ready.decode();
      }));
      if (signal.aborted || this.disposed) throw new DOMException("Cancelled", "AbortError");
      return { src, glassSrc, release };
    } catch (error) { release(); throw error; }
  }

  dispose() {
    this.disposed = true;
    this.worker?.terminate();
    this.worker = null;
    for (const job of this.jobs.values()) job.reject(new DOMException("Cancelled", "AbortError"));
    this.jobs.clear();
  }
}
