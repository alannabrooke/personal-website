/**
 * Mesh Gradient engine. One fragment shader blends five colour points with normalised
 * Gaussian weights after warping the plane with two layers of value noise. The points
 * are moved on the CPU (smooth 1D noise) so the CSS export can use the same positions.
 * Also here: the OKLCH palette shuffle, the CSS approximation and the off-screen export.
 */
export type Look = { colors: readonly string[]; warp: number; softness: number; grain: number };

const VERTEX = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 u_res;
uniform float u_time, u_warp, u_soft, u_grain, u_px;
uniform vec3 u_col[5];
uniform vec2 u_pt[5];

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  uv.y = 1.0 - uv.y;
  // Work in units of the short side so circles stay round at any aspect ratio.
  vec2 aspect = u_res / min(u_res.x, u_res.y);
  vec2 p = (uv - 0.5) * aspect;
  float t = u_time * 0.07;
  p += u_warp * (vec2(noise(p * 1.4 + vec2(0.0, t)), noise(p * 1.4 + vec2(5.2, 1.3 - t))) - 0.5);
  p += u_warp * 0.5 * (vec2(noise(p * 2.6 + vec2(t, 3.1)), noise(p * 2.6 + vec2(8.3, -t))) - 0.5);

  float d[5];
  float nearest = 1.0e9;
  for (int i = 0; i < 5; i++) {
    vec2 v = p - (u_pt[i] - 0.5) * aspect;
    d[i] = dot(v, v);
    nearest = min(nearest, d[i]);
  }
  // Subtracting the nearest distance keeps one weight at 1, so the sum never underflows.
  vec3 colour = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 5; i++) {
    float w = exp(-(d[i] - nearest) / u_soft);
    colour += u_col[i] * w;
    total += w;
  }
  colour = pow(colour / total, vec3(1.0 / 2.2));
  float g = hash(floor(gl_FragCoord.xy / u_px) + mod(floor(u_time * 30.0), 64.0) * vec2(37.0, 17.0)) - 0.5;
  gl_FragColor = vec4(colour + g * u_grain, 1.0);
}`;

const rand = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Smooth 1D value noise in 0..1. */
const noise1 = (x: number) => {
  const i = Math.floor(x);
  const f = x - i;
  const a = rand(i);
  return a + (rand(i + 1) - a) * f * f * f * (f * (f * 6 - 15) + 10);
};

/** Writes the five points (x, y in 0..1 from the top left, sometimes a little outside) into `out`. */
export function pointsAt(time: number, out: Float32Array) {
  const t = time * 0.11;
  for (let i = 0; i < 10; i++) {
    const wander = (noise1(t + i * 17.37) * 2 + noise1(t * 1.9 + i * 5.13 + 40)) / 3;
    out[i] = 0.5 + (wander - 0.5) * 1.5;
  }
}

const channel = (hex: string, index: number) => parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255 || 0;

export type Renderer = {
  setLook: (look: Look) => void;
  /** Draws at the canvas's current size. `grainPx` is the size of one grain in pixels. */
  draw: (time: number, grainPx: number) => void;
  destroy: () => void;
};

// The context is given up a tick after destroy(): React's development double mount asks
// for the same canvas again at once, and a lost context would never come back.
const dying = new WeakMap<HTMLCanvasElement, number>();

export function createRenderer(canvas: HTMLCanvasElement): Renderer | null {
  window.clearTimeout(dying.get(canvas));
  dying.delete(canvas);
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;

  const colours = new Float32Array(15);
  const points = new Float32Array(10);
  let warp = 0;
  let soft = 0.1;
  let grain = 0;
  let lastTime = 0;
  let lastGrainPx = 1;
  let uniform: Record<string, WebGLUniformLocation | null> | null = null;

  const build = () => {
    uniform = null;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type);
      if (!shader) return false;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "a");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    // One triangle that covers the whole clip space.
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    uniform = {};
    for (const name of ["u_res", "u_time", "u_warp", "u_soft", "u_grain", "u_px", "u_col", "u_pt"]) {
      uniform[name] = gl.getUniformLocation(program, name);
    }
    return true;
  };
  if (!build()) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return null;
  }

  const draw = (time: number, grainPx: number) => {
    lastTime = time;
    lastGrainPx = grainPx;
    if (!uniform || gl.isContextLost()) return;
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    pointsAt(time, points);
    gl.viewport(0, 0, width, height);
    gl.uniform2f(uniform.u_res, width, height);
    gl.uniform1f(uniform.u_time, time);
    gl.uniform1f(uniform.u_warp, warp);
    gl.uniform1f(uniform.u_soft, soft);
    gl.uniform1f(uniform.u_grain, grain);
    gl.uniform1f(uniform.u_px, grainPx);
    gl.uniform3fv(uniform.u_col, colours);
    gl.uniform2fv(uniform.u_pt, points);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const lost = (event: Event) => {
    event.preventDefault();
    uniform = null;
  };
  const restored = () => {
    if (build()) draw(lastTime, lastGrainPx);
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);

  return {
    setLook(look) {
      // Colours are blended in linear light, which keeps the midpoints bright.
      for (let i = 0; i < 15; i++) colours[i] = Math.pow(channel(look.colors[Math.floor(i / 3)] ?? "#000000", i % 3), 2.2);
      warp = look.warp * 0.7;
      const spread = 0.12 + look.softness * 0.5;
      soft = spread * spread;
      // A trace of grain always stays on: it hides banding in smooth areas.
      grain = look.grain * 0.16 + 1 / 255;
    },
    draw,
    destroy() {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      dying.set(canvas, window.setTimeout(() => gl.getExtension("WEBGL_lose_context")?.loseContext(), 0));
    },
  };
}

/** Renders one frame at an exact pixel size on a throwaway context and returns it as a 2D canvas. */
export function renderStill(look: Look, time: number, width: number, height: number): HTMLCanvasElement | null {
  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  const renderer = createRenderer(source);
  const output = document.createElement("canvas");
  output.width = width;
  output.height = height;
  const context = output.getContext("2d");
  if (!renderer || !context) {
    renderer?.destroy();
    return null;
  }
  renderer.setLook(look);
  // Grain grows with the picture so a 4K export does not look cleaner than the preview.
  renderer.draw(time, Math.max(1, Math.round(Math.min(width, height) / 1080)));
  // Copied in the same task, before the browser may clear the WebGL drawing buffer.
  context.drawImage(source, 0, 0, width, height);
  renderer.destroy();
  return output;
}

/** A static CSS stand-in: one soft radial gradient per point over the average colour. */
export function cssParts(look: Look, time: number) {
  const points = new Float32Array(10);
  pointsAt(time, points);
  const mean = [0, 1, 2].map((index) => {
    const linear = look.colors.reduce((sum, hex) => sum + Math.pow(channel(hex, index), 2.2), 0) / look.colors.length;
    return Math.round(Math.pow(linear, 1 / 2.2) * 255).toString(16).padStart(2, "0");
  });
  const reach = Math.round(34 + look.softness * 44);
  const layers = look.colors.map((hex, i) => {
    const at = `${Math.round(points[i * 2] * 100)}% ${Math.round(points[i * 2 + 1] * 100)}%`;
    return `radial-gradient(circle at ${at}, ${hex} 0%, ${hex}00 ${reach}%)`;
  });
  return { backgroundColor: `#${mean.join("")}`, backgroundImage: layers.join(", ") };
}

export function toCss(look: Look, time: number) {
  const { backgroundColor, backgroundImage } = cssParts(look, time);
  return `background-color: ${backgroundColor};\nbackground-image:\n  ${backgroundImage.replaceAll("), ", "),\n  ")};`;
}

/** OKLCH to an sRGB hex, lowering chroma until the colour fits the gamut. */
function oklch(lightness: number, chroma: number, hue: number) {
  const angle = (hue * Math.PI) / 180;
  for (let c = chroma; ; c *= 0.94) {
    const a = c * Math.cos(angle);
    const b = c * Math.sin(angle);
    const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    if (c > 0.004 && rgb.some((v) => v < -0.0005 || v > 1.0005)) continue;
    return "#" + rgb.map((v) => {
      const x = Math.min(1, Math.max(0, v));
      const encoded = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
      return Math.round(encoded * 255).toString(16).padStart(2, "0");
    }).join("");
  }
}

const SCHEMES = {
  analogous: [-40, -20, 0, 20, 40],
  "split complementary": [0, 14, 150, 210, -14],
  triad: [0, 120, 240, 16, 136],
} as const;
const LIGHTNESS = [0.9, 0.79, 0.67, 0.53, 0.36];

/** Five colours on one harmony, spread from light to dark so the mesh has depth. */
export function shufflePalette(): { scheme: string; colors: string[] } {
  const names = Object.keys(SCHEMES) as (keyof typeof SCHEMES)[];
  const scheme = names[Math.floor(Math.random() * names.length)];
  const base = Math.random() * 360;
  const turn = Math.floor(Math.random() * 5);
  const colors = SCHEMES[scheme].map((offset, i) => {
    const lightness = LIGHTNESS[(i + turn) % 5];
    const chroma = (0.09 + Math.random() * 0.11) * (lightness > 0.85 ? 0.6 : 1);
    return oklch(lightness, chroma, base + offset);
  });
  return { scheme, colors };
}
