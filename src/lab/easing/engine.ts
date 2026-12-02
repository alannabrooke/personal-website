// Closed-form spring response and compact, error-bounded CSS sampling.
export type Curve = [number, number, number, number];
export type Spring = { mass: number; stiffness: number; damping: number; velocity: number };
export type Point = [number, number];

export const round = (n: number, digits = 3) => +n.toFixed(digits);
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export const bezierY = (t: number, [, y1, , y2]: Curve) =>
  3 * (1 - t) * t * ((1 - t) * y1 + t * y2) + t ** 3;

// Maximum of (a + bt)e^(-rt) over all times from t onwards.
function tail(t: number, r: number, a: number, b: number) {
  const peak = b === 0 ? t : Math.max(t, 1 / r - a / b);
  return (a + b * peak) * Math.exp(-r * peak);
}

export function solveSpring({ mass, stiffness, damping, velocity: v }: Spring) {
  const w = Math.sqrt(stiffness / mass);
  const a = damping / (2 * mass);
  const delta = 1 - (a / w) ** 2;
  let value: (t: number) => number;
  let envelope: (t: number) => number;
  let regime: string;
  if (delta > 1e-10) {
    regime = "Underdamped";
    const b = w * Math.sqrt(delta);
    const q = v - a;
    const s = w * w - a * v;
    value = (t) => 1 + Math.exp(-a * t) * (-Math.cos(b * t) + q * Math.sin(b * t) / b);
    envelope = (t) => {
      const decay = Math.exp(-a * t);
      return Math.max(
        Math.min(decay * Math.hypot(1, q / b), tail(t, a, 1, Math.abs(q))) / 0.0015,
        Math.min(decay * Math.hypot(v, s / b), tail(t, a, Math.abs(v), Math.abs(s))) / 0.02,
      );
    };
  } else if (delta < -1e-10) {
    regime = "Overdamped";
    const fast = -a - w * Math.sqrt(-delta);
    const slow = w * w / fast;
    const gap = slow - fast;
    const q = v + slow;
    value = (t) => 1 + Math.exp(slow * t) * (-1 - q * Math.expm1(-gap * t) / gap);
    envelope = (t) => Math.max(
      Math.min(tail(t, -slow, 1, Math.abs(q)), Math.exp(slow * t) * (1 + Math.abs(q) / gap)) / 0.0015,
      Math.min(tail(t, -slow, Math.abs(v), Math.abs(q * fast)), Math.exp(slow * t) * (Math.abs(v) + Math.abs(q * fast) / gap)) / 0.02,
    );
  } else {
    regime = "Critically damped";
    const q = v - a;
    value = (t) => 1 + Math.exp(-a * t) * (-1 + q * t);
    envelope = (t) => Math.max(
      tail(t, a, 1, Math.abs(q)) / 0.0015,
      tail(t, a, Math.abs(v), Math.abs(a * q)) / 0.02,
    );
  }
  // Once both displacement and speed bounds pass tolerance, they stay there.
  let lo = 0, hi = 0.25;
  while (envelope(hi) > 1) hi *= 2;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (envelope(mid) > 1) lo = mid;
    else hi = mid;
  }
  return { value, duration: Math.ceil(hi * 1000), regime };
}

export function sampleSpring(spring: Spring) {
  const { value, duration, regime } = solveSpring(spring);
  const count = 2048;
  const samples = Array.from({ length: count + 1 }, (_, i) => value(i / count * duration / 1000));
  samples[count] = 1;
  const stops: Point[] = [[0, 0]];
  // Split at the largest vertical error until each line follows the spring closely.
  function split(from: number, to: number) {
    let error = 0.0025, pivot = from;
    const slope = (samples[to] - samples[from]) / (to - from);
    for (let i = from + 1; i < to; i++) {
      const distance = Math.abs(samples[i] - samples[from] - (i - from) * slope);
      if (distance > error) [error, pivot] = [distance, i];
    }
    if (pivot !== from) {
      split(from, pivot);
      split(pivot, to);
    } else stops.push([round(to / count * 100, 4) / 100, round(samples[to], 4)]);
  }
  split(0, count);
  const easing = `linear(${stops.map(([x, y], i) =>
    i === 0 || i === stops.length - 1 ? y : `${y} ${round(x * 100, 4)}%`,
  ).join(", ")})`;
  return { easing, duration, regime, stops };
}
