/**
 * ASCII engine. A picture (image or live video) is drawn into a tiny sampler canvas, one pixel
 * per character cell. Each pixel picks a glyph by brightness and is then overwritten with the
 * colour that cell should have. The visible canvas is painted in three composite steps:
 * white glyphs, the sampler scaled up through them (source-in), the ground behind (destination-over).
 * Rows are drawn as whole strings when the font really is monospace for the ramp, glyph by glyph if not.
 */
export type Colour = "phosphor" | "amber" | "paper" | "source";
export type Look = { columns: number; ramp: string; contrast: number; invert: boolean; colour: Colour };
export type Picture = HTMLImageElement | HTMLVideoElement;
export type Engine = ReturnType<typeof createEngine>;

export const RAMPS = { standard: " .,:;+*?%S#@", blocks: " ░▒▓█", dots: " .·•●", binary: "01" } as const;

/** Ground behind the glyphs (tool.css paints the stage the same colour) and the ink at its faintest and fullest. */
const PALETTE: Record<Colour, { ground: string; low: number[]; high: number[] }> = {
  phosphor: { ground: "#030604", low: [40, 84, 46], high: [134, 255, 150] },
  amber: { ground: "#070501", low: [92, 60, 0], high: [255, 184, 28] },
  paper: { ground: "#efe9dc", low: [140, 134, 124], high: [27, 26, 23] },
  source: { ground: "#050506", low: [0, 0, 0], high: [0, 0, 0] },
};

const LINE = 1.15; // row height in ems
const font = (size: number) => `600 ${size}px ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`;

export function createEngine(canvas: HTMLCanvasElement, onGrid: (columns: number, rows: number) => void) {
  const ctx = canvas.getContext("2d")!;
  const sampler = document.createElement("canvas");
  const sctx = sampler.getContext("2d", { willReadFrequently: true })!;

  // Cell metrics, measured once: the advance of one glyph in ems.
  ctx.font = font(100);
  const advance = ctx.measureText("M").width / 100 || 0.6;

  let look: Look | null = null;
  let picture: Picture | null = null;
  let mirror = false;
  let boxW = 0, boxH = 0, dpr = 1;
  let cols = 0, rows = 0;
  let glyphs: string[] = [" "];
  let cells = new Uint8Array(0);
  const lines: string[] = [];
  let frame = 0, last = 0;
  let fast = false, checkedFont = "", checkedCols = 0, rampChanged = true;

  /** Picture to cells: fills `cells` and `lines`, and leaves the cell colours in the sampler. */
  function sample() {
    const from = picture;
    if (!look || !from) return false;
    const sw = from instanceof HTMLVideoElement ? from.videoWidth : from.naturalWidth;
    const sh = from instanceof HTMLVideoElement ? from.videoHeight : from.naturalHeight;
    if (!sw || !sh) return false;
    const nextRows = Math.max(1, Math.round((look.columns * (advance / LINE) * sh) / sw));
    if (look.columns !== cols || nextRows !== rows) {
      cols = sampler.width = look.columns;
      rows = sampler.height = nextRows;
      cells = new Uint8Array(cols * rows);
      lines.length = rows;
      onGrid(cols, rows);
    }
    sctx.imageSmoothingQuality = "high";
    sctx.fillStyle = "#000";
    sctx.fillRect(0, 0, cols, rows);
    sctx.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? cols : 0, 0);
    sctx.drawImage(from, 0, 0, cols, rows);
    sctx.setTransform(1, 0, 0, 1, 0, 0);

    const image = sctx.getImageData(0, 0, cols, rows); // the one allocation a 2D canvas cannot avoid
    const data = image.data;
    const { low, high } = PALETTE[look.colour];
    const own = look.colour === "source";
    const flip = look.invert !== (look.colour === "paper"); // on paper the ink goes where the picture is dark
    const count = glyphs.length;
    for (let r = 0, i = 0, p = 0; r < rows; r++) {
      let line = "";
      for (let c = 0; c < cols; c++, i++, p += 4) {
        const red = data[p], green = data[p + 1], blue = data[p + 2];
        let v = ((0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255 - 0.5) * look.contrast + 0.5;
        v = v < 0 ? 0 : v > 1 ? 1 : v;
        if (flip) v = 1 - v;
        const glyph = Math.min(count - 1, (v * count) | 0);
        cells[i] = glyph;
        line += glyphs[glyph];
        if (own) {
          // Lift dark colours so sparse glyphs still read on black.
          const gain = Math.min(3, 1 + 0.6 * (255 / Math.max(red, green, blue, 1) - 1));
          data[p] = red * gain;
          data[p + 1] = green * gain;
          data[p + 2] = blue * gain;
        } else {
          data[p] = low[0] + (high[0] - low[0]) * v;
          data[p + 1] = low[1] + (high[1] - low[1]) * v;
          data[p + 2] = low[2] + (high[2] - low[2]) * v;
        }
      }
      lines[r] = line;
    }
    sctx.putImageData(image, 0, 0);
    return true;
  }

  /** Sizes the canvas to the largest grid that fits the box, in device pixels. */
  function fit() {
    if (!cols || !boxW || !boxH) return false;
    const size = Math.min((boxW * dpr) / (cols * advance), (boxH * dpr) / (rows * LINE));
    const w = Math.max(1, Math.round(cols * advance * size));
    const h = Math.max(1, Math.round(rows * LINE * size));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    canvas.style.width = `${w / dpr}px`;
    canvas.style.height = `${h / dpr}px`;
    return true;
  }

  function paint(to: CanvasRenderingContext2D, w: number, h: number) {
    if (!look || !cols) return;
    const colW = w / cols, rowH = h / rows;
    const face = font(colW / advance);
    to.globalCompositeOperation = "source-over";
    to.clearRect(0, 0, w, h);
    to.font = face;
    to.direction = "ltr";
    to.textRendering = "geometricPrecision"; // unhinted, evenly spaced glyphs where the browser supports it
    to.textBaseline = "middle";
    to.fillStyle = "#fff";
    // Whole rows are only safe when every glyph of the ramp fills a row exactly (no fallback fonts, no hinted advances).
    if (rampChanged || face !== checkedFont || cols !== checkedCols) {
      rampChanged = false;
      checkedFont = face;
      checkedCols = cols;
      fast = glyphs.every((glyph) => Math.abs(to.measureText(glyph.repeat(cols)).width - w) < 0.75);
    }
    if (fast) {
      to.textAlign = "left";
      for (let r = 0; r < rows; r++) to.fillText(lines[r], 0, (r + 0.5) * rowH);
    } else {
      to.textAlign = "center";
      for (let r = 0, i = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++, i++) {
          const glyph = glyphs[cells[i]];
          if (glyph !== " ") to.fillText(glyph, (c + 0.5) * colW, (r + 0.5) * rowH);
        }
      }
    }
    to.globalCompositeOperation = "source-in";
    to.imageSmoothingEnabled = false;
    to.drawImage(sampler, 0, 0, w, h);
    to.globalCompositeOperation = "destination-over";
    to.fillStyle = PALETTE[look.colour].ground;
    to.fillRect(0, 0, w, h);
    to.globalCompositeOperation = "source-over";
  }

  function render() {
    if (sample() && fit()) paint(ctx, canvas.width, canvas.height);
  }

  // Live video: about thirty renders a second, and only while a video is the picture.
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (now - last < 32) return;
    last = now;
    render();
  }

  return {
    setLook(next: Look) {
      look = next;
      glyphs = Array.from(next.ramp || RAMPS.standard).slice(0, 64);
      rampChanged = true;
      if (!frame) render();
    },
    /** A still renders once; a video starts the frame loop. `flip` mirrors it like a selfie. */
    setPicture(next: Picture | null, flip = false) {
      picture = next;
      mirror = flip;
      cancelAnimationFrame(frame);
      frame = 0;
      if (next instanceof HTMLVideoElement) frame = requestAnimationFrame(tick);
      else render();
    },
    resize(width: number, height: number, ratio: number) {
      boxW = width;
      boxH = height;
      dpr = Math.min(2, ratio || 1);
      if (fit()) paint(ctx, canvas.width, canvas.height);
    },
    text: () => lines.join("\n"),
    /** The current picture repainted on a fresh canvas, about 2000px wide, for saving. */
    snapshot() {
      if (!look || !cols || !canvas.width) return null;
      const scale = Math.max(1, Math.min(2000 / canvas.width, 4000 / canvas.height));
      const out = document.createElement("canvas");
      out.width = Math.round(canvas.width * scale);
      out.height = Math.round(canvas.height * scale);
      paint(out.getContext("2d")!, out.width, out.height);
      return out;
    },
    dispose() {
      cancelAnimationFrame(frame);
      frame = 0;
      picture = null;
      look = null;
      sampler.width = sampler.height = 0;
    },
  };
}
