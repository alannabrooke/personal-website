"use client";

import { memo, useEffect, useRef, useState, type RefObject } from "react";
import { useMediaQuery, useMounted } from "../hooks";
import { FACE, PORTRAIT_SIZES, THROWBACK, portraitSources } from "./config";

function Frame({ name, className, priority, onReady }: { name: "smile" | "glance"; className?: string; priority?: boolean; onReady?: () => void }) {
  return (
    <picture>
      <source type="image/avif" srcSet={portraitSources(name, "avif")} sizes={PORTRAIT_SIZES} />
      <source type="image/webp" srcSet={portraitSources(name, "webp")} sizes={PORTRAIT_SIZES} />
      <img
        src={`/portraits/${name}-1333.webp`}
        alt=""
        draggable={false}
        decoding={priority ? "sync" : "async"}
        fetchPriority={priority ? "high" : "low"}
        className={className}
        // Decoded before it is ever shown, so the first cross-fade does not stall on it.
        onLoad={onReady && ((event) => void event.currentTarget.decode().catch(() => {}).then(onReady))}
      />
    </picture>
  );
}

/** How quickly the lens catches up with the pointer: the time, in ms, to close about two thirds of the gap. */
const LENS_EASE_MS = 60;
/** The stage drifts for this long after the pointer stops (see the transition in globals.css), and the lens stays with the pointer. */
const DRIFT_MS = 1000;

/**
 * The portrait wallpaper as real layers instead of a CSS background, so it can react:
 * she glances at a pointer off to her side, the picture drifts a few pixels with the pointer,
 * it falls out of focus behind open windows, and with Time Machine on a round lens under the
 * pointer shows a childhood photo in her place.
 *
 * The lens is two plain elements moved with transforms: a clipped circle holding the photo,
 * which is shifted the opposite way so it stays put on the stage, and a ring around it. The
 * browser draws the photo itself, at full screen density.
 */
export const PortraitStage = memo(function PortraitStage({ surface, soft, timeMachine }: {
  /** The desktop element. The portrait only reacts to a pointer that is directly over it. */
  surface: RefObject<HTMLElement | null>;
  /** Windows are open: pull focus off the portrait. */
  soft: boolean;
  timeMachine: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLImageElement>(null);
  const [glance, setGlance] = useState(false);
  const [glanceReady, setGlanceReady] = useState(false);
  // The blurred copy is fetched the first time a window opens, then kept so it can fade both ways.
  const [softLoaded, setSoftLoaded] = useState(false);
  if (soft && !softLoaded) setSoftLoaded(true);
  const mounted = useMounted();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const finePointer = useMediaQuery("(hover: hover) and (pointer: fine)");

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let frame = 0;
    let latest: PointerEvent | null = null;
    let handled: PointerEvent | null = null;
    let movedAt = 0;
    let before = 0;
    // Where the lens is, in stage pixels, and whether it is showing.
    const lens = { x: 0, y: 0, on: false };

    const tick = (now: number) => {
      frame = 0;
      const event = latest;
      if (!event) return;
      const rect = stage.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      if (event !== handled) {
        handled = event;
        movedAt = now;
        if (finePointer) {
          // She looks at a pointer that is well off to her right (the viewer's left), and keeps
          // looking until it has come some way back, so a pointer on the line does not flicker.
          const side = x / rect.width;
          setGlance((looking) => (side < FACE.x - 0.34 ? true : side > FACE.x - 0.25 ? false : looking));
          if (!reducedMotion) {
            stage.style.setProperty("--drift-x", `${((event.clientX / window.innerWidth) * 2 - 1) * -7}px`);
            stage.style.setProperty("--drift-y", `${((event.clientY / window.innerHeight) * 2 - 1) * -5}px`);
          }
        }
      }
      if (!timeMachine) return;

      // Only where the whole circle fits on the picture: towards the sides the stage fades out, and half a lens looks broken.
      const fits = x > rect.width * THROWBACK.radius && x < rect.width * (1 - THROWBACK.radius);
      const inside = fits && event.target === surface.current && event.type !== "pointerup" && event.type !== "pointercancel";
      // It opens where the pointer is, and from then on glides after it.
      if (inside && !lens.on) Object.assign(lens, { x, y });
      lens.on = inside;
      stage.dataset.lens = String(inside);
      const pull = reducedMotion ? 1 : 1 - Math.exp(-(before ? Math.min(now - before, 64) : 16) / LENS_EASE_MS);
      before = now;
      // A closing lens stays where it was left.
      if (inside) {
        lens.x += (x - lens.x) * pull;
        lens.y += (y - lens.y) * pull;
      }
      const radius = rect.width * THROWBACK.radius;
      const left = lens.x - radius;
      const top = lens.y - radius;
      if (lensRef.current) lensRef.current.style.translate = `${left}px ${top}px`;
      if (ringRef.current) ringRef.current.style.translate = `${left}px ${top}px`;
      if (photoRef.current) photoRef.current.style.translate = `${THROWBACK.box.x * rect.width - left}px ${THROWBACK.box.y * rect.height - top}px`;

      // Keep going while the lens is still catching up, or the stage is still drifting under a resting pointer.
      const settled = Math.abs(x - lens.x) + Math.abs(y - lens.y) < 0.2;
      if (inside && (!settled || now - movedAt < DRIFT_MS)) frame = requestAnimationFrame(tick);
      else before = 0;
    };
    const onPointer = (event: PointerEvent) => {
      latest = event;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const onLeave = () => {
      latest = null;
      lens.on = false;
      stage.dataset.lens = "false";
      setGlance(false);
    };

    const events = ["pointermove", "pointerdown", "pointerup", "pointercancel"] as const;
    events.forEach((name) => window.addEventListener(name, onPointer, { passive: true }));
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      events.forEach((name) => window.removeEventListener(name, onPointer));
      document.documentElement.removeEventListener("pointerleave", onLeave);
      delete stage.dataset.lens;
    };
  }, [surface, finePointer, reducedMotion, timeMachine]);

  const { box, radius } = THROWBACK;
  return (
    <div ref={stageRef} aria-hidden="true" data-glance={glance && glanceReady} data-soft={soft} className="portrait-stage">
      <Frame name="smile" priority />
      {/* Fetched after the first paint: nobody needs the second frame to see the page. */}
      {mounted && finePointer && <Frame name="glance" className="portrait-glance" onReady={() => setGlanceReady(true)} />}
      {/* A small copy, blurred once and cross-faded in, is far cheaper than animating a blur. */}
      {mounted && softLoaded && (
        <picture>
          <source type="image/avif" srcSet="/portraits/smile-800.avif" />
          <img src="/portraits/smile-800.webp" alt="" draggable={false} decoding="async" className="portrait-soft" />
        </picture>
      )}
      {/* The photo is only downloaded once Time Machine is switched on. Sizes are in cqw: 1cqw is 1% of the stage's width. */}
      {timeMachine && (
        <>
          <div ref={lensRef} className="portrait-lens" style={{ width: `${radius * 200}cqw` }}>
            <picture>
              <source type="image/avif" srcSet={THROWBACK.avif} />
              <img ref={photoRef} src={THROWBACK.src} alt="" draggable={false} decoding="async" className="portrait-lens-photo" style={{ width: `${box.w * 100}cqw`, height: `${box.h * 150}cqw` }} />
            </picture>
          </div>
          <div ref={ringRef} className="portrait-lens-ring" style={{ width: `${radius * 200}cqw` }} />
        </>
      )}
    </div>
  );
});
