"use client";

import { useEffect, useRef } from "react";

/**
 * A field of thin rounded bars with a soft glow of colour that follows the pointer:
 * the backdrop of the Lab on the desktop, and of the footer and the Lab on the pages.
 *
 * One full-screen triangle and one small fragment shader, no library. Each bar samples the
 * colour underneath it a little squeezed towards its own centre, which is what makes the glow
 * look as if it is seen through reeded glass.
 *
 * It is cheap on purpose: it draws only while something is moving (the glow settles a few
 * seconds after the pointer stops, and the loop stops with it), never while the tab or the
 * canvas is out of sight, and at no more than about three million pixels. With reduced motion
 * it draws a single still frame. Without WebGL the canvas stays empty and the CSS background of
 * its parent shows instead (see .bar-field in desktop-apps.css and .field in site.css).
 */

const VERTEX = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `
precision highp float;
uniform vec2 r;        // canvas size in pixels
uniform float t;       // seconds
uniform vec2 p0,p1,p2; // the glow: its core and two slower followers
uniform float e;       // how present the glow is, 0 to 1
uniform float pitch;   // distance between bars
uniform float rowH;    // height of a row of bars
uniform vec3 base;     // the colour between the bars

vec3 field(vec2 px){
  float s=min(r.x,r.y);
  vec2 q=px/r;
  // A slow warp, so the glow is a cloud and not a disc.
  px+=s*.07*vec2(sin(px.y/s*4.6+t*.5),cos(px.x/s*3.8-t*.4));
  // Deep navy at the top, electric blue at the bottom, with a slow tide of lighter blue.
  vec3 c=mix(vec3(.13,.27,.95),vec3(.06,.09,.40),smoothstep(0.,1.,q.y));
  float w=.5+.5*sin(q.x*3.1+t*.22+sin(q.y*2.3-t*.16)*1.4);
  c=mix(c,vec3(.22,.50,1.),w*.45);
  vec2 d2=px-p2,d1=px-p1,d0=px-p0;
  c=mix(c,vec3(1.,.22,.58),exp(-dot(d2,d2)/(s*s*.15))*e);
  c=mix(c,vec3(1.,.45,.16),exp(-dot(d1,d1)/(s*s*.055))*e*.95);
  c=mix(c,vec3(1.,.80,.45),exp(-dot(d0,d0)/(s*s*.016))*e*.9);
  return c;
}

float hash(vec2 v){return fract(sin(dot(v,vec2(12.9898,78.233)))*43758.5453);}

void main(){
  vec2 px=gl_FragCoord.xy;
  float row=floor(px.y/rowH);
  // Every other row is shifted by half a step.
  float shift=mod(row,2.)*pitch*.5;
  float x=px.x+shift;
  float col=floor(x/pitch);
  vec2 cell=vec2(fract(x/pitch)-.5,fract(px.y/rowH)-.5);
  vec2 mid=vec2((col+.5)*pitch-shift,(row+.5)*rowH);
  vec2 dm=mid-p1;
  float s=min(r.x,r.y);
  float near=exp(-dot(dm,dm)/(s*s*.05))*e;
  // Bars swell where the glow is.
  float halfW=mix(.31,.45,near)*pitch;
  float rad=min(halfW,pitch*.22);
  vec2 d=abs(cell*vec2(pitch,rowH))-vec2(halfW,rowH*.5-pitch*.16)+rad;
  float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-rad;
  float mask=smoothstep(.8,-.8,sd);
  vec3 c=field(vec2(mid.x-cell.x*pitch*1.6,px.y));
  // No two bars are quite the same, and each is a little round.
  c*=.9+.2*hash(vec2(col,row));
  c*=1.-.2*pow(abs(cell.x*pitch)/halfW,2.);
  vec3 bg=base+field(px)*.07;
  gl_FragColor=vec4(mix(bg,c,mask),1.);
}`;

/** Seconds the glow keeps drifting after the pointer stops. */
const SETTLE = 5;
const MAX_PIXELS = 3_000_000;

type Props = {
  className?: string;
  /** The colour between the bars, as three numbers from 0 to 1. A near-black blue when left out. */
  base?: [number, number, number];
};

export function BarField({ className, base = [0.03, 0.04, 0.12] }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [baseR, baseG, baseB] = base;

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!canvas || !gl) return;

    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type);
      if (!shader) return;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "a");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    // One triangle that covers the whole canvas.
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const u = { r: uniform("r"), t: uniform("t"), p0: uniform("p0"), p1: uniform("p1"), p2: uniform("p2"), e: uniform("e"), pitch: uniform("pitch"), rowH: uniform("rowH"), base: uniform("base") };
    gl.uniform3f(u.base, baseR, baseG, baseB);

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stop = new AbortController();
    const on = { signal: stop.signal, passive: true } as const;

    let scale = 1;
    let width = 0;
    let height = 0;
    const size = () => {
      const box = canvas.getBoundingClientRect();
      scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / Math.max(1, box.width * box.height)));
      width = Math.max(1, Math.round(box.width * scale));
      height = Math.max(1, Math.round(box.height * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      gl.uniform2f(u.r, width, height);
      // About 48 bars across a laptop screen and 22 across a phone, in seven or eight rows.
      gl.uniform1f(u.pitch, Math.max(15, Math.min(30, box.width / 46)) * scale);
      gl.uniform1f(u.rowH, Math.max(84, box.height / 7.5) * scale);
    };

    // The glow, in canvas pixels with y up. It starts off to one side and drifts in.
    const glow = [0.72, 0.42, 0.72, 0.42, 0.72, 0.42];
    let aim: [number, number] | null = null;
    let seen = false;
    let visible = true;
    let frame = 0;
    let started = 0;
    let moved = 0;
    let last = 0;
    let energy = 0;

    const draw = (now: number) => {
      frame = 0;
      if (!started) started = moved = last = now;
      const time = (now - started) / 1000;
      // Eased by elapsed time, not per frame, so it moves the same at any frame rate.
      const step = Math.min(0.5, (now - last) / 1000);
      last = now;
      const ease = (rate: number) => (still ? 1 : 1 - Math.exp(-step * rate));
      // With no pointer yet (a phone, or a page just opened) the glow wanders on its own.
      const toX = aim ? aim[0] : width * (0.5 + 0.3 * Math.sin(time * 0.45));
      const toY = aim ? aim[1] : height * (0.5 + 0.22 * Math.cos(time * 0.6));
      if (!seen) {
        seen = true;
        for (let i = 0; i < 6; i += 2) [glow[i], glow[i + 1]] = [toX, toY];
      }
      // The core keeps up with the pointer, and the two wider clouds trail behind it.
      [11, 4.5, 2.2].forEach((rate, i) => {
        glow[i * 2] += (toX - glow[i * 2]) * ease(rate);
        glow[i * 2 + 1] += (toY - glow[i * 2 + 1]) * ease(rate);
      });
      energy += ((still ? 0.9 : 1) - energy) * ease(2.5);
      gl.uniform1f(u.t, still ? 12 : time);
      gl.uniform1f(u.e, energy);
      gl.uniform2f(u.p0, glow[0], glow[1]);
      gl.uniform2f(u.p1, glow[2], glow[3]);
      gl.uniform2f(u.p2, glow[4], glow[5]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.dataset.live = "";
      if (!still && (now - moved) / 1000 < SETTLE) wake();
    };
    const wake = () => {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const nudge = () => {
      moved = performance.now();
      wake();
    };

    addEventListener(
      "pointermove",
      (event) => {
        if (still) return;
        const box = canvas.getBoundingClientRect();
        aim = [(event.clientX - box.left) * scale, (box.bottom - event.clientY) * scale];
        nudge();
      },
      on,
    );
    document.addEventListener("visibilitychange", nudge, on);
    const resize = new ResizeObserver(() => {
      size();
      nudge();
    });
    resize.observe(canvas);
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) nudge();
    });
    watch.observe(canvas);
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      delete canvas.dataset.live;
      stop.abort();
    });

    size();
    wake();
    return () => {
      stop.abort();
      resize.disconnect();
      watch.disconnect();
      cancelAnimationFrame(frame);
      // Free the context once the canvas is really gone: browsers only allow a handful per page.
      // (In development React runs this effect twice on the same canvas, which must keep its context.)
      setTimeout(() => {
        if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
      }, 0);
    };
  }, [baseR, baseG, baseB]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
