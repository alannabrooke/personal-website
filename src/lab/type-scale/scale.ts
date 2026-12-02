// Interpolates scale endpoints and formats their shared clamp math for preview or export.
type ScaleEnd = { width: number; base: number; ratio: number };

export type ScaleStep = {
  index: number;
  from: number;
  to: number;
  size: number;
  previewClamp: string;
  exportClamp: string;
};

const rem = 16;
const format = (number: number) => String(Number(number.toFixed(9)));

export function buildScale(min: ScaleEnd, max: ScaleEnd, above: number, below: number, preview: number): ScaleStep[] {
  const span = max.width - min.width;
  return Array.from({ length: above + below + 1 }, (_, offset) => {
    const index = above - offset;
    const from = min.base * min.ratio ** index;
    const to = max.base * max.ratio ** index;
    const slope = (to - from) / span;
    const intercept = from - slope * min.width;
    const low = Math.min(from, to);
    const high = Math.max(from, to);
    const sign = slope < 0 ? "-" : "+";
    const coefficient = format(Math.abs(slope * 100));
    const size = Math.max(low, Math.min(high, from + slope * (preview - min.width)));

    // One simulated vw comes from the slider, independently of the browser or desktop window.
    const previewClamp = `clamp(${format(low)}px, ${format(intercept)}px ${sign} ${coefficient} * var(--ts-vw), ${format(high)}px)`;
    const exportClamp = `clamp(${format(low / rem)}rem, ${format(intercept / rem)}rem ${sign} ${coefficient}vw, ${format(high / rem)}rem)`;
    return { index, from, to, size, previewClamp, exportClamp };
  });
}

export function exportScale(steps: ScaleStep[], tailwind: boolean) {
  const declarations = [...steps].reverse().map(({ index, exportClamp }) =>
    `  --${tailwind ? "text-" : ""}step-${index}: ${exportClamp};`,
  );
  return [tailwind ? "@theme {" : ":root {", ...declarations, "}"].join("\n");
}
