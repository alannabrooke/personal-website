"use client";

// Particle Portrait: a photo rebuilt from thousands of WebGL points that part around the pointer
// and drift back. This file is the panel and the stage chrome; the simulation lives in engine.ts.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Button, Group, Segmented, Slider, ToolFrame, download } from "../kit";
import { labTool } from "../registry";
import { useLabPaused, type LabToolProps } from "../views";
import { createEngine, type Crop, type Engine, type Settings } from "./engine";
import "./tool.css";

const accent = labTool("particles")!.accent;
const modes = ["Portrait", "Depth", "Scatter"] as const;
const tones = ["Photo", "Ink", "Duotone"] as const;
const defaults: Settings = { mode: "Portrait", tone: "Photo", density: 100, size: 1.2, force: 0.6 };
// Head and shoulders of the 2:3 studio portrait.
const portrait = { src: "/portraits/smile-800-v2.webp", crop: [0.08, 0.275, 0.74, 0.53] as Crop, label: "Portrait of Alanna, smiling, drawn with thousands of particles" };
const whole: Crop = [0, 0, 1, 1];
const moves: Record<string, readonly [number, number] | undefined> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

async function loadImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

export default function Tool({ embedded }: LabToolProps) {
  const host = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const engine = useRef<Engine | null>(null);
  const hint = useId();
  const [settings, setSettings] = useState(defaults);
  const [count, setCount] = useState(0);
  const [status, setStatus] = useState("");
  const [own, setOwn] = useState(false);
  const [dropping, setDropping] = useState(false);
  const patch = (change: Partial<Settings>) => setSettings((current) => ({ ...current, ...change }));

  useEffect(() => {
    const instance = createEngine(host.current!, ring.current!, accent, defaults, setCount);
    if (!instance) return;
    engine.current = instance;
    loadImage(portrait.src)
      .then((image) => engine.current === instance && instance.setImage(image, portrait.crop, portrait.label))
      .catch(() => engine.current === instance && setStatus("The portrait did not load."));
    return () => {
      engine.current = null;
      instance.destroy();
    };
  }, []);

  useEffect(() => engine.current?.set(settings), [settings]);
  const paused = useLabPaused();
  useEffect(() => engine.current?.setPaused(paused), [paused]);

  /** Reads a picture in this tab only: nothing is uploaded, and the object URL is dropped straight away. */
  async function show(src: string | Blob | undefined, crop: Crop, label: string, mine: boolean) {
    if (!src) return;
    const url = typeof src === "string" ? src : URL.createObjectURL(src);
    try {
      const image = await loadImage(url);
      engine.current?.setImage(image, crop, label);
      setOwn(mine);
      setStatus(mine ? "Your photo stays on this device." : "");
    } catch {
      setStatus("That file is not a picture this browser can read.");
    } finally {
      if (typeof src !== "string") URL.revokeObjectURL(url);
    }
  }
  const showOwn = (file: Blob | undefined) => void show(file, whole, "Your photo, drawn with thousands of particles", true);

  function onKeyDown(event: KeyboardEvent) {
    const move = moves[event.key], step = event.shiftKey ? 0.16 : 0.06;
    if (move) engine.current?.key(move[0] * step, move[1] * step);
    else if (event.key === "Enter" || event.key === " ") engine.current?.shatter();
    else return;
    event.preventDefault();
  }

  const stage = (
    <div
      className="pp-stage"
      data-embedded={embedded || undefined}
      data-dropping={dropping || undefined}
      tabIndex={0}
      role="application"
      aria-label="Particle stage"
      aria-describedby={hint}
      onKeyDown={onKeyDown}
      onDragOver={(event) => {
        event.preventDefault();
        setDropping(true);
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDropping(false);
        showOwn(event.dataTransfer.files[0]);
      }}
    >
      <div ref={host} className="pp-host" />
      <p className="pp-fallback">This one needs WebGL, and this browser has it switched off.</p>
      <span ref={ring} className="pp-ring" aria-hidden="true" />
      {count > 0 && <p className="pp-chip pp-count">{count.toLocaleString("en-GB")} points</p>}
      <p className="pp-chip pp-status" role="status">{status}</p>
      <p id={hint} className="pp-chip pp-hint">Drag through the picture. Arrow keys move a pointer, Enter shatters.</p>
    </div>
  );

  const controls = (
    <>
      <Group label="Form">
        <Segmented label="Mode" value={settings.mode} options={modes} onChange={(mode) => patch({ mode })} />
        <Segmented label="Colour" value={settings.tone} options={tones} onChange={(tone) => patch({ tone })} />
      </Group>
      <Group label="Particles">
        <Slider label="Density" value={settings.density} min={40} max={160} step={5} unit="%" onChange={(density) => patch({ density })} />
        <Slider label="Point size" value={settings.size} min={0.4} max={2.4} step={0.05} unit="×" onChange={(size) => patch({ size })} />
        <Slider label="Pointer force" value={settings.force} min={0} max={1} step={0.05} onChange={(force) => patch({ force })} />
      </Group>
      <Group label="Picture">
        <Button onClick={() => picker.current?.click()}>Use your own photo</Button>
        {own && <Button onClick={() => void show(portrait.src, portrait.crop, portrait.label, false)}>Back to Alanna</Button>}
        <input
          ref={picker}
          type="file"
          accept="image/*"
          hidden
          aria-label="Choose a photo"
          onChange={(event) => {
            showOwn(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <p className="pp-note">Or drop one on the stage. It is sampled in this tab and never uploaded.</p>
      </Group>
    </>
  );

  const footer = (
    <>
      <Button primary onClick={() => engine.current?.shatter()}>Shatter</Button>
      <Button onClick={() => engine.current && download("particle-portrait.png", engine.current.snapshot())}>Save PNG</Button>
    </>
  );

  return <ToolFrame tool="particles" stage={stage} controls={controls} footer={footer} />;
}
