// The accepted six-second cloth GIF uses these same source-space masks and waves.
// Render the transparent artwork directly, without baking in the GIF's navy plate.
const artworkWidth = 1606;
const artworkHeight = 979;
const cropLeft = 984;
export const saberClothCanvasWidth = artworkWidth - cropLeft;
export const saberClothCanvasHeight = artworkHeight;

// Uneven gaps (4.1–6.8 seconds), with a quick double blink once per long cycle.
// This uses the paused animation clock, with no extra timer or state reset.
function eyelidClosure(seconds: number): number {
  const clock = seconds % 27.3;
  const smooth = (value: number) => {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  };
  const blink = (age: number) => age < 0 || age >= .28 ? 0
    : age < .095 ? smooth(age / .095)
    : age < .14 ? 1
    : 1 - smooth((age - .14) / .14);
  return Math.max(...[2.8, 8, 12.1, 18.5, 18.9, 23.3].map(start => blink(clock - start)));
}

const vertexSource = `
  precision highp float;
  attribute vec2 aPosition;
  varying highp vec2 vUv;
  uniform float uPhase;
  uniform float uRelax;
  void main() {
    vec2 source = aPosition;
    vec2 p = source;
    vUv = source / vec2(1606.0, 979.0);
    float center = smoothstep(1300.0,1355.0,source.x)*(1.0-smoothstep(1480.0,1520.0,source.x));
    float shoulder = smoothstep(155.0,210.0,source.y)*(1.0-smoothstep(300.0,490.0,source.y));
    p.y += 5.0*uRelax*center*shoulder;
    // End the head's idle offset above the neck/collar, not through the armor.
    float head = (1.0-smoothstep(112.0,124.0,source.y))*smoothstep(1290.0,1325.0,source.x);
    p = mix(p,source+vec2(0.0,4.0*uRelax),head);
    float support = (1.0-smoothstep(1290.0,1340.0,source.x))*(1.0-smoothstep(300.0,365.0,source.y));
    float sword = smoothstep(1475.0,1510.0,source.x)*smoothstep(260.0,310.0,source.y);
    p = mix(p,source,max(support,sword));

    float legMask = smoothstep(1220.0,1250.0,source.x)*(1.0-smoothstep(1345.0,1370.0,source.x))*smoothstep(605.0,635.0,source.y);
    float freeCape = (1.0-smoothstep(1215.0,1300.0,source.x))*smoothstep(450.0,625.0,source.y)*(1.0-legMask);
    float wave = sin(uPhase-source.y*.011)+.27*sin(2.0*uPhase-source.y*.018);
    p.x += 19.0*wave*freeCape;
    p.y -= 7.0*(.5+.5*sin(uPhase-source.y*.012))*freeCape*smoothstep(650.0,900.0,source.y);

    float skirt = smoothstep(1350.0,1380.0,source.x)*(1.0-smoothstep(1435.0,1465.0,source.x))*smoothstep(390.0,550.0,source.y)*(1.0-smoothstep(675.0,705.0,source.y));
    p.x += 5.5*sin(2.0*uPhase-source.y*.021)*skirt;
    p.y += 3.2*sin(2.0*uPhase-source.x*.018)*skirt;
    float ribbon = smoothstep(1455.0,1495.0,source.x)*(1.0-smoothstep(1545.0,1570.0,source.x))*smoothstep(115.0,145.0,source.y)*(1.0-smoothstep(195.0,215.0,source.y));
    p.x += 6.0*sin(2.0*uPhase-source.x*.025)*ribbon;
    p.y += 4.5*sin(2.0*uPhase-source.x*.025+.7)*ribbon;

    // Keep roots, braid and face pinned; only exposed fringe tips, side locks
    // and the free ahoge bend with the same wind that moves the cape.
    float facePin = smoothstep(1340.0,1347.0,source.x)*(1.0-smoothstep(1384.0,1392.0,source.x))
      *smoothstep(65.0,78.0,source.y)*(1.0-smoothstep(132.0,142.0,source.y));
    float leftLock = smoothstep(1298.0,1311.0,source.x)*(1.0-smoothstep(1337.0,1349.0,source.x))
      *smoothstep(102.0,145.0,source.y)*(1.0-smoothstep(181.0,194.0,source.y));
    float rightLock = smoothstep(1385.0,1391.0,source.x)*(1.0-smoothstep(1406.0,1416.0,source.x))
      *smoothstep(96.0,112.0,source.y)*(1.0-smoothstep(116.0,126.0,source.y));
    float fringe = smoothstep(1321.0,1328.0,source.x)*(1.0-smoothstep(1340.0,1347.0,source.x))
      *smoothstep(65.0,88.0,source.y)*(1.0-smoothstep(112.0,122.0,source.y));
    float ahoge = smoothstep(1285.0,1300.0,source.x)*(1.0-smoothstep(1345.0,1364.0,source.x))
      *(1.0-smoothstep(36.0,53.0,source.y));
    float locks = max(leftLock,rightLock)*(1.0-facePin);
    float hairWave = sin(uPhase-source.y*.045)+.24*sin(2.0*uPhase-source.y*.07);
    p.x += 4.5*hairWave*locks+2.8*hairWave*fringe*(1.0-facePin)+3.0*sin(uPhase+source.y*.05)*ahoge;
    p.y += 1.8*sin(uPhase-source.y*.03)*locks+2.4*sin(uPhase+source.x*.06)*ahoge;

    // Source head crop places the black neck rim at y~137 and the silver
    // gorget at y~146-170. Apply rigid masks LAST so neither shoulder idle
    // motion nor a neighboring hair mask can deform the collar/plate seam.
    // Feathering sits outside the metal, with margin for mesh interpolation.
    float collarPin = smoothstep(1368.0,1376.0,source.x)*(1.0-smoothstep(1438.0,1446.0,source.x))
      *smoothstep(124.0,130.0,source.y)*(1.0-smoothstep(180.0,188.0,source.y));
    float chestPin = smoothstep(1342.0,1352.0,source.x)*(1.0-smoothstep(1450.0,1462.0,source.x))
      *smoothstep(160.0,170.0,source.y)*(1.0-smoothstep(278.0,290.0,source.y));
    // Both greaves and feet must stay rigid AFTER every cloth displacement.
    // The old early boot reset was overwritten by cape/skirt waves below it,
    // and started beneath the exposed tops of the shins. These padded tapered
    // bands cover each leg from beneath the hem through the toes, with their
    // feather outside the metal to allow for neighboring mesh interpolation.
    float shinProgress = clamp((source.y-635.0)/255.0,0.0,1.0);
    float legHeight = smoothstep(620.0,632.0,source.y)*(1.0-smoothstep(888.0,902.0,source.y));
    float leftLegEdge = mix(1260.0,1230.0,shinProgress);
    float leftLegInner = mix(1360.0,1325.0,shinProgress);
    float leftLegPin = smoothstep(leftLegEdge-12.0,leftLegEdge,source.x)
      *(1.0-smoothstep(leftLegInner,leftLegInner+12.0,source.x))*legHeight;
    float rightLegInner = mix(1385.0,1395.0,shinProgress);
    float rightLegEdge = mix(1490.0,1530.0,shinProgress);
    float rightLegPin = smoothstep(rightLegInner-12.0,rightLegInner,source.x)
      *(1.0-smoothstep(rightLegEdge,rightLegEdge+12.0,source.x))*legHeight;
    p = mix(p,source,max(max(collarPin,chestPin),max(leftLegPin,rightLegPin)));
    gl_Position = vec4((p.x-984.0)/622.0*2.0-1.0,1.0-p.y/979.0*2.0,0.0,1.0);
  }
`;

const fragmentSource = `
  precision highp float;
  varying highp vec2 vUv;
  uniform sampler2D uArtwork;
  uniform sampler2D uClosedEyes;
  uniform mediump float uBlink;
  uniform mediump float uSwordPhase;

  void main() {
    vec4 artwork = texture2D(uArtwork,vUv);
    vec2 source = vUv * vec2(1606.0,979.0);
    if(uBlink > 0.0 && source.x > 1343.0 && source.x < 1392.0 && source.y > 75.0 && source.y < 110.0) {
      vec2 eye = source-vec2(1376.0,87.7);
      eye = vec2(eye.x*.95-eye.y*.31,eye.x*.31+eye.y*.95);
      float nearEye = 1.0-smoothstep(.72,1.0,length(eye/vec2(13.0,9.0)));
      float farEye = 1.0-smoothstep(.68,1.0,length((source-vec2(1351.2,100.2))/vec2(5.2,8.0)));
      vec2 closedUv = (source-vec2(1270.0,0.0))/320.0;
      vec4 closed = texture2D(uClosedEyes,closedUv);
      artwork.rgb = mix(artwork.rgb,closed.rgb*artwork.a,max(nearEye,farEye)*uBlink);
    }
    // Sword effects remain inside the actor crop, clear of the terminal. Use
    // source coordinates so the glow shares the sword's scale and anchor.
    if(source.x < 1485.0 || source.x > 1585.0 || source.y < 400.0 || source.y > 910.0) {
      gl_FragColor = artwork;
      return;
    }
    float t = uSwordPhase / 6.2831853;
    float pulse = .5-.5*cos(uSwordPhase);
    float along = clamp((source.y-480.0)/398.0,0.0,1.0);
    float bladeX = mix(1529.0,1528.0,along);
    float dx = source.x-bladeX;
    float bladeMask = smoothstep(474.0,488.0,source.y)*(1.0-smoothstep(872.0,885.0,source.y));
    float halo = exp(-.5*dx*dx/256.0)*bladeMask*(.10+.09*pulse);

    // Two upward sweeps per six-second cloth loop, with soft fades at each end.
    float sweep = fract(t*2.0);
    float headY = mix(875.0,485.0,sweep);
    float distanceY = source.y-headY;
    float fade = smoothstep(0.0,.08,sweep)*(1.0-smoothstep(.88,1.0,sweep));
    float flowing = exp(-.5*distanceY*distanceY/1296.0)*exp(-.5*dx*dx/25.0)*bladeMask*fade*.90;
    float trailing = exp(-.5*(distanceY-48.0)*(distanceY-48.0)/1600.0)
      *exp(-.5*dx*dx/64.0)*bladeMask*fade*.28;

    vec2 tip = source-vec2(1528.0,878.0);
    float tipGlow = exp(-.5*(tip.x*tip.x/256.0+tip.y*tip.y/324.0))*(.23+.20*pulse);
    float groundGlow = exp(-.5*(tip.x*tip.x/1296.0+tip.y*tip.y/49.0))*(.08+.10*pulse);
    vec2 guard = source-vec2(1537.0,421.0);
    float glint = (exp(-.5*(guard.x*guard.x+guard.y*guard.y/49.0))
      +exp(-.5*(guard.x*guard.x/100.0+guard.y*guard.y)))*pow(pulse,6.0)*.28;

    float light = clamp(halo+flowing+trailing+tipGlow+groundGlow+glint,0.0,.94);
    vec3 gold = mix(vec3(1.0,.72,.25),vec3(1.0,.96,.76),clamp(flowing*1.6+glint,0.0,1.0));
    // Premultiplied source-over emission preserves transparency at the edges.
    gl_FragColor = vec4(gold*light+artwork.rgb*(1.0-light),light+artwork.a*(1.0-light));
  }
`;

export interface SaberClothRenderer {
  draw: (progress: number) => void;
  dispose: () => void;
}

export function createSaberClothRenderer(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  closedEyes: HTMLImageElement | null = null
): SaberClothRenderer {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    // The texture already has a soft alpha silhouette; this 2D layer needs no
    // multisample, depth or stencil buffers competing with xterm's WebGL view.
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    powerPreference: "low-power"
  });
  if (!gl) throw new Error("Saber cloth renderer unavailable");
  const shaders: WebGLShader[] = [];
  const buffers: WebGLBuffer[] = [];
  let program: WebGLProgram | null = null;
  let texture: WebGLTexture | null = null;
  let closedEyesTexture: WebGLTexture | null = null;
  let blinkAvailable = false;
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    buffers.forEach((buffer) => gl.deleteBuffer(buffer));
    shaders.forEach((shader) => gl.deleteShader(shader));
    gl.deleteTexture(texture);
    gl.deleteTexture(closedEyesTexture);
    gl.deleteProgram(program);
  };
  try {
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("Saber shader unavailable");
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error("Saber shader compilation failed");
      }
      return shader;
    };
    program = gl.createProgram();
    if (!program) throw new Error("Saber program unavailable");
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error("Saber program linking failed");
    }
    gl.useProgram(program);
    const columns = 96;
    const rows = 150;
    const vertices: number[] = [];
    const indices: number[] = [];
    for (let y = 0; y <= rows; y += 1) {
      for (let x = 0; x <= columns; x += 1) {
        vertices.push(cropLeft + saberClothCanvasWidth * x / columns, 940 * y / rows);
      }
    }
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        const a = y * (columns + 1) + x;
        const b = a + 1;
        const c = a + columns + 1;
        indices.push(a, c, b, b, c, c + 1);
      }
    }
    const bindBuffer = (target: number, data: Float32Array | Uint16Array) => {
      const buffer = gl.createBuffer();
      if (!buffer) throw new Error("Saber mesh unavailable");
      buffers.push(buffer);
      gl.bindBuffer(target, buffer);
      gl.bufferData(target, data, gl.STATIC_DRAW);
    };
    bindBuffer(gl.ARRAY_BUFFER, new Float32Array(vertices));
    bindBuffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices));
    const position = gl.getAttribLocation(program, "aPosition");
    if (position < 0) throw new Error("Saber mesh position unavailable");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    texture = gl.createTexture();
    if (!texture) throw new Error("Saber artwork texture unavailable");
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (gl.getError() !== gl.NO_ERROR) throw new Error("Saber texture upload failed");
    gl.uniform1i(gl.getUniformLocation(program, "uArtwork"), 0);
    closedEyesTexture = gl.createTexture();
    if (!closedEyesTexture) throw new Error("Saber eye texture unavailable");
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, closedEyesTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (closedEyes) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, closedEyes);
      blinkAvailable = gl.getError() === gl.NO_ERROR;
    }
    if (!blinkAvailable) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }
    gl.uniform1i(gl.getUniformLocation(program, "uClosedEyes"), 1);
    const phase = gl.getUniformLocation(program, "uPhase");
    const relax = gl.getUniformLocation(program, "uRelax");
    const swordPhase = gl.getUniformLocation(program, "uSwordPhase");
    const blink = gl.getUniformLocation(program, "uBlink");
    if (phase === null || relax === null || swordPhase === null || blink === null) throw new Error("Saber motion uniforms unavailable");
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return {
      draw(progress) {
        if (disposed || gl.isContextLost()) throw new Error("Saber context unavailable");
        const angle = (progress % 1) * Math.PI * 2;
        gl.uniform1f(phase, angle);
        gl.uniform1f(swordPhase, angle);
        gl.uniform1f(blink, blinkAvailable ? eyelidClosure(progress * 6) : 0);
        gl.uniform1f(relax, .28 * (.5 - .5 * Math.cos(angle)));
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      },
      dispose
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
