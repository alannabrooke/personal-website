import { readFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// The mark is drawn once, in icon.svg. Read at module scope: it is the same for every request.
const mark = readFileSync(path.join(process.cwd(), "src/app/icon.svg"), "base64");

/** The home screen icon. iOS rounds the corners itself, so the ink runs to the edge. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0e0f10" }}>
        <img src={`data:image/svg+xml;base64,${mark}`} alt="" width={size.width} height={size.height} />
      </div>
    ),
    size,
  );
}
