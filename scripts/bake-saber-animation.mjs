// Offline asset generation only. Never starts TermDock or touches its profile.
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir, readdir, copyFile, rename } from "node:fs/promises";
import { resolve, join } from "node:path";
import { spawn } from "node:child_process";

const root = resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const packages = await readdir(join(root, "node_modules/.pnpm"));
const esbuildPackage = packages.find((name) => name.startsWith("esbuild@"));
if (!esbuildPackage) throw new Error("Install workspace build dependencies first");
const { build } = require(join(root, "node_modules/.pnpm", esbuildPackage, "node_modules/esbuild"));
const electron = process.env.SABER_BAKER_ELECTRON || require("electron");
const ffmpeg = process.env.SABER_BAKER_FFMPEG || join(root, "artifacts/media-tools/ffmpeg.exe");
const directory = join(root, "artifacts/saber-prerender", new Date().toISOString().replace(/[:.]/g, "-"));
await mkdir(directory, { recursive: true });
const previewOnly = process.argv.includes("--preview-only");
const previewArtwork = process.env.SABER_BAKER_PREVIEW_ARTWORK;
const raisedCape = !process.argv.includes("--legacy-artwork");
if (previewArtwork && !previewOnly) throw new Error("Alternate artwork is preview-only; product assets are protected");
const fps = 20, seconds = previewOnly ? 6 : 18, frames = fps * seconds;
const assets = join(root, "src/renderer/assets/saber");
const imageUrl = async (name) => {
  const file = name === "saber-idle.png"
    ? previewArtwork || join(assets, raisedCape ? "saber-raised-cape.png" : name)
    : join(assets, name === "saber-eyes-closed.png" && raisedCape ? "saber-raised-eyes-closed.png" : name);
  return "data:image/png;base64," + (await readFile(file)).toString("base64");
};
const renderer = await build({
  stdin: {
    contents: 'import { createSaberClothRenderer } from "./saber-cloth-renderer"; window.createSaberClothRenderer = createSaberClothRenderer;',
    resolveDir: join(root, "src/renderer/components"), loader: "ts"
  },
  bundle: true, write: false, platform: "browser", format: "iife"
});
const html = `<!doctype html><canvas id="actor" width="622" height="979"></canvas><script>
${renderer.outputFiles[0].text}
const load = src => new Promise((resolve,reject) => { const image = new Image(); image.onload=()=>resolve(image); image.onerror=reject; image.src=src; });
window.ready = Promise.all([load(${JSON.stringify(await imageUrl("saber-idle.png"))}), load(${JSON.stringify(await imageUrl("saber-eyes-closed.png"))})]).then(([image, eyes]) => {
  const canvas=document.getElementById('actor');
  const renderer=window.createSaberClothRenderer(canvas,image,eyes${raisedCape ? ",{blade:[1542,484,1541,898],guard:[1553,431],eyeOffset:[6,2.7]}" : ""});
  const output=document.createElement('canvas'); output.width=622; output.height=979;
  const ctx=output.getContext('2d');
  const aura=document.createElement('canvas'); aura.width=622; aura.height=979;
  const glow=aura.getContext('2d');
  const silhouette=document.createElement('canvas'); silhouette.width=622; silhouette.height=979;
  const mask=silhouette.getContext('2d');
  // Match the former 430x940 CSS aura, right aligned and 18px above the feet.
  // CSS lists the top gradient first; paint the same layers back-to-front.
  for (const [rx,ry,cx,cy,middle,inner,outer] of [
    [.36,.24,.44,.79,.55,.27,.09],
    [.35,.30,.50,.47,.55,.30,.12],
    [.25,.19,.48,.16,.45,.38,.15]
  ]) {
    glow.save(); glow.translate(192+430*cx,21+940*cy); glow.scale(430*rx,940*ry);
    const gradient=glow.createRadialGradient(0,0,0,0,0,1);
    gradient.addColorStop(0,'rgba(255,255,255,'+inner+')');
    gradient.addColorStop(middle,'rgba(255,255,255,'+outer+')');
    gradient.addColorStop(1,'rgba(255,255,255,0)');
    glow.fillStyle=gradient; glow.fillRect(-1,-1,2,2); glow.restore();
  }
  window.frame = seconds => {
    renderer.draw(seconds/6);
    const breath=.5-.5*Math.cos(seconds/6*Math.PI*2);
    // Bake a fresh glow from this exact moving frame. It follows every cape
    // edge instead of leaving a fixed white silhouette behind the cloth.
    mask.clearRect(0,0,622,979);
    mask.globalCompositeOperation='source-over'; mask.drawImage(canvas,0,0);
    mask.globalCompositeOperation='source-in';
    mask.fillStyle='rgb(235,245,255)'; mask.fillRect(0,0,622,979);
    mask.globalCompositeOperation='source-over';
    ctx.clearRect(0,0,622,979);
    ctx.globalAlpha=.56-.06*Math.cos(seconds/6*Math.PI*2);
    ctx.drawImage(aura,0,0);
    ctx.globalAlpha=.12+.22*breath; ctx.filter='blur(16px)';
    ctx.drawImage(silhouette,0,0);
    ctx.globalAlpha=.18+.30*breath; ctx.filter='blur(5px)';
    ctx.drawImage(silhouette,0,0);
    ctx.filter='none'; ctx.globalAlpha=1; ctx.drawImage(canvas,0,0);
    return output.toDataURL('image/png').split(',')[1];
  };
});
</script>`;
await writeFile(join(directory, "bake.html"), html);
await writeFile(join(directory, "bake.cjs"), `
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
app.setPath('userData', path.join(__dirname, 'profile'));
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.whenReady().then(async () => {
  const win = new BrowserWindow({show:false, width:640, height:1000, webPreferences:{backgroundThrottling:false, contextIsolation:true, nodeIntegration:false}});
  try {
    await win.loadFile(path.join(__dirname,'bake.html'));
    await win.webContents.executeJavaScript('window.ready');
    for(let i=0;i<${frames};i++) {
      const png=await win.webContents.executeJavaScript('window.frame('+i/${fps}+')');
      await fs.writeFile(path.join(__dirname,'frame-'+String(i).padStart(4,'0')+'.png'),Buffer.from(png,'base64'));
      if(i%60===0) console.log('Baked '+i+' / ${frames} frames');
    }
    win.destroy(); app.exit(0);
  } catch(error) {console.error(error); win.destroy(); app.exit(1);}
});
`);
const run = (command, args, env = process.env) => new Promise((resolve, reject) => {
  const child = spawn(command, args, { cwd: root, env, windowsHide: true, stdio: "inherit" });
  child.once("error", reject);
  child.once("exit", (code) => code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`)));
});
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
await run(electron, [join(directory, "bake.cjs")], env);
if (previewOnly) {
  // GIF has only binary alpha: composite a dark preview plate to retain soft
  // lighting. This plate is never included in the transparent product video.
  const preview = join(directory, "saber-material-lighting-preview.gif");
  await run(ffmpeg, ["-hide_banner", "-loglevel", "warning", "-y", "-framerate", String(fps),
    "-i", join(directory, "frame-%04d.png"), "-filter_complex",
    `color=c=0x081328:s=622x980:r=${fps}:d=${seconds}[bg];[bg][0:v]overlay=shortest=1:format=auto,scale=480:-2:flags=lanczos,split[x][y];[x]palettegen=stats_mode=full[p];[y][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle`,
    "-threads", "2", "-loop", "0", preview]);
  console.log("Prepared GIF preview (product assets unchanged):", preview);
  process.exit(0);
}
const output = join(assets, "saber-idle-loop.webm");
const encoded = join(directory, "saber-idle-loop.webm");
await run(ffmpeg, ["-hide_banner", "-loglevel", "warning", "-y", "-framerate", String(fps), "-i", join(directory, "frame-%04d.png"),
  "-vf", "pad=622:980:0:0:color=black@0", "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p",
  "-b:v", "0", "-crf", "20", "-auto-alt-ref", "0", "-row-mt", "1", "-threads", "2", "-an", encoded]);
// Replace the shipped asset only after a complete, successful encode.
await copyFile(encoded, output + ".tmp");
await rename(output + ".tmp", output);
const poster = join(assets, "saber-idle-poster.png");
await copyFile(join(directory, "frame-0000.png"), poster + ".tmp");
await rename(poster + ".tmp", poster);
await writeFile(join(assets, "saber-idle-loop.json"), JSON.stringify({
  fps, seconds, frames, width: 622, height: 980, artworkHeight: 979,
  format: "VP9 alpha", source: raisedCape ? "saber-raised-cape.png" : "saber-idle.png", generator: "scripts/bake-saber-animation.mjs",
  eyes: raisedCape ? { source: "saber-raised-eyes-closed.png", offset: [6, 2.7] } : { source: "saber-eyes-closed.png", offset: [0, 0] },
  aura: { color: "white", periodSeconds: 6, opacityMin: 0.5, opacityMax: 0.62, baked: true },
  wholeFigureRadiance: { baked: true, followsCurrentFrame: true, haloBlurPx: [5, 16], materialLight: "silver armor only", materialLightMin: 0.035, materialLightMax: 0.155 },
  materialLighting: ["silver armor sweep", "sword flow and guard glint", "cape gold embroidery breathing", "hair highlight sweep"],
  clothMotion: { windPeriodSeconds: 6, layers: ["outer cape", "front skirt", "underskirt", "rear cape between shins", "hanging cape under supported arm"], pinnedArmor: ["collar", "chest", "waist plates", "both legs", "supported forearm and hand"] },
  poster: "saber-idle-poster.png",
  note: "18-second pre-rendered loop with soft white breathing backlight; original 6-second cloth/sword motion, blinks at 2.8, 8 and 12.1 seconds. One transparent padding row."
}, null, 2) + "\n");
console.log("Prepared transparent animation:", output);
