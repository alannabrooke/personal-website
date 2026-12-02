"use client";

import { useId, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { labTool, type LabSlug } from "./registry";
import "./kit.css";

/**
 * Shared furniture for Lab tools, so they look like one family and stay small.
 * Layout: <ToolFrame tool="slug" stage={...} controls={...} />. The stage is the picture.
 * The controls are a narrow white panel beside it (below it in a narrow container),
 * headed by the tool's mark, name and one line about it.
 */
export function ToolFrame({ tool, stage, controls, footer }: {
  tool: LabSlug;
  stage: ReactNode;
  controls: ReactNode;
  footer?: ReactNode;
}) {
  const { accent, title, kicker } = labTool(tool)!;
  return (
    <div className="lab-tool" style={{ "--lab-accent": accent } as CSSProperties}>
      <div className="lab-frame">
        <div className="lab-stage">{stage}</div>
        <div className="lab-controls">
          {/* The page heading or the window title already names the tool for a screen reader. */}
          <div className="lab-head" aria-hidden="true">
            <span className="lab-mark" />
            <strong>{title}</strong>
            <span>{kicker}</span>
          </div>
          {controls}
          {footer && <div className="lab-footer">{footer}</div>}
        </div>
      </div>
    </div>
  );
}

export function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="lab-group">
      <legend>{label}</legend>
      {children}
    </fieldset>
  );
}

export function Slider({ label, value, min, max, step = 1, unit = "", onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="lab-field">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{Number.isInteger(step) ? value : value.toFixed(2)}{unit}</output>
      {/* --fill paints the track black up to the thumb. */}
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ "--fill": `${((value - min) / (max - min || 1)) * 100}%` } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: readonly (T | { value: T; label: string })[];
  onChange: (value: T) => void;
}) {
  const items = options.map((option) => (typeof option === "string" ? { value: option, label: option } : option));
  // With nothing chosen (a custom value), the first option is the one Tab lands on.
  const chosen = Math.max(0, items.findIndex((item) => item.value === value));
  // One Tab stop for the group; the arrow keys move the choice and the focus together, as radios do.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : step ? (chosen + step + items.length) % items.length : -1;
    if (next < 0) return;
    event.preventDefault();
    onChange(items[next].value);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  };
  return (
    <div className="lab-field" role="radiogroup" aria-label={label}>
      <span className="lab-label" aria-hidden="true">{label}</span>
      <div className="lab-segmented" onKeyDown={onKeyDown}>
        {items.map((item, index) => (
          <button key={item.value} type="button" role="radio" aria-checked={item.value === value} tabIndex={index === chosen ? 0 : -1} onClick={() => onChange(item.value)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * A row of presets. Each chip sets several controls at once, and is marked as pressed
 * while the controls still match it.
 */
export function Chips<T extends string>({ label, options, value, onPick }: {
  label: string;
  options: readonly { value: T; label: string }[];
  /** The preset the controls match right now, if any. */
  value?: T;
  onPick: (value: T) => void;
}) {
  return (
    <div className="lab-chips" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" className="lab-chip" aria-pressed={option.value === value} onClick={() => onPick(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="lab-toggle">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="lab-color">
      <input id={id} type="color" value={value} onChange={(event) => onChange(event.target.value)} />
      <label htmlFor={id}>{label}</label>
      <code>{value}</code>
    </div>
  );
}

export function Button({ children, onClick, primary, disabled }: { children: ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <button type="button" className="lab-button" data-primary={primary || undefined} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

/** A button that copies text and says so for a moment (also to screen readers). */
export function CopyButton({ text, children = "Copy", primary }: { text: string | (() => string); children?: ReactNode; primary?: boolean }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  return (
    <button
      type="button"
      className="lab-button"
      data-primary={primary || undefined}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(typeof text === "function" ? text() : text);
          setState("done");
        } catch {
          setState("failed");
        }
        window.setTimeout(() => setState("idle"), 1600);
      }}
    >
      <span aria-live="polite">{state === "done" ? "Copied" : state === "failed" ? "Copy failed" : children}</span>
    </button>
  );
}

/** Saves a canvas, or any blob, as a file. */
export function download(name: string, source: HTMLCanvasElement | Blob) {
  const save = (blob: Blob | null) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement("a"), { href: url, download: name });
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  if (source instanceof Blob) save(source);
  else source.toBlob(save, "image/png");
}
