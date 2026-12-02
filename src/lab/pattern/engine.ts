/**
 * Pattern Loom engine. A pattern is rows of one repeated shape. Every shape comes out of one
 * function as SVG path data, so the canvas preview (through Path2D), the SVG file and the CSS
 * tile all draw exactly the same geometry. The colour is a second layer under the shapes: the
 * ink, fading down the picture, plus three soft blobs of glow. The shapes cut it out.
 */
export type Shape = "bar" | "pill" | "dot" | "arc";

export type Settings = {
  shape: Shape;
  /** Shapes across the picture. */
  count: number;
  /** Shape height, as a percentage of its row. */
  height: number;
  /** Space between shapes, as a percentage of one cell. */
  gap: number;
  rows: number;
  /** Space between rows, as a percentage of one row. */
  rowGap: number;
  /** How far each row steps sideways from the one above, as a percentage of one cell. */
  offset: number;
  /** How much the shapes rise and fall along a row, 0 to 100. */
  wave: number;
  /** Every other row is turned upside down, so rows meet in mirrored pairs. */
  mirror: boolean;
  ink: string;
  paper: string;
  /** How far the ink fades towards the paper at the top, 0 to 100. */
  fade: number;
  /** Size of the glow, 0 (off) to 100. */
  glow: number;
  glowA: string;
  glowB: string;
};

/** Where the glow sits (0..1 across and down the picture) and the moment of its slow churn. */
export type GlowAt = { x: number; y: number; time: number };

/** One decimal is finer than any screen shows, and keeps the path data short. */
const n = (value: number) => String(Math.round(value * 10) / 10);

/** A rectangle with corner radius r. With r at half the short side it is a pill. */
const box = (x: number, y: number, w: number, h: number, r: number) => {
  const a = `a${n(r)} ${n(r)} 0 0 1 `;
  // A straight side with no length left (the ends of a pill) is left out.
  const side = (letter: string, length: number) => (Math.abs(length) < 0.05 ? "" : letter + n(length));
  return `M${n(x + r)} ${n(y)}${side("h", w - 2 * r)}${a}${n(r)} ${n(r)}${side("v", h - 2 * r)}${a}${n(-r)} ${n(r)}${side("h", 2 * r - w)}${a}${n(-r)} ${n(-r)}${side("v", 2 * r - h)}${a}${n(r)} ${n(-r)}z`;
};

/** Cells in one full rise and fall of the wave. A whole number, so the CSS tile can repeat. */
export const waveLength = (s: Settings) => Math.max(3, Math.round(s.count / 2.5));

/**
 * Path data for every row, for `cols` columns of `cell` width (plus one spare column each side,
 * which a stepped row needs) and rows `pitch` apart.
 */
export function shapesPath(s: Settings, cell: number, pitch: number, cols: number) {
  const rowHeight = pitch * (1 - s.rowGap / 100);
  const width = cell * (1 - s.gap / 100);
  const period = waveLength(s);
  let d = "";
  for (let row = 0; row < s.rows; row++) {
    const top = row * pitch + (pitch - rowHeight) / 2;
    const shift = (((row * s.offset) / 100) % 1) * cell;
    const flipped = s.mirror && row % 2 === 1;
    for (let col = -1; col <= cols; col++) {
      // The wave: 1 at a crest, smaller in a trough. Bars and pills get shorter, dots and arcs get smaller.
      const swell = 1 - (s.wave / 100) * 0.85 * (0.5 - 0.5 * Math.cos(2 * Math.PI * (col / period + row * 0.13)));
      const full = rowHeight * (s.height / 100);
      const tall = full * swell;
      const x = col * cell + shift + (cell - width) / 2;
      // Where a shape shorter than its row sits: in the middle, or against the edge its pair shares.
      const place = (h: number) => top + (s.mirror ? (flipped ? 0 : rowHeight - h) : (rowHeight - h) / 2);
      if (s.shape === "arc") {
        // A dome: half a circle on a flat base.
        const r = Math.min(width / 2, full) * swell;
        if (r < 0.2) continue;
        const y = place(r);
        const cx = x + width / 2;
        d += flipped
          ? `M${n(cx - r)} ${n(y)}a${n(r)} ${n(r)} 0 0 0 ${n(2 * r)} 0z`
          : `M${n(cx - r)} ${n(y + r)}a${n(r)} ${n(r)} 0 0 1 ${n(2 * r)} 0z`;
      } else if (s.shape === "dot") {
        const size = Math.min(width, full) * swell;
        if (size < 0.4) continue;
        const r = size / 2;
        d += `M${n(x + width / 2 - r)} ${n(place(size) + r)}a${n(r)} ${n(r)} 0 1 0 ${n(size)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-size)} 0z`;
      } else {
        if (width < 0.4 || tall < 0.4) continue;
        const short = Math.min(width, tall);
        d += box(x, place(tall), width, tall, s.shape === "pill" ? short / 2 : short * 0.16);
      }
    }
  }
  return d;
}

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) || 0);

export const mix = (from: string, to: string, amount: number) => {
  const a = channels(from);
  const b = channels(to);
  return "#" + a.map((value, i) => Math.round(value + (b[i] - value) * amount).toString(16).padStart(2, "0")).join("");
};

/** The ink at the top of the picture. It reaches full strength at the bottom. */
const inkTop = (s: Settings) => mix(s.ink, s.paper, (s.fade / 100) * 0.72);

/** How a blob's colour thins out from its centre: [offset, opacity]. */
const FALLOFF = [[0, 1], [0.3, 0.86], [0.62, 0.38], [1, 0]] as const;

/** The three blobs of the glow, in pixels: two colours and their blend, circling one another slowly. */
function blobs(s: Settings, width: number, height: number, at: GlowAt) {
  const reach = (s.glow / 100) * Math.min(width, height) * 0.62;
  const t = at.time;
  const x = at.x * width;
  const y = at.y * height;
  return [
    { color: s.glowA, x: x + Math.cos(t * 0.5) * reach * 0.34, y: y + Math.sin(t * 0.62) * reach * 0.26, r: reach },
    { color: s.glowB, x: x + Math.cos(t * 0.41 + 2.4) * reach * 0.46, y: y + Math.sin(t * 0.36 + 1.2) * reach * 0.36, r: reach * 0.74 },
    { color: mix(s.glowA, s.glowB, 0.5), x: x + Math.cos(t * 0.3 + 4.6) * reach * 0.6, y: y + Math.sin(t * 0.47 + 3.5) * reach * 0.3, r: reach * 0.5 },
  ];
}

/** The glow's own slow path, for when no pointer is leading it. */
export const wander = (time: number) => ({
  x: 0.5 + 0.3 * Math.sin(time * 0.21 + 0.6),
  y: 0.5 + 0.24 * Math.sin(time * 0.33 + 2),
});

/** Draws the shapes, solid on clear, at the canvas's own size. Redrawn only when the geometry changes. */
export function drawMask(mask: HTMLCanvasElement, s: Settings) {
  const context = mask.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, mask.width, mask.height);
  context.fill(new Path2D(shapesPath(s, mask.width / s.count, mask.height / s.rows, s.count)));
}

/** Paints one frame: the colour layer, cut to the mask, over the paper. `at` is null with the glow off. */
export function paint(canvas: HTMLCanvasElement, mask: HTMLCanvasElement, s: Settings, at: GlowAt | null) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const { width, height } = canvas;
  context.globalCompositeOperation = "copy";
  const ink = context.createLinearGradient(0, 0, 0, height);
  ink.addColorStop(0, inkTop(s));
  ink.addColorStop(1, s.ink);
  context.fillStyle = ink;
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "source-over";
  if (at && s.glow > 0) {
    for (const blob of blobs(s, width, height, at)) {
      const fill = context.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r);
      for (const [stop, opacity] of FALLOFF) fill.addColorStop(stop, blob.color + Math.round(opacity * 255).toString(16).padStart(2, "0"));
      context.fillStyle = fill;
      context.fillRect(blob.x - blob.r, blob.y - blob.r, blob.r * 2, blob.r * 2);
    }
  }
  context.globalCompositeOperation = "destination-in";
  context.drawImage(mask, 0, 0, width, height);
  context.globalCompositeOperation = "destination-over";
  context.fillStyle = s.paper;
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "source-over";
}

/** One frame at an exact pixel size, for the PNG and the wallpaper. */
export function renderStill(s: Settings, at: GlowAt | null, width: number, height: number) {
  const size = { width, height };
  const mask = Object.assign(document.createElement("canvas"), size);
  const canvas = Object.assign(document.createElement("canvas"), size);
  drawMask(mask, s);
  paint(canvas, mask, s, at);
  return canvas;
}

/** The picture as a standalone SVG: plain shapes, or with the glow, the colour layer clipped to them. */
export function toSvg(s: Settings, at: GlowAt | null, width: number, height: number) {
  const d = shapesPath(s, width / s.count, height / s.rows, s.count);
  const glow = at && s.glow > 0 ? blobs(s, width, height, at) : [];
  const defs = [
    s.fade > 0 && `<linearGradient id="ink" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${height}"><stop stop-color="${inkTop(s)}"/><stop offset="1" stop-color="${s.ink}"/></linearGradient>`,
    ...glow.map((blob, i) => `<radialGradient id="glow${i}" gradientUnits="userSpaceOnUse" cx="${n(blob.x)}" cy="${n(blob.y)}" r="${n(blob.r)}">${
      FALLOFF.map(([stop, opacity]) => `<stop offset="${stop}" stop-color="${blob.color}" stop-opacity="${opacity}"/>`).join("")
    }</radialGradient>`),
    glow.length > 0 && `<clipPath id="shapes"><path d="${d}"/></clipPath>`,
  ].filter(Boolean);
  const ink = s.fade > 0 ? "url(#ink)" : s.ink;
  const full = `width="${width}" height="${height}"`;
  const body = glow.length
    ? `<g clip-path="url(#shapes)"><rect ${full} fill="${ink}"/>${glow.map((_, i) => `<rect ${full} fill="url(#glow${i})"/>`).join("")}</g>`
    : `<path d="${d}" fill="${ink}"/>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" ${full} viewBox="0 0 ${width} ${height}">`,
    defs.length ? `<defs>${defs.join("")}</defs>` : "",
    `<rect ${full} fill="${s.paper}"/>`,
    body,
    "</svg>",
  ].join("");
}

/**
 * A repeating CSS background, at the size the pattern has on screen. The tile is the paper with
 * the shapes cut out of it, so the ink (and its fade) can be a plain layer underneath.
 * The glow is left out: it belongs to the pointer.
 */
export function toCss(s: Settings, width: number, height: number) {
  const cols = s.wave > 0 ? waveLength(s) : 1;
  // Whole pixels, so neighbouring tiles meet without a seam.
  const tileWidth = Math.max(1, Math.round((width / s.count) * cols));
  const tileHeight = Math.max(1, Math.round(height));
  const d = `M0 0h${tileWidth}v${tileHeight}h${-tileWidth}z${shapesPath(s, tileWidth / cols, tileHeight / s.rows, cols)}`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${tileWidth} ${tileHeight}'><path fill='${s.paper}' fill-rule='evenodd' d='${d}'/></svg>`;
  const tile = `url("data:image/svg+xml,${svg.replace(/[<>#]/g, (char) => encodeURIComponent(char))}")`;
  const faded = s.fade > 0;
  return [
    `background-color: ${s.ink};`,
    `background-image: ${tile}${faded ? `, linear-gradient(${inkTop(s)}, ${s.ink})` : ""};`,
    `background-size: ${tileWidth}px ${tileHeight}px${faded ? ", 100% 100%" : ""};`,
  ].join("\n");
}
