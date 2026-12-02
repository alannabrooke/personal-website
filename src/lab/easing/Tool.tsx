"use client";

// SVG easing editor, CSS exporter and Web Animations preview.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Button, CopyButton, Group, Segmented, Slider, ToolFrame } from "../kit";
import { labTool } from "../registry";
import type { LabToolProps } from "../views";
import { bezierY, clamp, round, sampleSpring, type Curve, type Point, type Spring } from "./engine";
import "./tool.css";

const presets: { name: string; curve: Curve }[] = [
  { name: "Ease", curve: [0.25, 0.1, 0.25, 1] },
  { name: "Ease in-out", curve: [0.42, 0, 0.58, 1] },
  { name: "Ease-out expo", curve: [0.16, 1, 0.3, 1] },
  { name: "Back", curve: [0.34, 1.56, 0.64, 1] },
  { name: "Linear", curve: [0, 0, 1, 1] },
];
const defaults: Spring = { mass: 1, stiffness: 180, damping: 16, velocity: 0 };
const initialSpring = sampleSpring(defaults);
const springFields = [
  ["mass", "Mass", 0.5, 2.5, 0.05, ""],
  ["stiffness", "Stiffness", 60, 360, 1, ""],
  ["damping", "Damping", 6, 48, 0.5, ""],
  ["velocity", "Initial velocity", -4, 8, 0.1, " /s"],
] as const;
const motions = ["Translate", "Scale", "Opacity"] as const;
type Motion = typeof motions[number];
const frames: Record<Motion, Keyframe[]> = {
  Translate: [{ transform: "translateX(0%)" }, { transform: "translateX(100%)" }],
  Scale: [{ transform: "scale(.5)" }, { transform: "scale(1)" }],
  Opacity: [{ opacity: 0.15 }, { opacity: 0.9 }],
};
const handles = [0, 2] as const;
const ticks = [0, 250, 500, 750, 1000];
const accent = labTool("easing")!.accent;

function Plot({ curve, setCurve, stops, duration }: {
  curve: Curve | null;
  setCurve: (update: (curve: Curve) => Curve) => void;
  stops: Point[];
  duration: number;
}) {
  const drag = useRef<{ pointer: number; x: number; y: number; fromX: number; fromY: number } | null>(null);
  const low = curve ? -0.68 : Math.min(-0.16, ...stops.map(([, y]) => y - 0.12));
  const high = curve ? 1.68 : Math.max(1.16, ...stops.map(([, y]) => y + 0.12));
  const yAt = (y: number) => round(1000 * (high - y) / (high - low), 1);
  const point = (x: number, y: number) => `${round(x * 1000, 1)} ${yAt(y)}`;
  const start = point(0, 0), end = point(1, 1);
  const plot = curve
    ? `M${start} C${point(curve[0], curve[1])} ${point(curve[2], curve[3])} ${end}`
    : `M${stops.map(([x, y]) => point(x, y)).join(" L")}`;

  function update(index: 0 | 2, x: number, y: number) {
    setCurve((previous) => {
      const next: Curve = [...previous];
      next[index] = round(clamp(x, 0, 1));
      next[index + 1] = round(clamp(y, -0.65, 1.65));
      return next;
    });
  }

  function move(event: PointerEvent<HTMLButtonElement>, index: 0 | 2) {
    const origin = drag.current;
    if (!origin || origin.pointer !== event.pointerId) return;
    const box = event.currentTarget.parentElement!.getBoundingClientRect();
    update(index, origin.x + (event.clientX - origin.fromX) / box.width,
      origin.y - (event.clientY - origin.fromY) / box.height * (high - low));
  }

  return (
    <div className="easing-plot">
      <div className="easing-grid">
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" role="img"
          aria-label={curve ? "Bezier output versus time, with two editable control points" : "Spring output versus time, including overshoot"}>
          <path className="easing-grid-lines" d={ticks.map((x) => `M${x} 0v1000`).join(" ")} />
          <path className="easing-levels" d={`M0 ${yAt(0)}h1000 M0 ${yAt(1)}h1000`} />
          <path className="easing-reference" d={`M${start} L${end}`} />
          <path className="easing-area" d={`${plot} L1000 ${yAt(0)} Z`} />
          {curve && <path className="easing-leaders"
            d={`M${start} L${point(curve[0], curve[1])} M${end} L${point(curve[2], curve[3])}`} />}
          <path className="easing-line" d={plot} />
        </svg>
        {[0, 1].map((y) => <span className="easing-y-tick" key={y} style={{ top: `${yAt(y) / 10}%` }}>{y}</span>)}
        <span className="easing-x-tick">0 ms</span>
        <span className="easing-x-tick" data-end>{duration} ms</span>
        {curve && handles.map((index) => {
          const x = curve[index], y = curve[index + 1];
          return <button key={index} type="button" className="easing-handle" data-second={index === 2 || undefined}
            style={{ left: `${x * 100}%`, top: `${yAt(y) / 10}%` }}
            aria-label={`Handle ${index / 2 + 1}, x ${x}, y ${y}`}
            title={`(${x}, ${y})`}
            onPointerDown={(event) => {
              if (event.button !== 0 || drag.current) return;
              event.currentTarget.focus();
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = { pointer: event.pointerId, x, y, fromX: event.clientX, fromY: event.clientY };
            }}
            onPointerMove={(event) => move(event, index)}
            onLostPointerCapture={() => { drag.current = null; }}
            onKeyDown={(event) => {
              const step = event.shiftKey ? 0.1 : 0.01;
              const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
              const dy = event.key === "ArrowDown" ? -step : event.key === "ArrowUp" ? step : 0;
              if (!dx && !dy) return;
              event.preventDefault();
              update(index, x + dx, y + dy);
            }}>
            {index / 2 + 1}
          </button>;
        })}
      </div>
    </div>
  );
}

export default function EasingTool({ embedded }: LabToolProps) {
  const [mode, setMode] = useState<"Bezier" | "Spring">("Bezier");
  const [curve, setCurve] = useState<Curve>(presets[0].curve);
  const [spring, setSpring] = useState(defaults);
  const [bezierMs, setBezierMs] = useState(600);
  const [motion, setMotion] = useState<Motion>("Translate");
  const [notice, setNotice] = useState("");
  const mover = useRef<HTMLDivElement>(null);
  const animation = useRef<Animation | null>(null);
  const autoplay = useRef<number | undefined>(undefined);
  const isBezier = mode === "Bezier";
  const sampled = useMemo(() => !isBezier ? sampleSpring(spring) : initialSpring, [isBezier, spring]);
  const duration = isBezier ? bezierMs : sampled.duration;
  const easing = isBezier ? `cubic-bezier(${curve.join(", ")})` : sampled.easing;
  const css = `transition-timing-function: ${easing};\ntransition-duration: ${duration}ms;`;
  const values = isBezier ? Array.from({ length: 65 }, (_, i) => bezierY(i / 64, curve)) : sampled.stops.map(([, y]) => y);
  const lo = Math.min(-0.12, Math.min(...values) - 0.035), hi = Math.max(1.12, Math.max(...values) + 0.035);
  const replay = useCallback(() => {
    window.clearTimeout(autoplay.current);
    if (document.visibilityState !== "visible" || !mover.current) return;
    animation.current?.cancel();
    try {
      animation.current = mover.current.animate(frames[motion], { duration, easing, fill: "forwards" });
      setNotice("");
    } catch {
      setNotice("This browser cannot preview this easing.");
    }
  }, [duration, easing, motion]);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => {
      window.clearTimeout(autoplay.current);
      animation.current?.cancel();
      animation.current = null;
    };
    const visibility = () => { if (document.hidden) stop(); };
    const motionPreference = () => { if (preference.matches) stop(); };
    if (!preference.matches && !document.hidden) autoplay.current = window.setTimeout(replay, 140);
    document.addEventListener("visibilitychange", visibility);
    preference.addEventListener("change", motionPreference);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", visibility);
      preference.removeEventListener("change", motionPreference);
    };
  }, [replay]);

  return <ToolFrame accent={accent} stage={
    <div className="easing-stage" data-embedded={embedded || undefined}>
      <header className="easing-header"><span>Curve response</span>
        <span>{isBezier ? "Output / Time" : sampled.regime}</span></header>
      <Plot curve={isBezier ? curve : null} setCurve={setCurve} stops={sampled.stops} duration={duration} />
      <div className="easing-preview">
        <div className="easing-track" data-motion={motion} aria-hidden="true" style={{
          "--easing-start": `${-lo / (hi - lo) * 100}%`, "--easing-end": `${(1 - lo) / (hi - lo) * 100}%`,
        } as CSSProperties}>
          <div className="easing-rail"><i /><i /><div className="easing-mover" ref={mover}><b /></div></div>
        </div>
        <Button onClick={replay}>Replay</Button>
      </div>
      <span className="easing-notice" role="status">{notice}</span>
    </div>
  } controls={<>
    <Segmented label="Easing model" value={mode} options={["Bezier", "Spring"]} onChange={setMode} />
    {isBezier ? <Group label="Curve presets">
      <div className="easing-presets">{presets.map(({ name, curve: preset }) =>
        <span key={name} data-selected={curve.every((n, i) => n === preset[i]) || undefined}>
          <Button onClick={() => setCurve(preset)}>{name}</Button>
        </span>)}</div>
      <p className="easing-hint">Drag a handle or use the arrow keys. Hold Shift for larger steps.</p>
      <Slider label="Duration" min={100} max={2000} step={10} unit=" ms" value={bezierMs} onChange={setBezierMs} />
    </Group> : <Group label="Spring parameters">
      {springFields.map(([key, label, min, max, step, unit]) =>
        <Slider key={key} label={label} min={min} max={max} step={step} unit={unit}
          value={spring[key]} onChange={(value) => setSpring((old) => ({ ...old, [key]: value }))} />)}
    </Group>}
    <Segmented label="Preview property" value={motion} options={motions} onChange={setMotion} />
    <Group label={isBezier ? "CSS output" : `CSS output · ${sampled.stops.length} stops`}>
      <pre className="easing-code" tabIndex={0} role="region" aria-label="Generated transition CSS"><code>{css}</code></pre>
    </Group>
  </>} footer={<CopyButton text={css} primary>Copy CSS</CopyButton>} />;
}
