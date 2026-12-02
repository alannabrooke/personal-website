"use client";

import { memo, useEffect, useRef, useState, type RefObject } from "react";
import { useMediaQuery, useMounted } from "../hooks";
import { FACE, PORTRAIT_SIZES, THROWBACK, portraitSources } from "./config";
import type { Reveal } from "./reveal";

function Frame({ name, className, priority }: { name: "smile" | "glance"; className?: string; priority?: boolean }) {
  return (
    <picture>
      <source type="image/avif" srcSet={portraitSources(name, "avif")} sizes={PORTRAIT_SIZES} />
      <source type="image/webp" srcSet={portraitSources(name, "webp")} sizes={PORTRAIT_SIZES} />
      <img
        src={`/portraits/${name}-1333.webp`}
        alt=""
        draggable={false}
        decoding="async"
        fetchPriority={priority ? "high" : "low"}
        className={className}
      />
    </picture>
  );
}

/**
 * The portrait wallpaper as real layers instead of a CSS background, so it can react:
 * she glances at a pointer off to her side, the picture drifts a few pixels with the pointer,
 * it falls out of focus behind open windows, and with Time Machine on the pointer wipes
 * through to a childhood photo underneath.
 */
export const PortraitStage = memo(function PortraitStage({ surface, soft, timeMachine }: {
  /** The desktop element. The portrait only reacts to a pointer that is directly over it. */
  surface: RefObject<HTMLElement | null>;
  /** Windows are open: pull focus off the portrait. */
  soft: boolean;
  timeMachine: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const revealRef = useRef<Reveal | null>(null);
  const [glance, setGlance] = useState(false);
  const [fallback, setFallback] = useState(false);
  // The blurred copy is fetched the first time a window opens, then kept so it can fade both ways.
  const [softLoaded, setSoftLoaded] = useState(false);
  if (soft && !softLoaded) setSoftLoaded(true);
  const mounted = useMounted();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const finePointer = useMediaQuery("(hover: hover) and (pointer: fine)");

  // The lens program is only downloaded once Time Machine is switched on.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!timeMachine || !canvas) return;
    let cancelled = false;
    let reveal: Reveal | null = null;
    import("./reveal")
      .then(({ createReveal }) => {
        if (cancelled) return;
        reveal = createReveal(canvas, {
          ...THROWBACK,
          calm: reducedMotion,
          onLost: () => {
            revealRef.current = null;
            setFallback(true);
          },
        });
        revealRef.current = reveal;
        if (!reveal) setFallback(true);
      })
      .catch(() => setFallback(true));
    return () => {
      cancelled = true;
      reveal?.destroy();
      revealRef.current = null;
    };
  }, [timeMachine, reducedMotion]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let frame = 0;
    let latest: PointerEvent | null = null;

    const apply = () => {
      frame = 0;
      const event = latest;
      if (!event) return;
      const rect = stage.getBoundingClientRect();
      const onSurface = event.target === surface.current;
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      if (finePointer) {
        // She looks at a pointer that is well off to her right (the viewer's left).
        setGlance(x < rect.width * (FACE.x - 0.34));
        if (!reducedMotion) {
          stage.style.setProperty("--drift-x", `${((event.clientX / window.innerWidth) * 2 - 1) * -7}px`);
          stage.style.setProperty("--drift-y", `${((event.clientY / window.innerHeight) * 2 - 1) * -5}px`);
        }
      }
      if (timeMachine) {
        const inside = onSurface && event.type !== "pointerup" && event.type !== "pointercancel";
        revealRef.current?.aim(inside ? { x, y } : null);
        stage.style.setProperty("--lens-x", `${x}px`);
        stage.style.setProperty("--lens-y", `${y}px`);
        stage.dataset.lens = String(inside);
      }
    };
    const onPointer = (event: PointerEvent) => {
      latest = event;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      revealRef.current?.aim(null);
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

  return (
    <div ref={stageRef} aria-hidden="true" data-glance={glance} data-soft={soft} className="portrait-stage">
      <Frame name="smile" priority />
      {/* Fetched after the first paint: nobody needs the second frame to see the page. */}
      {mounted && finePointer && <Frame name="glance" className="portrait-glance" />}
      {/* A small copy, blurred once and cross-faded in, is far cheaper than animating a blur. */}
      {mounted && softLoaded && (
        <picture>
          <source type="image/avif" srcSet="/portraits/smile-800.avif" />
          <img src="/portraits/smile-800.webp" alt="" draggable={false} decoding="async" className="portrait-soft" />
        </picture>
      )}
      {timeMachine && (fallback ? (
        <div className="portrait-lens-fallback">
          {/* eslint-disable-next-line @next/next/no-img-element -- a masked layer, sized by the stage */}
          <img src={THROWBACK.src} alt="" draggable={false} style={{
            left: `${THROWBACK.box.x * 100}%`,
            top: `${THROWBACK.box.y * 100}%`,
            width: `${THROWBACK.box.w * 100}%`,
            height: `${THROWBACK.box.h * 100}%`,
          }} />
        </div>
      ) : <canvas ref={canvasRef} className="portrait-lens" />)}
    </div>
  );
});
