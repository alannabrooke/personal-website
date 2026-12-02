"use client";

// Pairs an editable type specimen with fluid scale controls, a plot and CSS exports.
import { useId, useState, type CSSProperties } from "react";
import { CopyButton, Group, Slider, ToolFrame } from "../kit";
import { labTool } from "../registry";
import type { LabToolProps } from "../views";
import { buildScale, exportScale, type ScaleStep } from "./scale";
import "./tool.css";

const accent = labTool("type-scale")!.accent;
const ratios = [
  ["Minor Third", 1.2],
  ["Major Third", 1.25],
  ["Perfect Fourth", 1.333],
  ["Golden", 1.618],
] as const;

type Endpoint = { width: number; base: number; ratio: string; custom: number };
const start = { width: 360, base: 16, ratio: "1.2", custom: 1.2 };
const end = { width: 1440, base: 18, ratio: "1.333", custom: 1.333 };
const ratioValue = ({ ratio, custom }: Endpoint) => ratio === "custom" ? custom : Number(ratio);
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function NumberField({ label, value, min, max, step = 1, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const round = (number: number) => Number((Math.round(number / step) * step).toFixed(3));
  return (
    <label className="ts-field">
      <span>{label}</span>
      <input type="number" min={min} max={max} step={step} value={draft ?? value}
        onChange={(event) => {
          const { value: text, valueAsNumber: number } = event.currentTarget;
          setDraft(text);
          if (number >= min && number <= max) onChange(round(number));
        }}
        onBlur={(event) => {
          const number = event.currentTarget.valueAsNumber;
          if (Number.isFinite(number)) onChange(clamp(round(number), min, max));
          setDraft(null);
        }}
        onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
      />
    </label>
  );
}

function EndpointFields({ label, value, min, max, onChange }: {
  label: string; value: Endpoint; min: number; max: number; onChange: (patch: Partial<Endpoint>) => void;
}) {
  return (
    <Group label={label}>
      <div className="ts-pair">
        <NumberField label="Width (px)" value={value.width} min={min} max={max} onChange={(width) => onChange({ width })} />
        <NumberField label="Base (px)" value={value.base} min={8} max={72} step={0.1} onChange={(base) => onChange({ base })} />
      </div>
      <label className="ts-field">
        <span>Scale ratio</span>
        <select value={value.ratio} onChange={(event) => onChange({ ratio: event.target.value })}>
          {ratios.map(([name, ratio]) => <option key={name} value={ratio}>{name} · {ratio}</option>)}
          <option value="custom">Custom ratio</option>
        </select>
      </label>
      {value.ratio === "custom" && (
        <NumberField label="Custom ratio" value={value.custom} min={1} max={2} step={0.001}
          onChange={(custom) => onChange({ custom })} />
      )}
    </Group>
  );
}

function GrowthChart({ steps, minWidth, maxWidth, preview }: {
  steps: ScaleStep[]; minWidth: number; maxWidth: number; preview: number;
}) {
  const top = Math.ceil(Math.max(...steps.flatMap(({ from, to }) => [from, to])) / 8) * 8;
  const y = (value: number) => 96 - 92 * value / top;
  const cursor = 2 + 96 * (preview - minWidth) / (maxWidth - minWidth);

  return (
    <figure className="ts-chart">
      <figcaption><span>Growth plot</span><span>Font size / viewport</span></figcaption>
      <div className="ts-graph">
        <div className="ts-y-axis" aria-hidden="true">
          <span>{top}px</span><span>{top / 2}</span><span>0</span>
        </div>
        <svg role="img" aria-label={`Font sizes between ${minWidth} and ${maxWidth} pixels, with a marker at ${preview} pixels`}
          viewBox="0 0 100 100" preserveAspectRatio="none">
          {[0, top / 2, top].map((tick) => (
            <line key={tick} className="ts-grid-line" x1="2" x2="98" y1={y(tick)} y2={y(tick)} />
          ))}
          <line className="ts-cursor" x1={cursor} x2={cursor} y1="0" y2="100" />
          {steps.map(({ index, from, to, size }) => (
            <g key={index} className={index === 0 ? "ts-curve ts-curve-base" : "ts-curve"}>
              <line x1="2" x2="98" y1={y(from)} y2={y(to)} />
              <line className="ts-point" x1={cursor} x2={cursor} y1={y(size)} y2={y(size) + 0.001} />
            </g>
          ))}
        </svg>
        <div className="ts-x-axis" aria-hidden="true"><span>{minWidth}px</span><span>{maxWidth}px</span></div>
      </div>
    </figure>
  );
}

export default function Tool({ embedded }: LabToolProps) {
  const [min, setMin] = useState<Endpoint>(start);
  const [max, setMax] = useState<Endpoint>(end);
  const [above, setAbove] = useState(4);
  const [below, setBelow] = useState(2);
  const [width, setWidth] = useState(900);
  const [sample, setSample] = useState("Letters in motion");
  const headingId = useId();
  const preview = clamp(width, min.width, max.width);
  const steps = buildScale(
    { ...min, ratio: ratioValue(min) }, { ...max, ratio: ratioValue(max) }, above, below, preview,
  );
  const css = exportScale(steps, false);

  return (
    <ToolFrame accent={accent}
      stage={
        <section className="ts-stage" data-embedded={embedded || undefined} aria-labelledby={headingId}>
          <header className="ts-masthead">
            <div>
              <p className="ts-kicker">Fluid typography</p>
              <h2 id={headingId}>Type specimen</h2>
            </div>
            <div className="ts-readout"><span>Viewport</span><strong>{preview}<small> px</small></strong></div>
          </header>
          <div className="ts-rows" role="region" aria-label="Specimen rows" tabIndex={0}
            style={{ "--ts-vw": `${preview / 100}px` } as CSSProperties}>
            <ol role="list" aria-label="Type scale steps" reversed start={above}>
              {steps.map(({ index, size, previewClamp }) => (
                <li key={index} className="ts-row" data-base={index === 0 || undefined}>
                  <div className="ts-meta"><code>--step-{index}</code><span>{Number(size.toFixed(2))} px</span></div>
                  <div className="ts-sample" style={{ fontSize: previewClamp }}>
                    {sample || "Aa"}
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <GrowthChart steps={steps} minWidth={min.width} maxWidth={max.width} preview={preview} />
        </section>
      }
      controls={
        <>
          <Group label="Specimen">
            <Slider label="Preview width" value={preview} min={min.width} max={max.width} unit=" px" onChange={setWidth} />
            <label className="ts-field">
              <span>Specimen text</span>
              <input type="text" value={sample} maxLength={120} onChange={(event) => setSample(event.target.value)} />
            </label>
          </Group>
          <EndpointFields label="Minimum viewport" value={min} min={200} max={max.width - 1}
            onChange={(patch) => setMin((current) => ({ ...current, ...patch }))} />
          <EndpointFields label="Maximum viewport" value={max} min={min.width + 1} max={3840}
            onChange={(patch) => setMax((current) => ({ ...current, ...patch }))} />
          <Group label="Scale steps">
            <div className="ts-pair">
              <Slider label="Below base" value={below} min={0} max={4} onChange={setBelow} />
              <Slider label="Above base" value={above} min={0} max={6} onChange={setAbove} />
            </div>
          </Group>
        </>
      }
      footer={
        <>
          <CopyButton text={css} primary>Copy CSS</CopyButton>
          <CopyButton text={() => exportScale(steps, true)}>Copy Tailwind 4</CopyButton>
          <details className="ts-output">
            <summary>View CSS <span>16 px / rem</span></summary>
            <pre tabIndex={0} aria-label="Generated CSS"><code>{css}</code></pre>
          </details>
        </>
      }
    />
  );
}
