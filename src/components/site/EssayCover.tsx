import type { CSSProperties, ReactNode } from "react";

/**
 * One drawn picture per essay, in the flat shapes of the Lab's pattern covers (see .cover in site.css).
 * All four share one stone tint: the pictures stay quiet so the page is not a rainbow.
 * An essay without a drawing here simply has no cover.
 */
const TINT = "#e5e3df";

const drawings: Record<string, ReactNode> = {
  // Why my portfolio is a desktop
  "why-my-portfolio-is-a-desktop": (
    <>
      <rect className="cover-pale" x="56" y="48" width="210" height="150" rx="16" />
      <rect className="cover-deep" x="56" y="48" width="210" height="30" rx="15" />
      <rect className="cover-paper" x="132" y="104" width="216" height="150" rx="16" />
      <rect className="cover-ink" x="132" y="104" width="216" height="30" rx="15" />
      <circle className="cover-paper" cx="152" cy="119" r="5" />
      <circle className="cover-paper" cx="170" cy="119" r="5" />
      <circle className="cover-paper" cx="188" cy="119" r="5" />
      <rect className="cover-pale" x="152" y="154" width="120" height="12" rx="6" />
      <rect className="cover-pale" x="152" y="178" width="176" height="12" rx="6" />
      <rect className="cover-pale" x="152" y="202" width="90" height="12" rx="6" />
    </>
  ),
  // Fluid type, without the maths headache
  "fluid-type-without-the-maths": (
    <><text className="cover-paper" x="34" y="232" fontSize="56" fontFamily="Geist, sans-serif" fontWeight="500">a</text><text className="cover-pale" x="76" y="232" fontSize="96" fontFamily="Geist, sans-serif" fontWeight="500">a</text><text className="cover-deep" x="140" y="232" fontSize="150" fontFamily="Geist, sans-serif" fontWeight="500">a</text><text className="cover-ink" x="232" y="232" fontSize="216" fontFamily="Geist, sans-serif" fontWeight="500">a</text>
      <rect className="cover-ink" x="34" y="252" width="332" height="3" />
    </>
  ),
  // Build the tiny tool
  "build-the-tiny-tool": (
    <>
      <rect className="cover-paper" x="110" y="70" width="180" height="160" rx="28" />
      <rect className="cover-deep" x="142" y="100" width="8" height="100" rx="4" />
      <rect className="cover-deep" x="182" y="100" width="8" height="100" rx="4" />
      <rect className="cover-deep" x="222" y="100" width="8" height="100" rx="4" />
      <circle className="cover-ink" cx="146" cy="128" r="14" />
      <circle className="cover-ink" cx="186" cy="176" r="14" />
      <circle className="cover-ink" cx="226" cy="148" r="14" />
      <circle className="cover-pale" cx="262" cy="104" r="12" />
    </>
  ),
  // Constraints are the brief
  "constraints-are-the-brief": (
    <>
      <rect className="cover-pale" x="90" y="40" width="220" height="220" rx="6" />
      <path className="cover-ink" d="M90 40h220v220H90zM102 52v196h196V52z" fillRule="evenodd" />
      <circle className="cover-paper" cx="236" cy="186" r="62" />
      <rect className="cover-deep" x="102" y="52" width="72" height="72" />
    </>
  ),
};

export function hasEssayCover(slug: string) {
  return slug in drawings;
}

export function EssayCover({ slug }: { slug: string }) {
  const drawing = drawings[slug];
  if (!drawing) return null;
  return (
    <span className="essay-cover">
      <svg
        className="cover"
        style={{ "--tint": TINT } as CSSProperties}
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        focusable="false"
      >
        {drawing}
      </svg>
    </span>
  );
}
