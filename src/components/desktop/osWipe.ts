/**
 * The WebGL part of the Mac <-> Windows switch, drawn over the edge of the
 * expanding reveal circle (see os.ts). Going to Windows it is a ring of chunky,
 * flickering pixels; going to Mac it is a smooth glowing ripple.
 */

const VERTEX = "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }";

const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform vec2 uOrigin;
uniform float uRadius;
uniform float uCell;
uniform float uBand;
uniform float uTick;
uniform vec3 uPalette[4];

float hash(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 cell = floor(px / uCell);
  float d = distance((cell + 0.5) * uCell, uOrigin) - uRadius;
  float fall = 1.0 - clamp(abs(d) / uBand, 0.0, 1.0);

  // Blocks get sparser away from the edge; the edge itself is always solid.
  float on = step(hash(cell + uTick * 0.37) + 0.03, fall * fall * 1.5);
  on = max(on, step(abs(d), uCell * 1.5));

  float pick = hash(cell * 1.7 + 3.1 + uTick * 0.11);
  vec3 color = pick < 0.4 ? uPalette[0] : pick < 0.65 ? uPalette[1] : pick < 0.85 ? uPalette[2] : uPalette[3];
  // The leading side sparkles brighter than the trailing side.
  color = mix(color, vec3(1.0), step(0.0, d) * 0.45 * fall);

  gl_FragColor = vec4(color * on, on);
}`;

/** Going to Mac: a soft, glowing ripple with a gently waving edge and two faint echoes behind it. */
const FRAGMENT_SMOOTH = `
precision highp float;
uniform vec2 uRes;
uniform vec2 uOrigin;
uniform float uRadius;
uniform float uBand;
uniform float uTime;
uniform float uScale;

void main() {
  vec2 v = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uOrigin;
  float angle = atan(v.y, v.x);
  float wave = (sin(angle * 3.0 + uTime * 2.2) * 12.0 + sin(angle * 7.0 - uTime * 3.4) * 5.0) * uScale;
  // The CSS mask fades the new desktop in over the last half band before the radius; ride the middle of it.
  float e = (length(v) - (uRadius - uBand * 0.3) + wave) / uBand;

  float core = exp(-e * e * 260.0);
  float halo = exp(-e * e * 9.0) * 0.4;
  float echo = exp(-(e + 0.42) * (e + 0.42) * 190.0) * 0.3 + exp(-(e + 0.8) * (e + 0.8) * 190.0) * 0.14;

  vec3 tint = mix(vec3(0.35, 0.86, 1.0), vec3(0.66, 0.5, 1.0), 0.5 + 0.5 * sin(angle * 2.0 + uTime * 1.3));
  float alpha = clamp(core + halo + echo, 0.0, 1.0);
  gl_FragColor = vec4(mix(tint, vec3(1.0), core) * alpha, alpha);
}`;

/** Block colours for each destination, as RGB 0-1. */
const PALETTES = {
  win98: [0, 0.5, 0.5, 0.75, 0.75, 0.75, 0, 0, 0.5, 1, 1, 1],
  mac: [0.36, 0.62, 0.95, 0.93, 0.95, 0.98, 0.55, 0.45, 0.9, 1, 0.74, 0.3],
};

export type Wipe = { draw: (radius: number, time: number) => void; clear: () => void; destroy: () => void };

/** Radii and the origin are in CSS pixels. Returns null if WebGL is unavailable. */
export function createWipe(origin: { x: number; y: number }, to: "mac" | "win98", band: number): Wipe | null {
  const canvas = document.createElement("canvas");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  canvas.className = "os-wipe";
  canvas.setAttribute("aria-hidden", "true");

  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, to === "mac" ? FRAGMENT_SMOOTH : FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  // One triangle that covers the whole screen.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform2f(uniform("uRes"), canvas.width, canvas.height);
  gl.uniform2f(uniform("uOrigin"), origin.x * dpr, origin.y * dpr);
  gl.uniform1f(uniform("uCell"), 9 * dpr);
  gl.uniform1f(uniform("uBand"), band * dpr);
  gl.uniform3fv(uniform("uPalette"), PALETTES[to]);
  const uRadius = uniform("uRadius");
  const uTick = uniform("uTick");
  const uTime = uniform("uTime");
  gl.uniform1f(uniform("uScale"), dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);

  document.body.appendChild(canvas);

  return {
    draw(radius, time) {
      gl.uniform1f(uRadius, radius * dpr);
      gl.uniform1f(uTick, Math.floor(time / 70) % 512);
      gl.uniform1f(uTime, (time / 1000) % 600);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    clear() {
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    destroy() {
      canvas.remove();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
