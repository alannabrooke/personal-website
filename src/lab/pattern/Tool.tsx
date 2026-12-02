"use client";

/**
 * Pattern Loom: rows of one repeated shape, set by a few sliders, with a soft glow of colour
 * that shows through the shapes and follows the pointer (geometry and painting in engine.ts).
 * This file holds the controls, the frame loop and the exports. The glow's place lives in a
 * ref, so what gets exported is exactly the frame on screen.
 */
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { Button, Chips, ColorField, CopyButton, Group, Segmented, Slider, Toggle, ToolFrame, download } from "../kit";
import { useLabPaused, type LabToolProps } from "../views";
import { drawMask, paint, renderStill, toCss, toSvg, wander, type GlowAt, type Settings, type Shape } from "./engine";
import "./tool.css";

/** Each preset sets every control. The first one is the pattern the tool opens with. */
const PRESETS: readonly { value: string; label: string; settings: Settings }[] = [
  { value: "picket", label: "Picket", settings: { shape: "bar", count: 40, height: 100, gap: 38, rows: 6, rowGap: 5, offset: 50, wave: 0, mirror: false, ink: "#16233f", paper: "#f7f3ea", fade: 45, glow: 60, glowA: "#ff6b57", glowB: "#ffcf4a" } },
  { value: "morse", label: "Morse", settings: { shape: "pill", count: 12, height: 46, gap: 22, rows: 14, rowGap: 0, offset: 35, wave: 0, mirror: false, ink: "#101114", paper: "#ffffff", fade: 0, glow: 55, glowA: "#7c5cff", glowB: "#3fc8ff" } },
  { value: "beads", label: "Beads", settings: { shape: "dot", count: 26, height: 100, gap: 14, rows: 16, rowGap: 0, offset: 50, wave: 70, mirror: false, ink: "#1c6a52", paper: "#eef6ea", fade: 30, glow: 60, glowA: "#ffd24a", glowB: "#ff8fd2" } },
  { value: "scallop", label: "Scallop", settings: { shape: "arc", count: 9, height: 100, gap: 0, rows: 14, rowGap: 0, offset: 50, wave: 0, mirror: false, ink: "#c2491d", paper: "#fff1e2", fade: 35, glow: 65, glowA: "#ff7eb6", glowB: "#8b6cf6" } },
  { value: "tide", label: "Tide", settings: { shape: "bar", count: 72, height: 100, gap: 46, rows: 2, rowGap: 0, offset: 0, wave: 100, mirror: true, ink: "#0f6f68", paper: "#f0faf6", fade: 40, glow: 70, glowA: "#b18cff", glowB: "#5ab8ff" } },
  { value: "zipper", label: "Zipper", settings: { shape: "pill", count: 26, height: 62, gap: 40, rows: 8, rowGap: 0, offset: 50, wave: 0, mirror: true, ink: "#3b2a72", paper: "#f5f1ff", fade: 25, glow: 60, glowA: "#ff9a3d", glowB: "#ff5fa0" } },
];
const SHAPES: readonly { value: Shape; label: string }[] = [
  { value: "bar", label: "Bar" }, { value: "pill", label: "Pill" }, { value: "dot", label: "Dot" }, { value: "arc", label: "Arc" },
];
const NAMES: Record<Shape, string> = { bar: "rounded bars", pill: "pills", dot: "dots", arc: "arcs" };
/** Where the glow rests before anything moves it, and in the reduced-motion still. */
const REST: GlowAt = { x: 0.62, y: 0.44, time: 2 };

const REDUCED = "(prefers-reduced-motion: reduce)";
const watchMotion = (notify: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

export default function Tool({ embedded }: LabToolProps) {
  const [settings, setSettings] = useState(PRESETS[0].settings);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const [wallpaper, setWallpaper] = useState<"idle" | "set" | "failed">("idle");
  const reduced = useSyncExternalStore(watchMotion, () => window.matchMedia(REDUCED).matches, () => false);
  const paused = useLabPaused();
  const set = (patch: Partial<Settings>) => setSettings((now) => ({ ...now, ...patch }));

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maskRef = useRef<HTMLCanvasElement | null>(null);
  const glow = useRef<GlowAt>({ ...REST });
  /** Where the pointer is over the picture (0..1), while it is leading the glow. */
  const pointer = useRef<{ x: number; y: number } | null>(null);

  const draw = (remask = false) => {
    const canvas = canvasRef.current;
    const mask = maskRef.current;
    if (!canvas || !mask) return;
    if (remask) drawMask(mask, settings);
    paint(canvas, mask, settings, glow.current);
  };
  const show = useEffectEvent(draw);

  // The drawing buffer follows the container, and the shapes are laid out again for its size.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const mask = (maskRef.current ??= document.createElement("canvas"));
    const observer = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = mask.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
      canvas.height = mask.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      setSize([canvas.clientWidth, canvas.clientHeight]);
      show(true);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  // A changed setting redraws once, so the picture also responds while nothing is moving.
  useEffect(() => show(true), [settings]);

  // The frame loop: the glow eases after the pointer, or along its own slow path. It runs only
  // while the glow is on, motion is welcome, and both the tab and the tool's window are visible.
  const moving = !reduced && !paused && settings.glow > 0;
  useEffect(() => {
    if (!moving) return;
    let frame = 0;
    let before = 0;
    const tick = (now: number) => {
      const elapsed = before ? Math.min(now - before, 100) / 1000 : 0;
      before = now;
      const at = glow.current;
      at.time += elapsed;
      const lead = pointer.current;
      const target = lead ?? wander(at.time);
      const pull = 1 - Math.exp(-elapsed * (lead ? 7 : 1.2));
      at.x += (target.x - at.x) * pull;
      at.y += (target.y - at.y) * pull;
      show();
      frame = requestAnimationFrame(tick);
    };
    const restart = () => {
      cancelAnimationFrame(frame);
      before = 0;
      if (document.visibilityState === "visible") frame = requestAnimationFrame(tick);
    };
    restart();
    document.addEventListener("visibilitychange", restart);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [moving]);

  const lead = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const spot = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
    if (moving) pointer.current = spot;
    else if (event.type === "pointerdown") {
      // Nothing animates (reduced motion): a click sets the glow down, as one new still frame.
      Object.assign(glow.current, spot);
      draw();
    }
  };
  const release = () => {
    pointer.current = null;
  };

  const [width, height] = size;
  const scale = Math.max(2, 2560 / Math.max(width, height, 1));
  const png = [Math.round(width * scale), Math.round(height * scale)];
  const name = `pattern-${settings.shape}-${settings.count}x${settings.rows}`;

  const setDesktopWallpaper = () => {
    let saved = false;
    try {
      localStorage.setItem("lab:wallpaper", renderStill(settings, glow.current, 1920, 1200).toDataURL("image/jpeg", 0.86));
      window.dispatchEvent(new Event("lab:wallpaper"));
      saved = true;
    } catch {
      // Storage is full or blocked: the button says so.
    }
    setWallpaper(saved ? "set" : "failed");
    window.setTimeout(() => setWallpaper("idle"), 2400);
  };

  return (
    <ToolFrame
      tool="pattern"
      stage={
        <canvas
          ref={canvasRef}
          className="pl-canvas"
          role="img"
          aria-label={`Pattern of ${settings.rows} rows of ${NAMES[settings.shape]}, ${settings.count} to a row${settings.glow > 0 ? ", with a soft glow of colour showing through" : ""}`}
          onPointerDown={lead}
          onPointerMove={lead}
          onPointerLeave={release}
          onPointerCancel={release}
          onPointerUp={(event) => event.pointerType !== "mouse" && release()}
        />
      }
      controls={
        <>
          <Chips
            label="Presets"
            options={PRESETS}
            value={PRESETS.find((preset) => (Object.keys(settings) as (keyof Settings)[]).every((key) => preset.settings[key] === settings[key]))?.value}
            onPick={(value) => setSettings(PRESETS.find((preset) => preset.value === value)!.settings)}
          />
          <Group label="Shapes">
            <Segmented label="Shape" value={settings.shape} options={SHAPES} onChange={(shape) => set({ shape })} />
            <Slider label="Shapes per row" value={settings.count} min={4} max={96} onChange={(count) => set({ count })} />
            <Slider label="Shape height" value={settings.height} min={10} max={100} unit="%" onChange={(value) => set({ height: value })} />
            <Slider label="Shape spacing" value={settings.gap} min={0} max={90} unit="%" onChange={(gap) => set({ gap })} />
          </Group>
          <Group label="Rows">
            <Slider label="Number of rows" value={settings.rows} min={1} max={24} onChange={(rows) => set({ rows })} />
            <Slider label="Row spacing" value={settings.rowGap} min={0} max={60} unit="%" onChange={(rowGap) => set({ rowGap })} />
            <Slider label="Row offset" value={settings.offset} min={0} max={100} step={5} unit="%" onChange={(offset) => set({ offset })} />
            <Slider label="Wave" value={settings.wave} min={0} max={100} unit="%" onChange={(wave) => set({ wave })} />
            <Toggle label="Mirror every other row" checked={settings.mirror} onChange={(mirror) => set({ mirror })} />
          </Group>
          <Group label="Colour">
            <ColorField label="Shapes" value={settings.ink} onChange={(ink) => set({ ink })} />
            <ColorField label="Paper" value={settings.paper} onChange={(paper) => set({ paper })} />
            <Slider label="Fade" value={settings.fade} min={0} max={100} unit="%" onChange={(fade) => set({ fade })} />
          </Group>
          <Group label="Glow">
            <ColorField label="Glow one" value={settings.glowA} onChange={(glowA) => set({ glowA })} />
            <ColorField label="Glow two" value={settings.glowB} onChange={(glowB) => set({ glowB })} />
            <Slider label="Size" value={settings.glow} min={0} max={100} unit="%" onChange={(value) => set({ glow: value })} />
            <p className="pl-hint">
              {reduced ? "Click the picture to set the glow down." : "The glow follows the pointer over the picture."}
            </p>
          </Group>
          <Group label="Export">
            <p className="pl-hint">
              The picture as it is now: an SVG, or a <code>{png[0]} × {png[1]}</code> PNG. The CSS is a repeating tile, without the glow.
            </p>
          </Group>
        </>
      }
      footer={
        <>
          <Button primary onClick={() => download(`${name}.svg`, new Blob([toSvg(settings, glow.current, width, height)], { type: "image/svg+xml" }))}>
            Save SVG
          </Button>
          <Button onClick={() => download(`${name}.png`, renderStill(settings, glow.current, png[0], png[1]))}>Save PNG</Button>
          <CopyButton text={() => toCss(settings, width, height)}>Copy CSS</CopyButton>
          {embedded && (
            <Button onClick={setDesktopWallpaper}>
              <span aria-live="polite">
                {wallpaper === "set" ? "Wallpaper set" : wallpaper === "failed" ? "Could not save wallpaper" : "Set as desktop wallpaper"}
              </span>
            </Button>
          )}
        </>
      }
    />
  );
}
