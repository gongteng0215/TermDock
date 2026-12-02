const chassisArtwork = new URL("../assets/saber/saber-window-chassis.png", import.meta.url).href;
const elbowRestArtwork = new URL("../assets/saber/saber-elbow-rest-source.png", import.meta.url).href;

// Keep only the ornamental chassis. The two even-odd cutouts remove the header
// interior and ALL sample workspace UI. Brand art is a separate proportional crop.
// Keep this clip inline so the sample controls cannot appear before CSS loads.
// Exclude the original flat navy backdrop around the ornament as well; it would
// otherwise hide the wallpaper behind Saber even after the live panes are clear.
const chassisClip = "polygon(evenodd, " +
  ".4% 1.1%, 77.5% 1.1%, 77.5% 5.5%, 78.1% 5.5%, 78.1% 10.7%, 77.2% 10.7%, " +
  "77.2% 87.8%, 100% 87.8%, 100% 94.1%, .4% 94.1%, .4% 1.1%, " +
  "2.24% 2.04%, 75.59% 2.04%, 75.59% 6.95%, 2.24% 6.95%, 2.24% 2.04%, .4% 1.1%, " +
  "1.87% 8.17%, 75.53% 8.17%, 75.53% 89.48%, 1.87% 89.48%, 1.87% 8.17%, .4% 1.1%)";

// The character-free plate lost this gold ledge. Reuse ONLY its source pixels,
// below the original elbow, rather than drawing a replacement support frame.
const elbowRestClip = "polygon(" + [
  [1208, 224], [1218, 232], [1242, 232], [1256, 224],
  [1254, 242], [1248, 247], [1218, 247], [1210, 241]
].map(([x, y]) => `${x / 1606 * 100}% ${y / 979 * 100}%`).join(", ") + ")";
// Only the front lip passes over the cloak. The arm remains above the support.
const elbowRestFrontClip = "polygon(" + [
  [1208.9412, 232], [1255.1111, 232], [1254, 242],
  [1248, 247], [1218, 247], [1210, 241]
].map(([x, y]) => `${x / 1606 * 100}% ${y / 979 * 100}%`).join(", ") + ")";

export function SaberWorkbenchFrame() {
  return (
    <>
      <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute", pointerEvents: "none" }}>
        <defs>
          {/* Tint bright lettering/crest pixels while preserving the navy plate. */}
          <filter id="saber-brand-gold" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
            <feColorMatrix in="SourceGraphic" type="luminanceToAlpha" result="brandLuminance" />
            <feComponentTransfer in="brandLuminance" result="brandLetterMask">
              <feFuncA type="table" tableValues="0 0 0 0 .05 .35 .7 .95 1 1 1" />
            </feComponentTransfer>
            <feFlood floodColor="#dcbf78" result="brandGold" />
            <feComposite in="brandGold" in2="brandLetterMask" operator="in" result="goldLetters" />
            <feComposite in="goldLetters" in2="SourceGraphic" operator="over" />
          </filter>
        </defs>
      </svg>
      <img
        alt=""
        aria-hidden="true"
        className="saber-workbench-frame"
        draggable={false}
        src={chassisArtwork}
        style={{ clipPath: chassisClip }}
      />
      <img
        alt=""
        aria-hidden="true"
        className="saber-workbench-brand"
        draggable={false}
        src={chassisArtwork}
        style={{ clipPath: "inset(2.04% 63% 93.05% 2.24%)", filter: "url(#saber-brand-gold)" }}
      />
      <img
        alt=""
        aria-hidden="true"
        className="saber-workbench-elbow-rest"
        draggable={false}
        src={elbowRestArtwork}
        style={{ clipPath: elbowRestClip }}
      />
      <img
        alt=""
        aria-hidden="true"
        className="saber-workbench-elbow-rest saber-workbench-elbow-rest--front"
        draggable={false}
        src={elbowRestArtwork}
        style={{ clipPath: elbowRestFrontClip }}
      />
    </>
  );
}
