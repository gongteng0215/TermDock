// Offline frame baker only (scripts/bake-saber-animation.mjs).
// The workbench plays the generated alpha video and never imports this renderer.
// The accepted six-second cloth GIF uses these same source-space masks and waves.
import { getSaberMotionMesh, SABER_VERTEX_STRIDE } from "./saber-motion-mesh";
// Render the transparent artwork directly, without baking in the GIF's navy plate.
const artworkWidth = 1606;
const artworkHeight = 979;
const cropLeft = 984;
export const saberClothCanvasWidth = artworkWidth - cropLeft;
export const saberClothCanvasHeight = artworkHeight;
let createdRenderers = 0;
let disposedRenderers = 0;
export function getSaberRendererStats() {
  return { created: createdRenderers, disposed: disposedRenderers, live: createdRenderers - disposedRenderers };
}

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
  attribute vec2 aIdle;
  attribute vec4 aWaveX;
  attribute vec4 aWaveY;
  varying highp vec2 vUv;
  uniform vec4 uWave;
  uniform float uRelax;
  void main() {
    vec2 source = aPosition;
    vUv = source / vec2(1606.0, 979.0);
    vec2 p = source + vec2(dot(aWaveX, uWave), dot(aWaveY, uWave) + aIdle.x*uRelax + aIdle.y);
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
  uniform vec4 uBlade;
  uniform vec2 uGuard;
  uniform vec2 uEyeOffset;

  float metalEdge(vec2 p, vec2 a, vec2 b) {
    vec2 edge = b-a;
    vec2 offset = p-a;
    return (edge.x*offset.y-edge.y*offset.x)/length(edge);
  }
  float metalQuad(vec2 p, vec2 a, vec2 b, vec2 c, vec2 d) {
    return smoothstep(0.0,2.0,min(min(metalEdge(p,a,b),metalEdge(p,b,c)),
      min(metalEdge(p,c,d),metalEdge(p,d,a))));
  }

  void main() {
    vec4 artwork = texture2D(uArtwork,vUv);
    vec2 source = vUv * vec2(1606.0,979.0);
    vec2 eyeSource = source-uEyeOffset;
    if(uBlink > 0.0 && eyeSource.x > 1343.0 && eyeSource.x < 1392.0 && eyeSource.y > 75.0 && eyeSource.y < 110.0) {
      vec2 eye = eyeSource-vec2(1376.0,87.7);
      eye = vec2(eye.x*.95-eye.y*.31,eye.x*.31+eye.y*.95);
      float nearEye = 1.0-smoothstep(.72,1.0,length(eye/vec2(13.0,9.0)));
      float farEye = 1.0-smoothstep(.68,1.0,length((eyeSource-vec2(1351.2,100.2))/vec2(5.2,8.0)));
      vec2 closedUv = (source-vec2(1270.0,0.0))/320.0;
      vec4 closed = texture2D(uClosedEyes,closedUv);
      artwork.rgb = mix(artwork.rgb,closed.rgb*artwork.a,max(nearEye,farEye)*uBlink);
    }
    // Offline-only material lighting. Source-space masks follow the existing
    // cloth mesh; only color changes, never armor geometry or face shape.
    float phase = uSwordPhase / 6.2831853;
    float breath = .5-.5*cos(uSwordPhase);
    vec3 color = artwork.rgb / max(artwork.a,.001);
    float opaque = smoothstep(.25,.85,artwork.a);
    float neutral = 1.0-smoothstep(.10,.25,max(color.r,max(color.g,color.b))-min(color.r,min(color.g,color.b)));
    // Conservative insets inside individual silver plates. Broad ellipses also
    // caught neutral-colored fur/underskirt; color alone cannot identify metal.
    vec2 p = source-vec2(984.0,0.0);
    float metalRegion = metalQuad(p,vec2(242,196),vec2(260,189),vec2(280,201),vec2(266,220));
    metalRegion = max(metalRegion,metalQuad(p,vec2(400,185),vec2(442,179),vec2(451,237),vec2(408,252)));
    metalRegion = max(metalRegion,metalQuad(p,vec2(278,218),vec2(295,215),vec2(306,234),vec2(287,242)));
    metalRegion = max(metalRegion,metalQuad(p,vec2(289,237),vec2(310,234),vec2(317,258),vec2(299,256)));
    metalRegion = max(metalRegion,metalQuad(p,vec2(365,302),vec2(392,297),vec2(393,330),vec2(343,331)));
    metalRegion = max(metalRegion,metalQuad(p,vec2(341,349),vec2(388,344),vec2(371,391),vec2(315,397)));
    metalRegion = max(metalRegion,metalQuad(p,vec2(316,414),vec2(367,405),vec2(351,462),vec2(288,468)));
    float metalMask = metalRegion*neutral*opaque;
    float scan = source.x+(source.y-250.0)*.32-mix(1150.0,1580.0,phase);
    float scanFade = pow(sin(phase*3.14159265),2.0);
    float silver = (exp(-.5*scan*scan/324.0)*.23+exp(-.5*scan*scan/2500.0)*.05)*scanFade*metalMask;
    float capeRegion = smoothstep(375.0,410.0,source.y)*(1.0-smoothstep(880.0,920.0,source.y))
      *smoothstep(1030.0,1080.0,source.x)*(1.0-smoothstep(1470.0,1500.0,source.x));
    float goldPixel = smoothstep(.18,.30,color.r-color.b)*smoothstep(.08,.18,color.g-color.b)
      *smoothstep(.06,.14,color.r-color.g)*smoothstep(.35,.58,color.r);
    float embroidery = capeRegion*goldPixel*opaque*(.025+.15*breath);
    float hairRegion = smoothstep(1290.0,1310.0,source.x)*(1.0-smoothstep(1440.0,1460.0,source.x))
      *smoothstep(28.0,38.0,source.y)*(1.0-smoothstep(145.0,165.0,source.y));
    float face = 1.0-smoothstep(.75,1.0,length((source-vec2(1372.0,105.0))/vec2(30.0,44.0)));
    float hairBand = source.y-mix(42.0,157.0,phase);
    float hairLight = hairRegion*(1.0-face)*goldPixel*opaque
      *exp(-.5*hairBand*hairBand/324.0)*scanFade*.13;
    artwork.rgb = min(vec3(artwork.a),artwork.rgb+artwork.a*(
      vec3(.87,.94,1.0)*silver+vec3(1.0,.77,.31)*embroidery+vec3(1.0,.94,.72)*hairLight));
    // Keep cloth/skin colors intact. The full-figure halo is baked behind the
    // moving silhouette, while material radiance only touches silver armor.
    float bodyRadiance = (.035+.12*breath)*metalMask;
    artwork.rgb = mix(artwork.rgb,vec3(.92,.96,1.0)*artwork.a,bodyRadiance);
    // Sword effects remain inside the actor crop, clear of the terminal. Use
    // source coordinates so the glow shares the sword's scale and anchor.
    if(source.x < min(uBlade.x,uBlade.z)-55.0 || source.x > max(uBlade.x,uBlade.z)+55.0 ||
       source.y < uGuard.y-22.0 || source.y > uBlade.w+32.0) {
      gl_FragColor = artwork;
      return;
    }
    float t = uSwordPhase / 6.2831853;
    float pulse = .5-.5*cos(uSwordPhase);
    float along = clamp((source.y-uBlade.y)/(uBlade.w-uBlade.y),0.0,1.0);
    float bladeX = mix(uBlade.x,uBlade.z,along);
    float dx = source.x-bladeX;
    float bladeMask = smoothstep(uBlade.y-6.0,uBlade.y+8.0,source.y)*(1.0-smoothstep(uBlade.w-6.0,uBlade.w+7.0,source.y));
    float halo = exp(-.5*dx*dx/256.0)*bladeMask*(.10+.09*pulse);

    // Two upward sweeps per six-second cloth loop, with soft fades at each end.
    float sweep = fract(t*2.0);
    float headY = mix(uBlade.w-3.0,uBlade.y+5.0,sweep);
    float distanceY = source.y-headY;
    float fade = smoothstep(0.0,.08,sweep)*(1.0-smoothstep(.88,1.0,sweep));
    float bladeSurface = smoothstep(.70,.98,artwork.a);
    float flowing = exp(-.5*distanceY*distanceY/1296.0)*exp(-.5*dx*dx/2.56)*bladeMask*bladeSurface*fade*1.02;
    float trailing = exp(-.5*(distanceY-48.0)*(distanceY-48.0)/1600.0)
      *exp(-.5*dx*dx/9.0)*bladeMask*bladeSurface*fade*.20;

    vec2 tip = source-uBlade.zw;
    float tipGlow = exp(-.5*(tip.x*tip.x/256.0+tip.y*tip.y/324.0))*(.23+.20*pulse);
    float groundGlow = exp(-.5*(tip.x*tip.x/1296.0+tip.y*tip.y/49.0))*(.08+.10*pulse);
    vec2 guard = source-uGuard;
    float glint = (exp(-.5*(guard.x*guard.x+guard.y*guard.y/49.0))
      +exp(-.5*(guard.x*guard.x/100.0+guard.y*guard.y)))*pow(pulse,6.0)*.38;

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
  closedEyes: HTMLImageElement | null = null,
  swordGeometry: { blade: [number, number, number, number]; guard: [number, number]; eyeOffset?: [number, number] } = {
    blade: [1529, 480, 1528, 878], guard: [1537, 421]
  }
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
  createdRenderers += 1;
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
    disposedRenderers += 1;
    // Release a currently-used program too: deleteProgram alone defers its
    // destruction while it remains current in this persistent canvas context.
    if (!gl.isContextLost()) {
      gl.useProgram(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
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
    const { vertices, indices } = getSaberMotionMesh();
    const bindBuffer = (target: number, data: Float32Array | Uint16Array) => {
      const buffer = gl.createBuffer();
      if (!buffer) throw new Error("Saber mesh unavailable");
      buffers.push(buffer);
      gl.bindBuffer(target, buffer);
      gl.bufferData(target, data, gl.STATIC_DRAW);
    };
    bindBuffer(gl.ARRAY_BUFFER, vertices);
    bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    const attributes: Array<[string, number, number]> = [
      ["aPosition", 2, 0], ["aIdle", 2, 2], ["aWaveX", 4, 4], ["aWaveY", 4, 8]
    ];
    for (const [name, size, offset] of attributes) {
      const location = gl.getAttribLocation(program, name);
      if (location < 0) throw new Error("Saber mesh attribute unavailable");
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, SABER_VERTEX_STRIDE * 4, offset * 4);
    }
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
    gl.uniform4f(gl.getUniformLocation(program, "uBlade"), ...swordGeometry.blade);
    gl.uniform2f(gl.getUniformLocation(program, "uGuard"), ...swordGeometry.guard);
    gl.uniform2f(gl.getUniformLocation(program, "uEyeOffset"), ...(swordGeometry.eyeOffset ?? [0, 0]));
    const wave = gl.getUniformLocation(program, "uWave");
    const relax = gl.getUniformLocation(program, "uRelax");
    const swordPhase = gl.getUniformLocation(program, "uSwordPhase");
    const blink = gl.getUniformLocation(program, "uBlink");
    if (wave === null || relax === null || swordPhase === null || blink === null) throw new Error("Saber motion uniforms unavailable");
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return {
      draw(progress) {
        if (disposed || gl.isContextLost()) throw new Error("Saber context unavailable");
        const angle = (progress % 1) * Math.PI * 2;
        gl.uniform4f(wave, Math.sin(angle), Math.cos(angle), Math.sin(2 * angle), Math.cos(2 * angle));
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
