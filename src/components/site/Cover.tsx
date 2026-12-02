import type { CSSProperties } from "react";
import { cx } from "@/lib/cx";

/**
 * A generative cover: a small Swiss poster drawn from a seed and one colour.
 * It stands in for project imagery, so the same seed always gives the same picture.
 * Rendered on the server as inline SVG (a handful of paths), no client code.
 */

const W = 1200;
const H = 800;
const U = 200; // one tile: the cover is a 6 by 4 grid

/** "base" is the project colour itself; the others are mixed from it in site.css. */
type Tone = "base" | "deep" | "pale" | "ink" | "paper";
type Shape = [tone: Tone, d: string];
type Random = () => number;

/** FNV-1a into mulberry32: tiny, and good enough to make pictures. */
function seeded(seed: string): Random {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const int = (next: Random, from: number, to: number) => from + Math.floor(next() * (to - from + 1));
const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
const disc = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
/** A quarter disc with its corner at (x, y), opening towards (dx, dy). */
const quarter = (x: number, y: number, dx: number, dy: number, r: number) =>
  `M${x} ${y}h${dx * r}a${r} ${r} 0 0 ${dx * dy > 0 ? 1 : 0} ${-dx * r} ${dy * r}z`;

/** Shapes that never overlap can share one path per tone, which keeps the markup short. */
function byTone(add: (put: (tone: Tone, d: string) => void) => void): Shape[] {
  const paths = new Map<Tone, string>();
  add((tone, d) => paths.set(tone, (paths.get(tone) ?? "") + d));
  return [...paths];
}

/** Bauhaus tiles: quarter discs, dots and blocks on the grid. */
const tiles = (next: Random) =>
  byTone((put) => {
    const tones: Tone[] = ["deep", "deep", "pale", "pale", "ink", "paper"];
    for (let y = 0; y < H; y += U) {
      for (let x = 0; x < W; x += U) {
        const kind = next();
        const tone = tones[int(next, 0, tones.length - 1)];
        const dx = next() < 0.5 ? 1 : -1;
        const dy = next() < 0.5 ? 1 : -1;
        if (kind < 0.52) put(tone, quarter(dx > 0 ? x : x + U, dy > 0 ? y : y + U, dx, dy, U));
        else if (kind < 0.64) put(tone, disc(x + U / 2, y + U / 2, U / 2));
        else if (kind < 0.72) put(tone, disc(x + U / 2, y + U / 2, U / 4));
        else if (kind < 0.8) put(tone, rect(x, y, U, U));
      }
    }
  });

/** A ringed sun on a horizon, with its reflection in bands that thin out. */
function sun(next: Random): Shape[] {
  const cx = U * int(next, 2, 4);
  const horizon = U * int(next, 2, 3);
  const step = 90;
  const rings: Tone[] = next() < 0.5 ? ["pale", "base", "paper", "base", "ink"] : ["deep", "base", "pale", "base", "paper"];
  let bands = "";
  for (let i = 0, y = horizon + 28; y < H; i++, y += 26 + i * 16) {
    const half = step * (rings.length - i * 0.6);
    if (half > 0) bands += rect(Math.round(cx - half), y, Math.round(half * 2), 10 + i * 8);
  }
  return [
    ...rings.map((tone, i): Shape => [tone, disc(cx, horizon, step * (rings.length - i))]),
    ["deep", rect(0, horizon, W, H - horizon)],
    ["pale", bands],
  ];
}

/** Concentric quarter rings swept from one corner, with a single dot as the counterweight. */
function arcs(next: Random): Shape[] {
  const right = next() < 0.5;
  const bottom = next() < 0.5;
  const rings: Tone[] = next() < 0.5 ? ["deep", "base", "pale", "base", "ink", "base"] : ["ink", "base", "deep", "pale", "base", "paper"];
  const x = right ? W : 0;
  const y = bottom ? H : 0;
  return [
    ...rings.map((tone, i): Shape => [tone, quarter(x, y, right ? -1 : 1, bottom ? -1 : 1, 150 * (rings.length - i) + 100)]),
    ["paper", disc(right ? U : W - U, bottom ? U : H - U, 60)],
  ];
}

/** A skyline of bars in front of a low disc. */
function bars(next: Random): Shape[] {
  const count = 12;
  const width = W / count;
  let level = 0.3 + next() * 0.3;
  return [
    ["pale", disc(U * int(next, 2, 4), 320, 250)],
    ...byTone((put) => {
      for (let i = 0; i < count; i++) {
        level = Math.min(0.85, Math.max(0.1, level + (next() - 0.5) * 0.45));
        const height = Math.round((level * H) / 50) * 50;
        put(i % 4 === 3 ? "paper" : i % 2 ? "ink" : "deep", rect(i * width, H - height, width, height));
      }
    }),
  ];
}

const layouts = [tiles, tiles, sun, arcs, bars];

export function Cover({ seed, color, className }: { seed: string; color: string; className?: string }) {
  const next = seeded(seed + color);
  const shapes = layouts[int(next, 0, layouts.length - 1)](next);
  return (
    <svg
      className={cx("cover", className)}
      style={{ "--tint": color } as CSSProperties}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {shapes.map(([tone, d], index) => d && <path key={index} className={`cover-${tone}`} d={d} />)}
    </svg>
  );
}
