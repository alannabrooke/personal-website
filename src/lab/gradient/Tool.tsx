"use client";

/**
 * Mesh Gradient: five colour points that drift and blend on the GPU (shader in engine.ts).
 * This file holds the controls, the frame loop and the exports. Animation time lives in a
 * ref and only advances while playing, so a paused picture is exactly what gets exported.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button, Chips, ColorField, CopyButton, Group, Segmented, Slider, ToolFrame, download } from "../kit";
import { useLabPaused, type LabToolProps } from "../views";
import { createRenderer, cssParts, renderStill, shufflePalette, toCss, type Renderer } from "./engine";
import "./tool.css";

/** A moment where the five points sit well apart: the opening frame and the reduced-motion still. */
const START = 78.5;
const PALETTE = ["#2b1a6e", "#b18cff", "#ffc38a", "#ff7eb6", "#58c8e8"];
/** Five colours each, darkest first. The first one is the palette the tool opens with. */
const PRESETS = [
  { value: "dusk", label: "Dusk", colors: PALETTE },
  { value: "lagoon", label: "Lagoon", colors: ["#06283d", "#1f8a9e", "#b6f0d8", "#3fd0c9", "#f7f3c8"] },
  { value: "citrus", label: "Citrus", colors: ["#7a1f00", "#ff7a1a", "#ffe066", "#ff3d6e", "#fff1d6"] },
  { value: "orchid", label: "Orchid", colors: ["#2a0a3d", "#c44dff", "#ffb3e6", "#6a5cff", "#ffe9f6"] },
  { value: "moss", label: "Moss", colors: ["#10240f", "#4f9d4a", "#d9e8a0", "#1f6b5a", "#f3f0d2"] },
] as const;
const SIZES = [
  { value: "qhd", label: "QHD", width: 2560, height: 1440 },
  { value: "4k", label: "4K", width: 3840, height: 2160 },
  { value: "phone", label: "Phone", width: 1080, height: 1920 },
  { value: "card", label: "Card", width: 1200, height: 630 },
] as const;
type SizeId = (typeof SIZES)[number]["value"];

const REDUCED = "(prefers-reduced-motion: reduce)";
const watchMotion = (notify: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const pixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);

export default function Tool({ embedded }: LabToolProps) {
  const [colors, setColors] = useState<string[]>(PALETTE);
  const [scheme, setScheme] = useState("");
  const [speed, setSpeed] = useState(0.6);
  const [warp, setWarp] = useState(0.5);
  const [softness, setSoftness] = useState(0.5);
  const [grain, setGrain] = useState(0.25);
  const [size, setSize] = useState<SizeId>("qhd");
  const [wallpaper, setWallpaper] = useState<"idle" | "set" | "failed">("idle");
  const [unsupported, setUnsupported] = useState(false);
  // Until the user chooses, play unless the system asks for reduced motion.
  const [choice, setChoice] = useState<boolean | null>(null);
  const reduced = useSyncExternalStore(watchMotion, () => window.matchMedia(REDUCED).matches, () => false);
  const playing = choice ?? !reduced;
  const paused = useLabPaused();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const timeRef = useRef(START);
  const look = useMemo(() => ({ colors, warp, softness, grain }), [colors, warp, softness, grain]);
  const target = SIZES.find((item) => item.value === size) ?? SIZES[0];

  // The renderer lives as long as the canvas; the drawing buffer follows the container.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = createRenderer(canvas);
    if (!renderer) {
      const frame = requestAnimationFrame(() => setUnsupported(true));
      return () => cancelAnimationFrame(frame);
    }
    rendererRef.current = renderer;
    const observer = new ResizeObserver(() => {
      const ratio = pixelRatio();
      const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
      const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      renderer.draw(timeRef.current, ratio);
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      renderer.destroy();
      rendererRef.current = null;
    };
  }, []);

  // A changed setting redraws once, so the picture also responds while paused.
  useEffect(() => {
    rendererRef.current?.setLook(look);
    rendererRef.current?.draw(timeRef.current, pixelRatio());
  }, [look]);

  // The frame loop runs only while something moves and both the tab and the tool's window are visible.
  // Time is kept in timeRef, so the picture picks up where it stopped.
  useEffect(() => {
    if (!playing || paused || speed <= 0 || unsupported) return;
    let frame = 0;
    let before = 0;
    const tick = (now: number) => {
      if (before) timeRef.current += (Math.min(now - before, 100) / 1000) * speed;
      before = now;
      rendererRef.current?.draw(timeRef.current, pixelRatio());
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
  }, [playing, paused, speed, unsupported]);

  const shuffle = () => {
    const next = shufflePalette();
    setColors(next.colors);
    setScheme(next.scheme);
  };

  const savePng = () => {
    const still = renderStill(look, timeRef.current, target.width, target.height);
    if (still) download(`mesh-gradient-${target.width}x${target.height}.png`, still);
  };

  const setDesktopWallpaper = () => {
    let saved = false;
    try {
      const still = renderStill(look, timeRef.current, 1920, 1200);
      if (still) {
        localStorage.setItem("lab:wallpaper", still.toDataURL("image/jpeg", 0.86));
        window.dispatchEvent(new Event("lab:wallpaper"));
        saved = true;
      }
    } catch {
      // Storage is full or blocked: the button says so.
    }
    setWallpaper(saved ? "set" : "failed");
    window.setTimeout(() => setWallpaper("idle"), 2400);
  };

  return (
    <ToolFrame
      tool="gradient"
      stage={
        <>
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={`Mesh gradient of five blended colours, ${playing && speed > 0 ? "drifting slowly" : "held still"}`}
            style={unsupported ? cssParts(look, START) : undefined}
          />
          {unsupported ? (
            <p className="mg-chip" role="status">WebGL is unavailable here, so this is the CSS version</p>
          ) : (
            !playing && <p className="mg-chip">Paused</p>
          )}
        </>
      }
      controls={
        <>
          <Group label="Colours">
            <Chips
              label="Palettes"
              options={PRESETS}
              value={PRESETS.find((preset) => preset.colors.every((color, index) => color === colors[index]))?.value}
              onPick={(value) => {
                setColors([...PRESETS.find((preset) => preset.value === value)!.colors]);
                setScheme("");
              }}
            />
            {colors.map((color, index) => (
              <ColorField
                key={index}
                label={`Colour ${index + 1}`}
                value={color}
                onChange={(value) => setColors((current) => current.map((item, i) => (i === index ? value : item)))}
              />
            ))}
            <Button onClick={shuffle}>Shuffle</Button>
            <p className="mg-hint" aria-live="polite">
              {scheme ? `A new ${scheme} palette, built in OKLCH.` : "Shuffle builds a harmony in OKLCH."}
            </p>
          </Group>
          <Group label="Motion">
            <Slider label="Speed" value={speed} min={0} max={2} step={0.05} unit="×" onChange={setSpeed} />
            <Slider label="Warp" value={warp} min={0} max={1} step={0.01} onChange={setWarp} />
            <Slider label="Softness" value={softness} min={0} max={1} step={0.01} onChange={setSoftness} />
            <Slider label="Grain" value={grain} min={0} max={1} step={0.01} onChange={setGrain} />
            <Button onClick={() => setChoice(!playing)}>{playing ? "Pause" : "Play"}</Button>
          </Group>
          <Group label="Export">
            <Segmented label="Size" value={size} options={SIZES} onChange={setSize} />
            <p className="mg-hint">
              <code>{target.width} × {target.height}</code> PNG of the frame on screen.
            </p>
          </Group>
        </>
      }
      footer={
        <>
          <Button primary disabled={unsupported} onClick={savePng}>Save PNG</Button>
          <CopyButton text={() => toCss(look, timeRef.current)}>Copy CSS</CopyButton>
          {embedded && (
            <Button disabled={unsupported} onClick={setDesktopWallpaper}>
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
