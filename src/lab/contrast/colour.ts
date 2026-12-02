/** sRGB contrast metrics, OKLCH conversion and the nearest passing lightness search. */
export type RGB = [number, number, number];
export type LCH = { l: number; c: number; h: number };
export type Target = { metric: "wcag" | "apca"; value: number };

export function readHex(text: string, allowShort = true) {
  const value = text.trim().replace(/^#/, "").toLowerCase();
  if (/^[\da-f]{6}$/.test(value)) return `#${value}`;
  if (allowShort && /^[\da-f]{3}$/.test(value)) return `#${[...value].map((digit) => digit.repeat(2)).join("")}`;
  return null;
}

export function rgb(hex: string): RGB {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

const hex = ([r, g, b]: RGB) => `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
const linear = Array.from({ length: 256 }, (_, i) => {
  const x = i / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
});
const srgb = (x: number) => Math.round(255 * Math.min(1, Math.max(0, x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)));

const wcagY = ([r, g, b]: RGB) => 0.2126 * linear[r] + 0.7152 * linear[g] + 0.0722 * linear[b];
const wcag = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

// APCA-W3 0.0.98G-4g constants, published by Andrew Somers / Myndex: https://apcaw3.myndex.com/
const power = Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.4);
const apcaY = ([r, g, b]: RGB) => {
  const y = 0.2126729 * power[r] + 0.7151522 * power[g] + 0.0721750 * power[b];
  return y < 0.022 ? y + (0.022 - y) ** 1.414 : y;
};
const apca = (fg: number, bg: number) => {
  if (Math.abs(bg - fg) < 0.0005) return 0;
  if (bg > fg) {
    const raw = 1.14 * (bg ** 0.56 - fg ** 0.57);
    return raw < 0.1 ? 0 : (raw - 0.027) * 100;
  }
  const raw = 1.14 * (bg ** 0.65 - fg ** 0.62);
  return raw > -0.1 ? 0 : (raw + 0.027) * 100;
};

export function contrast(foreground: string, background: string) {
  const fg = rgb(foreground), bg = rgb(background);
  return { ratio: wcag(wcagY(fg), wcagY(bg)), lc: apca(apcaY(fg), apcaY(bg)) };
}

// Oklab matrices from Björn Ottosson: https://bottosson.github.io/posts/oklab/
export function toLch(hexValue: string): LCH {
  const [r, g, b] = rgb(hexValue).map((channel) => linear[channel]);
  const x = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const y = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const z = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const l = 0.2104542553 * x + 0.7936177850 * y - 0.0040720468 * z;
  const a = 1.9779984951 * x - 2.4285922050 * y + 0.4505937099 * z;
  const b1 = 0.0259040371 * x + 0.7827717662 * y - 0.8086757660 * z;
  const c = Math.hypot(a, b1);
  return c < 1e-7 ? { l, c: 0, h: 0 } : { l, c, h: (Math.atan2(b1, a) * 180 / Math.PI + 360) % 360 };
}

function fromLab(l: number, a: number, b: number): RGB {
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
    -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
    -0.0041960863 * x - 0.7034186147 * y + 1.7076147010 * z];
}

const inGamut = ([r, g, b]: RGB) => Math.min(r, g, b) >= -1e-7 && Math.max(r, g, b) <= 1 + 1e-7;
function lightnessPath({ c, h }: LCH) {
  const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180);
  return (l: number): RGB => {
    if (l <= 0) return [0, 0, 0];
    if (l >= 1) return [255, 255, 255];
    let channels = fromLab(l, a, b);
    if (!inGamut(channels)) {
      // Keep hue and lightness, reducing chroma only as much as sRGB requires.
      let low = 0, high = 1;
      for (let i = 0; i < 17; i++) {
        const mid = (low + high) / 2;
        if (inGamut(fromLab(l, mid * a, mid * b))) low = mid;
        else high = mid;
      }
      channels = fromLab(l, low * a, low * b);
    }
    return [srgb(channels[0]), srgb(channels[1]), srgb(channels[2])];
  };
}

export const toHex = (lch: LCH) => hex(lightnessPath(lch)(lch.l));
export function toCss(value: string) {
  const { l, c, h } = toLch(value);
  return `oklch(${(l * 100).toFixed(4)}% ${c.toFixed(6)} ${h.toFixed(3)})`;
}

export function nearest(foreground: string, background: string, lch: LCH, target: Target) {
  const bg = rgb(background);
  const y = target.metric === "wcag" ? wcagY(bg) : apcaY(bg);
  const passes = (colour: RGB) => (target.metric === "wcag"
    ? wcag(wcagY(colour), y) : Math.abs(apca(apcaY(colour), y))) >= target.value;
  if (passes(rgb(foreground))) return { kind: "current" } as const;
  if (!passes([0, 0, 0]) && !passes([255, 255, 255])) return { kind: "impossible" } as const;

  // Walk both ways by distance. Rounded sRGB can flicker over a threshold, so
  // do not assume the passing region is monotonic across the whole path.
  const at = lightnessPath(lch);
  const find = (direction: number, distance: number, step: number) => {
    const end = direction < 0 ? 0 : 1;
    let high = Math.min(distance, Math.abs(end - lch.l));
    if (high <= 0 || !passes(at(lch.l + high * direction))) return null;
    let low = Math.max(0, distance - step);
    if (low > high) return null;
    for (let i = 0; i < 13; i++) {
      const mid = (low + high) / 2;
      if (passes(at(lch.l + mid * direction))) high = mid;
      else low = mid;
    }
    const l = lch.l + high * direction;
    return { kind: "suggestion", l, hex: hex(at(l)), distance: high } as const;
  };
  const step = 1 / 4096;
  for (let i = 1; i <= 4096; i++) {
    const distance = i * step;
    const dark = find(-1, distance, step);
    const light = find(1, distance, step);
    if (dark && light) return dark.distance <= light.distance ? dark : light;
    if (dark) return dark;
    if (light) return light;
  }
  return { kind: "impossible" } as const;
}

// May 2022 APCA font lookup, weights 400/500/600/700. Use the next lower Lc row.
const sizes = [
  [108, 108, 96, 72], [96, 72, 60, 48], [60, 48, 42, 32], [42, 32, 28, 24],
  [32, 28, 24, 21], [28, 24, 21, 18], [24, 21, 18, 16], [21.75, 19, 17, 15],
  [19.5, 18, 16, 14.5], [18, 16, 15, 14], [17.25, 15.81, 14.81, 14],
  [16.5, 15.625, 14.625, 14], [16, 15.5, 14.5, 14], [15.5, 15, 14, 13.5],
  [15, 14.5, 13.5, 13], [14.5, 14, 13, 12],
];
export const fontSizes = (lc: number) => sizes[Math.min(sizes.length - 1, Math.floor(Math.abs(lc) / 5) - 6)]?.map(Math.ceil);
