"use client";

/** Pairs a live editorial specimen with contrast readouts and colour controls. */
import { useId, useMemo, useState, type CSSProperties } from "react";
import { Button, ColorField, CopyButton, Group, Segmented, Slider, ToolFrame } from "../kit";
import { labTool } from "../registry";
import type { LabToolProps } from "../views";
import { contrast, fontSizes, nearest, readHex, toCss, toHex, toLch, type LCH, type Target } from "./colour";
import "./tool.css";

const accent = labTool("contrast")!.accent;
const start = "#a45d80";
const targets = {
  aa: { metric: "wcag", value: 4.5 }, aaa: { metric: "wcag", value: 7 },
  lc60: { metric: "apca", value: 60 }, lc75: { metric: "apca", value: 75 }, lc90: { metric: "apca", value: 90 },
} as const satisfies Record<string, Target>;
const options = [
  { value: "aa", label: "AA" }, { value: "aaa", label: "AAA" }, { value: "lc60", label: "Lc 60" },
  { value: "lc75", label: "Lc 75" }, { value: "lc90", label: "Lc 90" },
] as const;
const arrows: Record<string, number | undefined> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
type Side = "Foreground" | "Background";
type Draft = { text: string; invalid?: boolean } | null;
const wcagRows = [["Normal", 4.5, 7], ["Large", 3, 4.5]] as const;
const floorTo = (n: number, places: number) => (Math.floor(n * 10 ** places) / 10 ** places).toFixed(places);

function ColourControl({ label, value, draft, edit, change }: {
  label: Side; value: string; draft: Draft; edit: (draft: Draft) => void; change: (hex: string) => void;
}) {
  const id = useId();
  const commit = () => {
    if (!draft) return;
    const hex = readHex(draft.text);
    if (hex) change(hex);
    else edit({ ...draft, invalid: true });
  };
  return <div className="ct-colour">
    <ColorField label={label} value={value} onChange={change} />
    <input type="text" aria-label={`${label} hex`} aria-invalid={draft?.invalid || undefined}
      aria-describedby={draft?.invalid ? id : undefined} autoComplete="off" spellCheck={false} value={draft?.text ?? value}
      onChange={(event) => {
        const text = event.target.value;
        const hex = readHex(text, false);
        if (hex) change(hex);
        edit({ text });
      }} onBlur={commit} onKeyDown={(event) => {
        if (event.key === "Enter") commit();
        if (event.key === "Escape" && draft) { event.stopPropagation(); edit(null); }
      }} />
    {draft?.invalid && <small className="ct-error" id={id}>Enter a 3 or 6 digit hex colour.</small>}
    <div className="ct-copy">
      <CopyButton text={value}>Copy hex<span className="ct-sr"> for {label.toLowerCase()}</span></CopyButton>
      <CopyButton text={() => toCss(value)}>Copy OKLCH<span className="ct-sr"> for {label.toLowerCase()}</span></CopyButton>
    </div>
  </div>;
}

function Mark({ pass }: { pass: boolean }) {
  return <span className="ct-mark" data-pass={pass}><span aria-hidden="true">{pass ? "✓" : "×"}</span> {pass ? "Pass" : "Fail"}</span>;
}

function Specimen({ fg, bg }: { fg: string; bg: string }) {
  return <section aria-label="Colour pair specimen" className="ct-specimen" style={{ color: fg, backgroundColor: bg }}>
    <div className="ct-specimen-top">
      <span>FIELD NOTES / 01</span>
      <svg viewBox="0 0 36 36" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d="M18 2v32M2 18h32M6.7 6.7l22.6 22.6m0-22.6L6.7 29.3" /><circle cx="18" cy="18" r="10" />
      </svg>
    </div>
    <h2>In a different light.</h2>
    <p>Colour sets the mood. Contrast makes the words worth staying for.</p>
    <div className="ct-specimen-bottom"><span className="ct-sample-button">Read the notes <span aria-hidden="true">↗</span></span><small>2 MIN READ</small></div>
  </section>;
}

export default function Tool({ embedded = false }: LabToolProps) {
  const [fg, setFg] = useState(() => ({ hex: start, lch: toLch(start) }));
  const [bg, setBg] = useState("#f8eedf");
  const [draftFg, editFg] = useState<Draft>(null);
  const [draftBg, editBg] = useState<Draft>(null);
  const [target, setTarget] = useState<keyof typeof targets>("aa");
  const { ratio, lc } = contrast(fg.hex, bg);
  const sizes = fontSizes(lc);
  const result = useMemo(() => nearest(fg.hex, bg, fg.lch, targets[target]), [fg, bg, target]);
  const changeFg = (hex: string, lch: LCH = toLch(hex)) => { setFg({ hex, lch }); editFg(null); };
  const changeBg = (hex: string) => { setBg(hex); editBg(null); };
  const changeLight = (value: number) => {
    const lch = { ...fg.lch, l: value / 100 };
    changeFg(toHex(lch), lch);
  };
  const targetValue = targets[target].metric === "wcag" ? `${targets[target].value}:1` : `|Lc| ${targets[target].value}`;

  return <ToolFrame accent={accent} stage={
    <div className="ct-stage" data-embedded={embedded || undefined} tabIndex={0} role="region" aria-label="Contrast preview and results">
      <div className="ct-eyebrow"><span>Pair analysis</span><span>sRGB / 8 bit</span></div>
      <div className="ct-metrics">
        <section className="ct-metric" aria-label="WCAG 2 contrast">
          <div className="ct-eyebrow">WCAG 2.x</div>
          <div className="ct-score">{floorTo(ratio, 2)}<small>:1</small></div>
          <table aria-label="WCAG text thresholds" className="ct-wcag">
            <thead><tr><th scope="col">Text</th><th scope="col">AA</th><th scope="col">AAA</th></tr></thead>
            <tbody>{wcagRows.map(([name, aa, aaa]) => <tr key={name}><th scope="row">{name}</th>
              <td><Mark pass={ratio >= aa} /></td><td><Mark pass={ratio >= aaa} /></td></tr>)}</tbody>
          </table>
        </section>
        <section className="ct-metric" aria-label="APCA lightness contrast">
          <div className="ct-eyebrow">APCA</div>
          <div className="ct-score">{lc > 0 ? "+" : lc < 0 ? "−" : ""}{floorTo(Math.abs(lc), 1)} <small>Lc</small></div>
          <p>{lc > 0 ? "Dark on light" : lc < 0 ? "Light on dark" : "Below the APCA contrast floor"}</p>
          <p className="ct-muted">Readability guidance, not a WCAG pass.</p>
        </section>
      </div>
      <Specimen fg={fg.hex} bg={bg} />
      <section className="ct-guide" aria-label="APCA text guidance">
        <div className="ct-eyebrow"><span>APCA type guide</span><span>Min. size by weight</span></div>
        {sizes ? <><table aria-label="Minimum readable size by font weight">
          <thead><tr>{[400, 500, 600, 700].map((weight) => <th scope="col" key={weight}>{weight}</th>)}</tr></thead>
          <tbody><tr>{sizes.map((size, i) => <td key={i}>{size} px</td>)}</tr></tbody>
        </table><p className="ct-muted">Barlow reference. For body text, add 15 Lc to requirements below Lc 75.</p></>
          : <p>Under |Lc| 30. Not recommended for reading.</p>}
      </section>
    </div>
  } controls={<div className="ct-controls">
    <Group label="Colour pair">
      <ColourControl label="Foreground" value={fg.hex} draft={draftFg} edit={editFg} change={changeFg} />
      <ColourControl label="Background" value={bg} draft={draftBg} edit={editBg} change={changeBg} />
      <Button onClick={() => { changeFg(bg); changeBg(fg.hex); }}><span aria-hidden="true">⇄ </span>Swap colours</Button>
    </Group>
    <Group label="OKLCH adjustment">
      <Slider label="Foreground lightness" value={Math.round(fg.lch.l * 10000) / 100} min={0} max={100} step={0.01} unit="%" onChange={changeLight} />
    </Group>
    <Group label="Nearest passing colour">
      <div onKeyDown={(event) => {
        const offset = arrows[event.key];
        if (offset === undefined && event.key !== "Home" && event.key !== "End") return;
        const radios = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
        const index = radios.findIndex((radio) => radio === event.target);
        if (index < 0) return;
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? radios.length - 1 : (index + (offset ?? 0) + radios.length) % radios.length;
        radios[next].focus();
        setTarget(options[next].value);
      }}>
        <Segmented label="Target · WCAG or APCA" value={target} options={options} onChange={setTarget} />
      </div>
      <div className="ct-suggestion" style={{ "--ct-swatch": result.kind === "suggestion" ? result.hex : fg.hex } as CSSProperties}>
        {result.kind === "suggestion" ? <Button primary onClick={() => changeFg(result.hex, { ...fg.lch, l: result.l })}>
          <span className="ct-swatch" aria-hidden="true" />Apply {result.hex}
        </Button> : <p role="status">{result.kind === "current" ? `✓ Already meets ${targetValue}` : `× ${targetValue} is out of reach on this background`}</p>}
        <small>{result.kind === "suggestion" ? `Target ${targetValue} · ` : ""}Hue is held. Chroma is reduced only to fit sRGB.</small>
      </div>
    </Group>
  </div>} footer={<div className="ct-sources">
    <a href="https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html" target="_blank" rel="noreferrer">WCAG criteria ↗</a>
    <a href="https://apcaw3.myndex.com/" target="_blank" rel="noreferrer">APCA 0.0.98G-4g ↗</a>
  </div>} />;
}
