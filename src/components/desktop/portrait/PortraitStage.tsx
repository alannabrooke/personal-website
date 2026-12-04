"use client";

import { memo, useEffect, useRef, useState, type RefObject } from "react";
import { useMediaQuery, useMounted } from "../hooks";
import { PORTRAIT_SIZES, THROWBACK, portraitFile, portraitSources } from "./config";

function Frame({ name, className, priority }: { name: "smile"; className?: string; priority?: boolean }) {
  return (
    <picture>
      <source type="image/avif" srcSet={portraitSources(name, "avif")} sizes={PORTRAIT_SIZES} />
      <source type="image/webp" srcSet={portraitSources(name, "webp")} sizes={PORTRAIT_SIZES} />
      <img
        src={portraitFile(name, 1333, "webp")}
        alt=""
        draggable={false}
        decoding={priority ? "sync" : "async"}
        fetchPriority={priority ? "high" : "low"}
        className={className}
      />
    </picture>
  );
}

/** How quickly the lens catches up with the pointer: the time, in ms, to close about two thirds of the gap. */
const LENS_EASE_MS = 48;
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
          const overDesktop = event.target === surface.current && event.type !== "pointerup" && event.type !== "pointercancel";
          stage.dataset.hover = String(overDesktop);
          stage.style.setProperty("--spot-x", `${((x / rect.width) * 100).toFixed(2)}%`);
          stage.style.setProperty("--spot-y", `${((y / rect.height) * 100).toFixed(2)}%`);
          if (!reducedMotion) {
            stage.style.setProperty("--drift-x", `${((event.clientX / window.innerWidth) * 2 - 1) * -10}px`);
            stage.style.setProperty("--drift-y", `${((event.clientY / window.innerHeight) * 2 - 1) * -7}px`);
          }
        }
      }
      if (!timeMachine) return;

      // Soft horizontal fade near the stage's mask boundary so the lens never pops in or out abruptly.
      const fits = x > rect.width * 0.14 && x < rect.width * 0.86;
      const edgeFade = Math.min(1, Math.max(0, (Math.min(x, rect.width - x) - rect.width * 0.14) / (rect.width * 0.08)));
      stage.style.setProperty("--lens-edge", edgeFade.toFixed(3));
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
      stage.dataset.hover = "false";
    };

    const events = ["pointermove", "pointerdown", "pointerup", "pointercancel"] as const;
    events.forEach((name) => window.addEventListener(name, onPointer, { passive: true }));
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      events.forEach((name) => window.removeEventListener(name, onPointer));
      document.documentElement.removeEventListener("pointerleave", onLeave);
      delete stage.dataset.lens;
      delete stage.dataset.hover;
    };
  }, [surface, finePointer, reducedMotion, timeMachine]);

  const { box, radius } = THROWBACK;
  return (
    <div ref={stageRef} aria-hidden="true" data-soft={soft} className="portrait-stage">
      <Frame name="smile" priority />
      {/* A small copy, blurred once and cross-faded in, is far cheaper than animating a blur. */}
      {mounted && softLoaded && (
        <picture>
          <source type="image/avif" srcSet={portraitFile("smile", 800, "avif")} />
          <img src={portraitFile("smile", 800, "webp")} alt="" draggable={false} decoding="async" className="portrait-soft" />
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
