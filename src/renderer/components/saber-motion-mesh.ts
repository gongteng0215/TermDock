// Preserve the accepted 96x150 topology and all source-space armor masks.
// Displacement is a linear combination of sin/cos at phase and twice phase,
// plus the existing relax uniform and a fixed cape offset. Compute coefficients
// once, instead of recomputing every smoothstep/trig mask for every GPU vertex.
export const SABER_VERTEX_STRIDE = 12;
interface MotionMesh { vertices: Float32Array; indices: Uint16Array }
let cached: MotionMesh | null = null;

function smooth(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
function wave(coefficients: Float64Array, harmonic: 0 | 2, amplitude: number, offset: number): void {
  coefficients[harmonic] += amplitude * Math.cos(offset);
  coefficients[harmonic + 1] += amplitude * Math.sin(offset);
}

export function getSaberMotionMesh(): MotionMesh {
  if (cached) return cached;
  const columns = 96, rows = 150;
  const vertices = new Float32Array((columns + 1) * (rows + 1) * SABER_VERTEX_STRIDE);
  const indices = new Uint16Array(columns * rows * 6);
  const wx = new Float64Array(4), wy = new Float64Array(4);
  let cursor = 0;
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const x = 984 + 622 * column / columns;
      const y = 940 * row / rows;
      wx.fill(0); wy.fill(0);
      const center = smooth(1300, 1355, x) * (1 - smooth(1480, 1520, x));
      const shoulder = smooth(155, 210, y) * (1 - smooth(300, 490, y));
      const head = (1 - smooth(112, 124, y)) * smooth(1290, 1325, x);
      const support = (1 - smooth(1290, 1340, x)) * (1 - smooth(300, 365, y));
      const sword = smooth(1475, 1510, x) * smooth(260, 310, y);
      const relaxY = (5 * center * shoulder * (1 - head) + 4 * head) * (1 - Math.max(support, sword));
      const legMask = smooth(1220, 1250, x) * (1 - smooth(1345, 1370, x)) * smooth(605, 635, y);
      const cape = (1 - smooth(1215, 1300, x)) * smooth(450, 625, y) * (1 - legMask);
      wave(wx, 0, 19 * cape, -y * .011);
      wave(wx, 2, 19 * .27 * cape, -y * .018);
      const capeY = -3.5 * cape * smooth(650, 900, y);
      wave(wy, 0, capeY, -y * .012);
      const skirt = smooth(1350, 1380, x) * (1 - smooth(1435, 1465, x)) *
        smooth(390, 550, y) * (1 - smooth(675, 705, y));
      // Front, underskirt and rear cloth share the cape's six-second wind.
      // The former front-only three-second wave left the rear layer rigid.
      const clothPhase = -y * .011;
      // Hanging cloth under the supported arm was outside the old skirt/cape
      // masks. Anchor its upper seam, then grow the wind toward the lower folds.
      const hangingDepth = Math.max(0, Math.min(1, (y - 280) / 300));
      const hangingLeft = 1250 - 42 * hangingDepth;
      const hangingRight = 1345 - 35 * hangingDepth;
      const hangingCloth = smooth(hangingLeft - 8, hangingLeft + 6, x) *
        (1 - smooth(hangingRight - 10, hangingRight + 8, x)) *
        smooth(300, 365, y) * (1 - smooth(530, 620, y));
      const hangingAmplitude = 9 * hangingCloth * smooth(300, 490, y);
      wave(wx, 0, hangingAmplitude, clothPhase);
      wave(wx, 2, .20 * hangingAmplitude, -y * .018);
      wave(wy, 0, .17 * hangingAmplitude, clothPhase + .35);
      wave(wx, 0, 5.5 * skirt, clothPhase);
      wave(wx, 2, 1.2 * skirt, -y * .018);
      wave(wy, 0, 1.8 * skirt, clothPhase + .35);
      const underskirt = smooth(1290, 1320, x) * (1 - smooth(1500, 1530, x)) *
        smooth(555, 590, y) * (1 - smooth(685, 715, y));
      wave(wx, 0, 3.5 * underskirt, clothPhase + .12);
      wave(wy, 0, 1.2 * underskirt, clothPhase + .40);
      // Visible blue rear cape between the shins. Feather both ends; the leg
      // pins below still win wherever this region overlaps either armor edge.
      const rearCloth = smooth(1308, 1325, x) * (1 - smooth(1395, 1410, x)) *
        smooth(675, 710, y) * (1 - smooth(858, 882, y));
      wave(wx, 0, 6.0 * rearCloth, clothPhase + .18);
      wave(wx, 2, 1.1 * rearCloth, -y * .018 + .18);
      wave(wy, 0, 1.4 * rearCloth, clothPhase + .45);
      const ribbon = smooth(1455, 1495, x) * (1 - smooth(1545, 1570, x)) *
        smooth(115, 145, y) * (1 - smooth(195, 215, y));
      wave(wx, 2, 6 * ribbon, -x * .025);
      wave(wy, 2, 4.5 * ribbon, -x * .025 + .7);
      const facePin = smooth(1340, 1347, x) * (1 - smooth(1384, 1392, x)) *
        smooth(65, 78, y) * (1 - smooth(132, 142, y));
      const leftLock = smooth(1298, 1311, x) * (1 - smooth(1337, 1349, x)) *
        smooth(102, 145, y) * (1 - smooth(181, 194, y));
      const rightLock = smooth(1385, 1391, x) * (1 - smooth(1406, 1416, x)) *
        smooth(96, 112, y) * (1 - smooth(116, 126, y));
      const fringe = smooth(1321, 1328, x) * (1 - smooth(1340, 1347, x)) *
        smooth(65, 88, y) * (1 - smooth(112, 122, y));
      const ahoge = smooth(1285, 1300, x) * (1 - smooth(1345, 1364, x)) * (1 - smooth(36, 53, y));
      const locks = Math.max(leftLock, rightLock) * (1 - facePin);
      const hairX = 4.5 * locks + 2.8 * fringe * (1 - facePin);
      wave(wx, 0, hairX, -y * .045);
      wave(wx, 2, .24 * hairX, -y * .07);
      wave(wx, 0, 3 * ahoge, y * .05);
      wave(wy, 0, 1.8 * locks, -y * .03);
      wave(wy, 0, 2.4 * ahoge, x * .06);
      const collarPin = smooth(1368, 1376, x) * (1 - smooth(1438, 1446, x)) *
        smooth(124, 130, y) * (1 - smooth(180, 188, y));
      const chestPin = smooth(1342, 1352, x) * (1 - smooth(1450, 1462, x)) *
        smooth(160, 170, y) * (1 - smooth(278, 290, y));
      const shin = Math.max(0, Math.min(1, (y - 635) / 255));
      const legHeight = smooth(620, 632, y) * (1 - smooth(888, 902, y));
      const leftEdge = 1260 + (1230 - 1260) * shin;
      const leftInner = 1360 + (1325 - 1360) * shin;
      const leftPin = smooth(leftEdge - 12, leftEdge, x) * (1 - smooth(leftInner, leftInner + 12, x)) * legHeight;
      const rightInner = 1385 + (1395 - 1385) * shin;
      const rightEdge = 1490 + (1530 - 1490) * shin;
      const rightPin = smooth(rightInner - 12, rightInner, x) * (1 - smooth(rightEdge, rightEdge + 12, x)) * legHeight;
      const waistHeight = Math.max(0, Math.min(1, (y - 280) / 200));
      const waistLeft = 984 + 360 + (282 - 360) * waistHeight;
      const waistRight = 984 + 424 + (365 - 424) * waistHeight;
      // The lowest raised-cape tasset reaches about y=500, past the old y=485
      // cutoff. Pin a full mesh cell beyond each metal edge too: otherwise a
      // triangle straddling the silhouette still bends the plate's lower rim.
      // Keep the feather outside the rigid plate, in the adjoining cloth.
      const waistPin = smooth(waistLeft - 20, waistLeft - 12, x) *
        (1 - smooth(waistRight + 12, waistRight + 20, x)) *
        smooth(278, 290, y) * (1 - smooth(512, 524, y));
      const supportPin = smooth(1180, 1200, x) * (1 - smooth(1315, 1335, x)) *
        smooth(190, 202, y) * (1 - smooth(282, 298, y));
      const movable = 1 - Math.max(collarPin, chestPin, leftPin, rightPin, waistPin, supportPin);
      vertices[cursor++] = x;
      vertices[cursor++] = y;
      vertices[cursor++] = relaxY * movable;
      vertices[cursor++] = capeY * movable;
      for (let i = 0; i < 4; i += 1) vertices[cursor++] = wx[i] * movable;
      for (let i = 0; i < 4; i += 1) vertices[cursor++] = wy[i] * movable;
    }
  }
  cursor = 0;
  for (let y = 0; y < rows; y += 1) for (let x = 0; x < columns; x += 1) {
    const a = y * (columns + 1) + x, b = a + 1, c = a + columns + 1;
    indices[cursor++] = a; indices[cursor++] = c; indices[cursor++] = b;
    indices[cursor++] = b; indices[cursor++] = c; indices[cursor++] = c + 1;
  }
  cached = { vertices, indices };
  return cached;
}
