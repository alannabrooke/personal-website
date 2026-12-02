/**
 * Time Machine lens. A small WebGL program draws the childhood photo through a soft,
 * wobbling hole that follows the pointer and leaves a short liquid trail.
 * The hole is a metaball field: each point adds radius² / distance², and the photo shows
 * where the sum passes 1. No framebuffers, no libraries; the loop stops when nothing is showing.
 */

const POINTS = 14;
const TRAIL_MS = 650;

const VERT = `attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}`;

const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D tex;
uniform vec2 res;
uniform vec4 box;
uniform vec3 pts[${POINTS}];
uniform float radius;
uniform float time;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){
  vec2 px=v*res;
  float field=0.;
  for(int i=0;i<${POINTS};i++){vec2 d=px-pts[i].xy;field+=pts[i].z*radius*radius/(dot(d,d)+1.);}
  if(field<.5){gl_FragColor=vec4(0.);return;}
  vec2 q=px/radius;
  float n=noise(q*1.7+vec2(time*.32,-time*.21))+.5*noise(q*4.1-time*.4);
  field*=1.+(n-.75)*.34;
  float edge=3./radius;
  float a=smoothstep(1.-edge,1.+edge,field);
  vec3 c=texture2D(tex,(v-box.xy)/box.zw).rgb;
  // The old photo sits under the new one: the rim of the hole casts a shadow onto it.
  c*=mix(.38,1.,smoothstep(1.,1.9,field));
  gl_FragColor=vec4(c*a,a);
}`;

export type Reveal = {
  /** Pointer position in stage pixels, or null when it is not over the wallpaper. */
  aim(point: { x: number; y: number } | null): void;
  destroy(): void;
};

type Options = {
  src: string;
  box: { x: number; y: number; w: number; h: number };
  /** Lens radius as a fraction of the stage width. */
  radius: number;
  calm: boolean;
  /** The browser took the graphics context away. The lens has stopped; show the CSS version. */
  onLost?: () => void;
};

export function createReveal(canvas: HTMLCanvasElement, { src, box, radius, calm, onLost }: Options): Reveal | null {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uRes = uniform("res");
  const uPts = uniform("pts");
  const uRadius = uniform("radius");
  const uTime = uniform("time");
  gl.uniform4f(uniform("box"), box.x, box.y, box.w, box.h);

  let ready = false;
  let dead = false;
  // A lost context draws nothing and its resources are gone. Stop for good and tell the stage,
  // which swaps in the CSS lens. (destroy() gives the context up on purpose, after `dead` is set.)
  const lost = (event: Event) => {
    event.preventDefault();
    if (dead) return;
    dead = true;
    cancelAnimationFrame(frame);
    onLost?.();
  };
  canvas.addEventListener("webglcontextlost", lost);
  const texture = gl.createTexture();
  const image = new Image();
  image.decoding = "async";
  image.onload = () => {
    if (dead) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    ready = true;
    wake();
  };
  image.src = src;

  // The head follows the pointer; the rest are crumbs it drops, each fading on its own clock.
  const head = { x: 0, y: 0, strength: 0, placed: false };
  const crumbs: { x: number; y: number; born: number }[] = [];
  let target: { x: number; y: number } | null = null;
  let last = { x: 0, y: 0 };
  let frame = 0;
  let scale = 1;
  const data = new Float32Array(POINTS * 3);

  const fit = () => {
    scale = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(canvas.clientWidth * scale);
    const h = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  };

  const draw = (now: number) => {
    frame = 0;
    if (dead || !ready) return;
    fit();
    const r = canvas.clientWidth * radius;

    if (target) {
      if (!head.placed) Object.assign(head, target, { placed: true });
      const follow = calm ? 1 : 0.24;
      head.x += (target.x - head.x) * follow;
      head.y += (target.y - head.y) * follow;
      if (!calm && Math.hypot(head.x - last.x, head.y - last.y) > r * 0.22) {
        crumbs.push({ x: last.x, y: last.y, born: now });
        if (crumbs.length > POINTS - 1) crumbs.shift();
        last = { x: head.x, y: head.y };
      }
    }
    head.strength += ((target ? 1 : 0) - head.strength) * (calm ? 1 : target ? 0.16 : 0.1);
    if (!target && head.strength < 0.01) {
      head.strength = 0;
      head.placed = false;
    }
    while (crumbs.length && now - crumbs[0].born > TRAIL_MS) crumbs.shift();

    data.fill(0);
    data.set([head.x * scale, head.y * scale, head.strength]);
    crumbs.forEach((crumb, i) => {
      const life = 1 - (now - crumb.born) / TRAIL_MS;
      data.set([crumb.x * scale, crumb.y * scale, 0.5 * life * life], (i + 1) * 3);
    });

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform3fv(uPts, data);
    gl.uniform1f(uRadius, r * scale);
    gl.uniform1f(uTime, calm ? 0 : now / 1000);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (head.strength > 0 || crumbs.length) wake();
  };

  function wake() {
    if (!frame && !dead) frame = requestAnimationFrame(draw);
  }

  return {
    aim(point) {
      if (point && !target && !head.placed) last = { ...point };
      target = point;
      wake();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", lost);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
