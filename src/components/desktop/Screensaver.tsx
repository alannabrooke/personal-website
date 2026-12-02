"use client";

import { useEffect, useRef, useState } from "react";

const COUNT = 44;
const LEAVE_MS = 320;
// The Lab's accents: each little window shows a block of one of them.
const COLOURS = ["#ff6b57", "#b18cff", "#7ee787", "#ffcf4a", "#5ab8ff", "#ff8fd2", "#4de1c1"];

type Flyer = { x: number; y: number; z: number; colour: string };

const spawn = (z: number): Flyer => ({
  x: Math.random() * 2 - 1,
  y: Math.random() * 2 - 1,
  z,
  colour: COLOURS[Math.floor(Math.random() * COLOURS.length)],
});

/**
 * The screen saver: small windows fly out of the dark towards the viewer (flying toasters,
 * but it is the desktop's own windows). Any key, click, scroll or real mouse movement ends it.
 * Desktop.tsx only shows it to visitors who have not asked for reduced motion.
 */
export function Screensaver({ win98, onDone }: { win98: boolean; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const flyers = Array.from({ length: COUNT }, () => spawn(0.1 + Math.random() * 0.9));
    let frame = 0;
    let last = performance.now();

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const dt = Math.min(50, now - last) / 1000;
      last = now;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.fillStyle = "#05070b";
      context.fillRect(0, 0, w, h);
      // Far ones first, so near windows pass in front.
      flyers.sort((a, b) => b.z - a.z);
      for (const flyer of flyers) {
        flyer.z -= dt * 0.13;
        const width = 22 / flyer.z;
        const height = width * 0.68;
        const x = w / 2 + (flyer.x * w * 0.11) / flyer.z - width / 2;
        const y = h / 2 + (flyer.y * h * 0.11) / flyer.z - height / 2;
        if (flyer.z < 0.05 || x > w || y > h || x + width < 0 || y + height < 0) {
          Object.assign(flyer, spawn(1));
          continue;
        }
        const bar = height * 0.2;
        const radius = win98 ? 0 : width * 0.07;
        context.globalAlpha = Math.min(1, (1 - flyer.z) * 2.4);
        context.fillStyle = win98 ? "#c0c0c0" : "#eceef2";
        context.beginPath();
        context.roundRect(x, y, width, height, radius);
        context.fill();
        context.fillStyle = win98 ? "#000080" : "#d5d8de";
        context.beginPath();
        context.roundRect(x, y, width, bar, [radius, radius, 0, 0]);
        context.fill();
        context.fillStyle = flyer.colour;
        context.fillRect(x + width * 0.08, y + bar + height * 0.12, width * 0.84, height * 0.5);
        if (!win98) {
          ["#ff5f57", "#febc2e", "#28c840"].forEach((light, index) => {
            context.fillStyle = light;
            context.beginPath();
            context.arc(x + width * (0.09 + index * 0.09), y + bar / 2, width * 0.026, 0, Math.PI * 2);
            context.fill();
          });
        }
      }
      context.globalAlpha = 1;
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [win98]);

  useEffect(() => {
    let from: { x: number; y: number } | null = null;
    const wake = (event: Event) => {
      if (event instanceof PointerEvent && event.type === "pointermove") {
        // A mouse that is only settling on the desk does not count.
        from ??= { x: event.clientX, y: event.clientY };
        if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < 8) return;
      } else if (event.type === "keydown" || event.type === "pointerdown") {
        // The key or click that wakes the screen does nothing else.
        event.preventDefault();
        event.stopPropagation();
      }
      setLeaving(true);
    };
    const names = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"];
    names.forEach((name) => window.addEventListener(name, wake, true));
    return () => names.forEach((name) => window.removeEventListener(name, wake, true));
  }, []);

  // It stays up while it fades, so the click that woke it lands on it and not on what is underneath.
  useEffect(() => {
    if (!leaving) return;
    const timeout = window.setTimeout(onDone, LEAVE_MS);
    return () => window.clearTimeout(timeout);
  }, [leaving, onDone]);

  return (
    <div aria-hidden="true" className="screensaver" data-leaving={leaving || undefined}>
      <canvas ref={canvasRef} />
    </div>
  );
}
