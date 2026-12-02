"use client";

/**
 * ASCII Studio: a picture typed out in glyphs, live. This file is the panel: it owns the settings,
 * the three sources (portrait, a local image, the camera) and the exports. The drawing is in engine.ts.
 * The camera is only asked for on a button press, and is released on stop, on unmount, when the tab
 * hides and when the tool's desktop window is minimized or the desktop locks.
 */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button, CopyButton, Group, Segmented, Slider, Toggle, ToolFrame, download } from "../kit";
import { labTool } from "../registry";
import { useLabPaused, type LabToolProps } from "../views";
import { RAMPS, createEngine, type Colour, type Engine } from "./engine";
import "./tool.css";

type RampName = keyof typeof RAMPS;
type Still = { image: HTMLImageElement; kind: "portrait" | "image" };

const ACCENT = labTool("ascii")?.accent ?? "#7ee787";
const PORTRAIT = "/portraits/calm-800.webp";
const RAMP_OPTIONS = [
  { value: "standard", label: "Standard" },
  { value: "blocks", label: "Blocks" },
  { value: "dots", label: "Dots" },
  { value: "binary", label: "Binary" },
] as const satisfies readonly { value: RampName; label: string }[];
const COLOUR_OPTIONS = [
  { value: "phosphor", label: "Green" },
  { value: "amber", label: "Amber" },
  { value: "paper", label: "Paper" },
  { value: "source", label: "Source" },
] as const satisfies readonly { value: Colour; label: string }[];
const COLOUR_NAMES: Record<Colour, string> = { phosphor: "phosphor green on black", amber: "amber on black", paper: "ink on paper", source: "the picture's own colours" };
const SOURCE_NAMES = { portrait: "Portrait", image: "Your image", camera: "Live camera" };

export default function Tool({ embedded }: LabToolProps) {
  const fitRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stillRef = useRef<Still | null>(null);
  const rampId = useId();
  const paused = useLabPaused();
  const pausedRef = useRef(paused);

  const [columns, setColumns] = useState(120);
  const [ramp, setRamp] = useState<string>(RAMPS.standard);
  const [contrast, setContrast] = useState(1.25);
  const [invert, setInvert] = useState(false);
  const [colour, setColour] = useState<Colour>("phosphor");
  const [crt, setCrt] = useState(false);
  const [source, setSource] = useState<keyof typeof SOURCE_NAMES>("portrait");
  const [grid, setGrid] = useState("");
  const [note, setNote] = useState("");
  const [dropping, setDropping] = useState(false);

  const releaseCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  /** Stops the camera and goes back to the last still picture. */
  const stopCamera = useCallback(() => {
    if (!streamRef.current) return;
    releaseCamera();
    engineRef.current?.setPicture(stillRef.current?.image ?? null);
    setSource(stillRef.current?.kind ?? "portrait");
  }, [releaseCamera]);

  const showStill = useCallback((url: string, kind: Still["kind"]) => {
    const engine = engineRef.current;
    const image = new Image();
    const settle = () => {
      if (kind === "image") URL.revokeObjectURL(url);
      return engine !== null && engineRef.current === engine; // false once the tool has unmounted
    };
    image.onload = () => {
      if (!settle() || !engine) return;
      releaseCamera();
      stillRef.current = { image, kind };
      engine.setPicture(image);
      setSource(kind);
      setNote("");
    };
    image.onerror = () => {
      if (settle()) setNote("That picture could not be read as an image.");
    };
    image.src = url;
  }, [releaseCamera]);

  const openFile = (file: File | undefined) => {
    if (!file) return;
    if (file.type.startsWith("image/")) showStill(URL.createObjectURL(file), "image");
    else setNote("Only image files can be converted.");
  };

  const startCamera = async () => {
    const engine = engineRef.current;
    const video = videoRef.current;
    if (!engine || !video || !navigator.mediaDevices?.getUserMedia) {
      setNote("This browser cannot reach a camera from here.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } } });
      // The answer can arrive after the tool was closed, hidden or locked away: do not keep the camera then.
      if (engineRef.current !== engine || document.visibilityState === "hidden" || pausedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      releaseCamera();
      streamRef.current = stream;
      stream.getVideoTracks()[0]?.addEventListener("ended", stopCamera);
      video.srcObject = stream;
      await video.play();
      if (streamRef.current !== stream) return; // stopped while it was starting
      engine.setPicture(video, true);
      setSource("camera");
      setNote("Camera is live. Frames never leave this device.");
    } catch (error) {
      stopCamera();
      const name = error instanceof DOMException ? error.name : "";
      if (name === "AbortError") return;
      setNote(name === "NotAllowedError" || name === "SecurityError"
        ? "Camera access was declined. Allow it in the browser's site settings to try again."
        : "No camera could be started on this device.");
    }
  };

  // Engine, container size and tab visibility, for the life of the component.
  useEffect(() => {
    const canvas = canvasRef.current;
    const box = fitRef.current;
    if (!canvas || !box) return;
    const engine = createEngine(canvas, (cols, rows) => setGrid(`${cols} × ${rows}`));
    engineRef.current = engine;
    const observer = new ResizeObserver(([entry]) => engine.resize(entry.contentRect.width, entry.contentRect.height, window.devicePixelRatio));
    observer.observe(box);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") stopCamera();
    };
    document.addEventListener("visibilitychange", onVisibility);
    showStill(PORTRAIT, "portrait");
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      releaseCamera();
      engine.dispose();
      engineRef.current = null;
    };
  }, [releaseCamera, showStill, stopCamera]);

  // The window was minimized or the desktop locked: nobody is watching, so the camera goes off.
  useEffect(() => {
    pausedRef.current = paused;
    if (paused) stopCamera();
  }, [paused, stopCamera]);

  useEffect(() => {
    engineRef.current?.setLook({ columns, ramp, contrast, invert, colour });
  }, [columns, ramp, contrast, invert, colour]);

  const live = source === "camera";
  const preset: RampName | "custom" = RAMP_OPTIONS.find((option) => RAMPS[option.value] === ramp)?.value ?? "custom";

  const stage = (
    <div
      className="ascii-stage"
      data-colour={colour}
      data-crt={crt || undefined}
      data-drop={dropping || undefined}
      data-embedded={embedded || undefined}
      onDragOver={(event) => {
        event.preventDefault();
        setDropping(true);
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDropping(false);
        openFile(event.dataTransfer.files[0]);
      }}
    >
      <div className="ascii-fit" ref={fitRef}>
        <canvas
          ref={canvasRef}
          className="ascii-canvas"
          role="img"
          aria-label={`ASCII art of ${SOURCE_NAMES[source].toLowerCase()}, ${columns} characters wide, in ${COLOUR_NAMES[colour]}`}
        />
      </div>
      <div className="ascii-crt" aria-hidden="true" />
      <p className="ascii-hud">
        <span data-live={live || undefined}>{SOURCE_NAMES[source]}</span>
        <span>{dropping ? "Drop to convert" : grid}</span>
      </p>
      <video ref={videoRef} className="ascii-video" muted playsInline aria-hidden="true" />
    </div>
  );

  const controls = (
    <>
      <Group label="Source">
        <div className="ascii-row">
          <Button onClick={() => showStill(PORTRAIT, "portrait")}>Portrait</Button>
          <Button onClick={() => fileRef.current?.click()}>Open image</Button>
          <Button primary={live} onClick={() => (live ? stopCamera() : void startCamera())}>{live ? "Stop camera" : "Camera"}</Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            openFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <p className="ascii-note" role="status">{note || "Drop an image on the picture, or open one. Nothing is uploaded."}</p>
      </Group>
      <Group label="Glyphs">
        <Slider label="Columns" value={columns} min={40} max={200} step={2} onChange={setColumns} />
        <Segmented
          label="Ramp"
          value={preset}
          options={RAMP_OPTIONS}
          onChange={(name) => {
            if (name !== "custom") setRamp(RAMPS[name]);
          }}
        />
        <div className="lab-field">
          <label htmlFor={rampId}>Custom ramp, light to dense</label>
          <input id={rampId} className="ascii-ramp" type="text" value={ramp} maxLength={64} spellCheck={false} autoComplete="off" onChange={(event) => setRamp(event.target.value)} />
        </div>
      </Group>
      <Group label="Tone">
        <Slider label="Contrast" value={contrast} min={0.5} max={2.5} step={0.05} unit="×" onChange={setContrast} />
        <Toggle label="Invert" checked={invert} onChange={setInvert} />
      </Group>
      <Group label="Display">
        <Segmented label="Colour" value={colour} options={COLOUR_OPTIONS} onChange={setColour} />
        <Toggle label="CRT scanlines" checked={crt} onChange={setCrt} />
      </Group>
    </>
  );

  const footer = (
    <>
      <CopyButton primary text={() => engineRef.current?.text() ?? ""}>Copy text</CopyButton>
      <Button onClick={() => download("ascii-studio.txt", new Blob([engineRef.current?.text() ?? ""], { type: "text/plain;charset=utf-8" }))}>Save .txt</Button>
      <Button
        onClick={() => {
          const shot = engineRef.current?.snapshot();
          if (shot) download("ascii-studio.png", shot);
        }}
      >
        Save PNG
      </Button>
    </>
  );

  return <ToolFrame accent={ACCENT} stage={stage} controls={controls} footer={footer} />;
}
