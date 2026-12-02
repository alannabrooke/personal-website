"use client";

// Poster Machine: a seeded generative poster, drawn as inline SVG so the export is vector.
// engine.ts turns the settings into a list of SVG elements. This file renders them, wires the
// controls, and serialises the same DOM node for the SVG download and the 2x PNG.
import { createElement, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Button, Group, Segmented, Slider, Toggle, ToolFrame, download } from "../kit";
import { labTool } from "../registry";
import type { LabToolProps } from "../views";
import { buildPoster, compositions, palettes, type El, type Format, type Settings } from "./engine";
import "./tool.css";

const accent = labTool("poster")!.accent;
const SEEDS = 10000;
const initial: Settings = {
  seed: 2026, composition: "auto", palette: -1, format: "a", density: 3, title: "Alanna Brooke", subtitle: "Portfolio 2026",
};
const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
const compositionOptions = (["auto", ...compositions] as const).map((value) => ({ value, label: capital(value) }));
const formatOptions: { value: Format; label: string }[] = [
  { value: "a", label: "A-series" }, { value: "square", label: "Square" }, { value: "story", label: "9:16" },
];
const render = (node: El, key: number): ReactNode =>
  createElement(node.tag, { key, ...node.attrs }, node.text ?? node.kids?.map(render));

export default function Tool({ embedded }: LabToolProps) {
  const [settings, setSettings] = useState(initial);
  const [grid, setGrid] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const seedId = useId(), noteId = useId();
  const set = (patch: Partial<Settings>) => setSettings((now) => ({ ...now, ...patch }));
  const step = (by: number) => setSettings((now) => ({ ...now, seed: (now.seed + by + SEEDS) % SEEDS }));

  const poster = buildPoster(settings);
  const number = String(settings.seed).padStart(4, "0");
  const summary = `${capital(poster.composition)} composition in the ${poster.palette} palette`;

  // A standalone copy of the poster on screen: explicit size, no guides, no page-only attributes.
  const markup = () => {
    const copy = svg.current!.cloneNode(true) as SVGSVGElement;
    copy.querySelector("[data-guides]")?.remove();
    for (const name of ["class", "style", "role", "aria-label"]) copy.removeAttribute(name);
    copy.setAttribute("width", String(poster.width));
    copy.setAttribute("height", String(poster.height));
    return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(copy)}`], { type: "image/svg+xml" });
  };
  const name = `poster-${number}-${poster.composition}`;
  const savePng = () => {
    const url = URL.createObjectURL(markup());
    const image = new Image();
    image.onload = () => {
      const canvas = Object.assign(document.createElement("canvas"), { width: poster.width * 2, height: poster.height * 2 });
      canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      download(`${name}.png`, canvas);
    };
    image.onerror = () => URL.revokeObjectURL(url);
    image.src = url;
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!by || event.target !== event.currentTarget) return;
    event.preventDefault();
    step(by);
  };

  return (
    <ToolFrame accent={accent}
      stage={
        <div className="pm-wall" data-embedded={embedded || undefined} tabIndex={0} role="group"
          aria-label="Poster preview" aria-describedby={noteId} aria-keyshortcuts="ArrowLeft ArrowRight" onKeyDown={onKey}>
          <div className="pm-hang">
            <svg key={`${settings.seed} ${settings.composition} ${settings.palette} ${settings.format}`} ref={svg}
              className="pm-poster" viewBox={`0 0 ${poster.width} ${poster.height}`} role="img"
              aria-label={`Poster number ${settings.seed}: ${summary}, with the title ${settings.title || "left blank"}`}
              style={{ "--pm-ratio": poster.width / poster.height } as CSSProperties}>
              <rect width={poster.width} height={poster.height} fill={poster.background} />
              {poster.els.map(render)}
              {grid && <g data-guides="" opacity="0.75">{poster.guides.map(render)}</g>}
            </svg>
          </div>
          <p id={noteId} className="pm-note">
            <span aria-live="polite">No. {number} / {poster.composition} / {poster.palette}</span>
            <span>Left and right arrows change the seed</span>
          </p>
        </div>
      }
      controls={
        <>
          <Group label="Edition">
            <div className="pm-field">
              <label htmlFor={seedId}>Seed</label>
              <div className="pm-seed">
                <Button onClick={() => step(-1)}>Previous</Button>
                <input id={seedId} type="number" min={0} max={SEEDS - 1} step={1} value={settings.seed}
                  onChange={(event) => {
                    const value = event.currentTarget.valueAsNumber;
                    if (Number.isFinite(value)) set({ seed: Math.min(SEEDS - 1, Math.max(0, Math.round(value))) });
                  }} />
                <Button onClick={() => step(1)}>Next</Button>
              </div>
            </div>
          </Group>
          <Group label="Design">
            <div className="pm-wrap">
              <Segmented label="Composition" value={settings.composition} options={compositionOptions}
                onChange={(composition) => set({ composition })} />
            </div>
            <div className="lab-field" role="radiogroup" aria-label="Palette">
              <span className="lab-label">Palette</span>
              <output>{settings.palette < 0 ? `Auto: ${poster.palette}` : poster.palette}</output>
              <div className="pm-swatches">
                <button type="button" role="radio" aria-checked={settings.palette < 0} aria-label="Auto, chosen by the seed"
                  title="Auto" onClick={() => set({ palette: -1 })}>A</button>
                {palettes.map(({ name: label, paper, ink, colours }, index) => (
                  <button key={label} type="button" role="radio" aria-checked={settings.palette === index} aria-label={label}
                    title={label} onClick={() => set({ palette: index })}
                    style={{ background: `linear-gradient(135deg, ${paper} 50%, ${colours[0]} 50% 75%, ${colours[1] ?? ink} 75%)` }} />
                ))}
              </div>
            </div>
            <Segmented label="Format" value={settings.format} options={formatOptions} onChange={(format) => set({ format })} />
            <Slider label="Density" value={settings.density} min={1} max={5} onChange={(density) => set({ density })} />
            <Toggle label="Show the construction grid" checked={grid} onChange={setGrid} />
          </Group>
          <Group label="Type">
            <label className="pm-field">
              <span>Title</span>
              <input type="text" maxLength={48} value={settings.title} onChange={(event) => set({ title: event.target.value })} />
            </label>
            <label className="pm-field">
              <span>Subtitle</span>
              <input type="text" maxLength={36} value={settings.subtitle} onChange={(event) => set({ subtitle: event.target.value })} />
            </label>
          </Group>
        </>
      }
      footer={
        <>
          <Button primary onClick={() => download(`${name}.svg`, markup())}>Save SVG</Button>
          <Button onClick={savePng}>Save PNG</Button>
        </>
      }
    />
  );
}
