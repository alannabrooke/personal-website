// Poster Machine engine: turns a seed and a few settings into a flat list of SVG elements.
// All randomness comes from one mulberry32 stream. The choices that set the look (composition,
// palette, ground, layout) are drawn first and always, so overriding one never shifts the others.
// Units: the poster is 1000 wide with a 60 unit margin and six columns; every size snaps to those.

export const compositions = ["circles", "bars", "arcs", "letter", "stripes"] as const;
export type Composition = (typeof compositions)[number];
export const formats = { a: 1414, square: 1000, story: 1778 } as const;
export type Format = keyof typeof formats;
const formatNames: Record<Format, string> = { a: "A-series 1:1.414", square: "Square 1:1", story: "Story 9:16" };

export const palettes: { name: string; paper: string; ink: string; colours: [string, string?] }[] = [
  { name: "Basel", paper: "#f2efe6", ink: "#111111", colours: ["#e4332a"] },
  { name: "Ulm", paper: "#ecebe4", ink: "#15171c", colours: ["#1f4fd8", "#f2b400"] },
  { name: "Zurich", paper: "#f4f1ea", ink: "#0f0f0f", colours: ["#ff5a1f", "#9fc3d4"] },
  { name: "Kyoto", paper: "#f3ece0", ink: "#1c1a17", colours: ["#d8432e", "#2f5d50"] },
  { name: "Dessau", paper: "#efe9dc", ink: "#18181a", colours: ["#f0b323", "#d93a26"] },
  { name: "Riso", paper: "#f6f0e4", ink: "#1d2a57", colours: ["#ff6f91", "#00a88f"] },
  { name: "Mono", paper: "#e9e9e6", ink: "#0c0c0c", colours: ["#b9b9b4", "#5c5c58"] },
  { name: "Night", paper: "#14151a", ink: "#f1ede4", colours: ["#ffcf4a", "#5ab8ff"] },
];

export type Settings = {
  seed: number;
  composition: Composition | "auto";
  /** Index into palettes, or -1 to let the seed choose. */
  palette: number;
  format: Format;
  /** 1 (sparse) to 5 (dense). */
  density: number;
  title: string;
  subtitle: string;
};
export type El = { tag: string; attrs: Record<string, string | number>; text?: string; kids?: El[] };
export type Poster = { width: number; height: number; background: string; els: El[]; guides: El[]; composition: Composition; palette: string };

const sans = "Helvetica Neue, Helvetica, Arial, sans-serif";
const mono = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const W = 1000, M = 60, INNER = W - 2 * M;

const el = (tag: string, attrs: El["attrs"], body?: string | El[]): El => {
  for (const key in attrs) if (typeof attrs[key] === "number") attrs[key] = Math.round((attrs[key] as number) * 100) / 100;
  return typeof body === "string" ? { tag, attrs, text: body } : { tag, attrs, kids: body };
};

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Advance widths of Helvetica Bold in thousandths of an em, so the title can be fitted without measuring.
const widths: [number, string][] = [
  [278, " iIjl.,:;!'|"], [333, "ft-()"], [389, "r"], [500, "z"], [556, "aceksvxyJ0123456789"], [611, "bdghnopquFLTZ"],
  [667, "EPSVXY"], [722, "ABCDHKNRU"], [778, "GOQw"], [833, "M"], [889, "m"], [944, "W"],
];
const TRACK = -0.02, LEAD = 0.94;
const measure = (text: string) =>
  [...text].reduce((sum, char) => sum + (widths.find(([, chars]) => chars.includes(char))?.[0] ?? 620) / 1000 + TRACK, 0);

/** One word per line for short titles, otherwise balanced over about three lines. */
function wrap(text: string): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 3) return words;
  const target = Math.max(...words.map((word) => word.length), text.length / 3);
  return words.reduce<string[]>((lines, word) => {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + 1 + word.length <= target) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
    return lines;
  }, []);
}

const luminance = (hex: string) =>
  [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => sum + weight * (parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255) ** 2.2, 0);
const contrast = (one: string, two: string) => {
  const [low, high] = [luminance(one), luminance(two)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

/** What a composition gets: the random stream, the art box (w by h), density 0 to 4 and its colours. */
type Kit = {
  rand: () => number; int: (below: number) => number; pick: <T>(list: readonly T[]) => T;
  w: number; h: number; d: number; fg: string; a: string; b: string; title: string;
};
/** Two different indices below count: the shapes that take the accent colours. */
const accents = ({ int }: Kit, count: number, reach = count) => {
  const hot = int(reach);
  return [hot, (hot + 1 + int(count - 1)) % count];
};

const draw: Record<Composition, (kit: Kit) => El[]> = {
  // A grid of circles that touches all four edges of the box, with a few knocked out.
  circles(kit) {
    const { rand, int, w, h, d, fg, a, b } = kit;
    const cols = [3, 4, 6, 8, 12][d];
    const rows = Math.max(1, Math.round(h / (w / cols)));
    const radius = Math.min(w / cols, h / rows) / 2;
    const total = cols * rows;
    const order = Array.from({ length: total }, (_, i) => i);
    for (let i = total - 1; i > 0; i--) {
      const j = int(i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    const gone = Math.max(1, Math.round(total * 0.12)), hot = Math.max(1, Math.round(total * 0.1));
    const ramp = rand() < 0.35 ? (rand() < 0.5 ? 1 : -1) : 0;
    return order.flatMap((cell, rank) => {
      if (rank < gone) return [];
      const t = rows > 1 ? Math.floor(cell / cols) / (rows - 1) : 0.5;
      return [el("circle", {
        cx: radius + ((cell % cols) * (w - 2 * radius)) / (cols - 1),
        cy: rows > 1 ? radius + t * (h - 2 * radius) : h / 2,
        r: radius * (ramp ? 0.3 + 0.7 * (ramp > 0 ? t : 1 - t) : 1),
        fill: rank < gone + hot ? a : rank === gone + hot ? b : fg,
      })];
    });
  },

  // Parallel diagonal bars of one weight; each runs in from one side and stops on a fixed fraction.
  bars(kit) {
    const { int, pick, w, h, d, fg, a, b } = kit;
    const count = [4, 5, 7, 10, 14][d];
    const angle = pick([-45, -30, 30, 45]);
    const sin = Math.abs(Math.sin((angle * Math.PI) / 180)), cos = Math.abs(Math.cos((angle * Math.PI) / 180));
    const span = w * sin + h * cos, run = w * cos + h * sin;
    const pitch = span / count, thick = pitch * pick([0.38, 0.5, 0.62]);
    const [hot, cool] = accents(kit, count);
    const rects = Array.from({ length: count }, (_, i) => {
      const length = run * pick([0.55, 0.7, 0.85, 1, 1]);
      return el("rect", {
        x: int(2) ? -run / 2 : run / 2 - length, y: (i + 0.5) * pitch - span / 2 - thick / 2,
        width: length, height: thick, fill: i === hot ? a : i === cool ? b : fg,
      });
    });
    return [el("g", { transform: `translate(${w / 2} ${h / 2}) rotate(${angle})` }, rects)];
  },

  // Concentric rings from a corner, an edge or the centre, cropped by the box.
  arcs(kit) {
    const { pick, w, h, d, fg, a, b } = kit;
    const count = [3, 5, 8, 12, 18][d];
    const [fx, fy] = pick([[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 1], [0.5, 0], [0.5, 0.5]]);
    const cx = fx * w, cy = fy * h;
    const pitch = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) / count;
    const weight = pitch * pick([0.3, 0.5, 0.68]);
    const [hot, cool] = accents(kit, count, Math.ceil(count * 0.6));
    return Array.from({ length: count }, (_, i) =>
      el("circle", { cx, cy, r: (i + 0.5) * pitch, fill: "none", stroke: i === hot ? a : i === cool ? b : fg, strokeWidth: weight }));
  },

  // One letter of the title, set too big for the box, with outlined echoes stepping away from it.
  letter({ int, pick, w, h, d, fg, a, title }) {
    const letters = [...(title.replace(/[^\p{L}\p{N}]/gu, "").toUpperCase() || "A")];
    const glyph = letters[int(letters.length)];
    const size = Math.min(Math.max(h * 1.7, w * 0.8), (w * 1.15) / measure(glyph));
    const panel = int(3) === 0;
    const step = size * 0.07 * pick([-1, 1]);
    const x = w / 2 - (step * d) / 2;
    const face = { y: h / 2 + size * 0.36, fontFamily: sans, fontSize: size, fontWeight: 700, textAnchor: "middle" };
    return [
      ...(panel ? [el("rect", { width: w, height: h, fill: a })] : []),
      ...Array.from({ length: d }, (_, i) =>
        el("text", { ...face, x: x + step * (d - i), fill: "none", stroke: panel ? fg : a, strokeWidth: size * 0.012 }, glyph)),
      el("text", { ...face, x, fill: fg }, glyph),
    ];
  },

  // Stacked stripes on an even or stepped rhythm; a few stop short on a column line.
  stripes(kit) {
    const { int, pick, w, h, d, fg, a, b } = kit;
    const count = [3, 5, 8, 12, 18][d];
    const ramp = pick([0, 0.25, -0.25]), duty = pick([0.5, 0.62, 0.75]);
    const weights = Array.from({ length: count }, (_, i) => 1 + (ramp < 0 ? count - 1 - i : i) * Math.abs(ramp));
    const unit = h / (weights.reduce((sum, weight) => sum + weight, 0) - weights[count - 1] * (1 - duty));
    const [hot, cool] = accents(kit, count);
    let y = 0;
    return weights.map((weight, i) => {
      const inset = int(4) === 0 ? (1 + int(3)) * (w / 6) : 0;
      const bar = el("rect", { x: int(2) ? inset : 0, y, width: w - inset, height: weight * unit * duty, fill: i === hot ? a : i === cool ? b : fg });
      y += weight * unit;
      return bar;
    });
  },
};

export function buildPoster(settings: Settings): Poster {
  const rand = mulberry32(settings.seed);
  const int = (below: number) => Math.floor(rand() * below);
  const pick = <T>(list: readonly T[]) => list[int(list.length)];

  const autoComposition = pick(compositions), autoPalette = int(palettes.length);
  const ground = pick(["paper", "paper", "paper", "ink", "colour"]);
  const titleTop = rand() < 0.5, scale = pick([1, 1, 0.7]);
  const date = `${String(1 + int(28)).padStart(2, "0")}.${String(1 + int(12)).padStart(2, "0")}.2026`;

  const composition = settings.composition === "auto" ? autoComposition : settings.composition;
  const palette = palettes[settings.palette] ?? palettes[autoPalette];
  const [first, second] = palette.colours;
  const background = ground === "paper" ? palette.paper : ground === "ink" ? palette.ink : first;
  const fg = ground === "paper" ? palette.ink : ground === "ink" ? palette.paper
    : contrast(first, palette.ink) >= contrast(first, palette.paper) ? palette.ink : palette.paper;
  const a = ground === "colour" ? (fg === palette.ink ? palette.paper : palette.ink) : first;
  const b = second ?? fg;

  // Vertical plan: rule and details, then the title block and the art box in either order, then details and rule.
  const H = formats[settings.format], top = M + 62, bottom = H - M - 52;
  const lines = wrap(settings.title), subtitle = settings.subtitle.trim();
  const size = lines.length
    ? Math.min((INNER / Math.max(...lines.map(measure))) * 0.97, (0.3 * H) / (lines.length * LEAD)) * scale : 0;
  const kicker = subtitle ? (lines.length ? 62 : 40) : 0;
  const block = kicker + (lines.length ? (0.72 + (lines.length - 1) * LEAD + 0.16) * size : 0);
  const blockY = titleTop ? top : bottom - block;
  const [artTop, artBottom] = titleTop ? [blockY + block + 32, bottom] : [top, blockY - 32];
  const artHeight = artBottom - artTop;

  const detail = (x: number, y: number, text: string, anchor = "start") =>
    el("text", { x, y, fontFamily: mono, fontSize: 17, letterSpacing: 1.4, textAnchor: anchor, fill: fg }, text.toUpperCase());
  const middle = M + INNER / 2, right = W - M;
  const d = Math.min(4, Math.max(0, Math.round(settings.density) - 1));
  const art = draw[composition]({ rand, int, pick, w: INNER, h: artHeight, d, fg, a, b, title: settings.title });

  const els = [
    el("rect", { x: M, y: M, width: INNER, height: 3, fill: fg }),
    detail(M, M + 30, `No. ${String(settings.seed).padStart(4, "0")}`),
    detail(middle, M + 30, `${composition} / ${palette.name}`),
    detail(right, M + 30, date, "end"),
    el("svg", { x: M, y: artTop, width: INNER, height: artHeight }, art),
    ...(subtitle ? [el("text", { x: M, y: blockY + 30, fontFamily: sans, fontSize: 40, letterSpacing: -0.4, fill: fg }, subtitle)] : []),
    ...lines.map((line, i) => el("text", {
      x: M - size * 0.03, y: blockY + kicker + (0.72 + i * LEAD) * size,
      fontFamily: sans, fontSize: size, fontWeight: 700, letterSpacing: TRACK * size, fill: fg,
    }, line)),
    detail(M, H - M - 16, "Poster Machine"),
    detail(middle, H - M - 16, "Generative edition"),
    detail(right, H - M - 16, formatNames[settings.format], "end"),
    el("rect", { x: M, y: H - M - 3, width: INNER, height: 3, fill: fg }),
  ];

  // The construction grid: six columns between the margins, plus the edges of the art box.
  const guide = (x1: number, y1: number, x2: number, y2: number) => el("line", { x1, y1, x2, y2, stroke: "#ff2fb0", strokeWidth: 2 });
  const guides = [
    ...Array.from({ length: 7 }, (_, i) => guide(M + (i * INNER) / 6, 0, M + (i * INNER) / 6, H)),
    ...[M, artTop, artBottom, H - M].map((y) => guide(0, y, W, y)),
  ];
  return { width: W, height: H, background, els, guides, composition, palette: palette.name };
}
