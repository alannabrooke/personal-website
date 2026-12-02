import { ImageResponse } from "next/og";
import { profile } from "@/data/content";

/** The size every social network asks for. Re-export it as "size" from an opengraph-image file. */
export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

// The palette of the plain pages (see site.css): white paper, near-black ink and one blue.
const PAPER = "#ffffff";
const INK = "#0a0a0b";
const BLUE = "#2b59ff";

type Card = {
  /** Small line at the top, for example "Work · 2025". */
  label: string;
  /** The headline. Its size steps down as it gets longer. */
  title: string;
  /** Colour of the disc in the corner: a project or tool colour. Blue when left out. */
  accent?: string;
};

const headlineSize = (length: number) => (length > 64 ? 62 : length > 34 ? 84 : length > 16 ? 112 : 156);

/**
 * The link preview card shared by every page. It is drawn with the typeface bundled in next/og,
 * so nothing is fetched while building. Satori only knows flexbox, hence the explicit display values.
 */
export function ogImage({ label, title, accent = BLUE }: Card) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: PAPER,
          color: INK,
        }}
      >
        <div style={{ position: "absolute", top: -170, right: -130, width: 430, height: 430, borderRadius: 215, background: accent }} />
        <div style={{ display: "flex", alignItems: "center", fontSize: 26, letterSpacing: "0.14em", textTransform: "uppercase" }}>
          <div style={{ width: 14, height: 14, marginRight: 18, borderRadius: 7, background: BLUE }} />
          {label}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", maxWidth: 900, fontSize: headlineSize(title.length), lineHeight: 1.03, letterSpacing: "-0.045em" }}>
            {title}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: 44,
              paddingTop: 26,
              borderTop: `2px solid ${INK}`,
              fontSize: 28,
            }}
          >
            <span>{profile.name}</span>
            <span>{profile.title}</span>
          </div>
        </div>
      </div>
    ),
    ogSize,
  );
}
