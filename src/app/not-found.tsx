import type { Metadata } from "next";
import "./not-found.css";

export const metadata: Metadata = { title: "Page not found" };

// The Sad Mac, one character per pixel. It is drawn as a single SVG path below.
const SAD_MAC = [
  "..######################..",
  ".#......................#.",
  "#........................#",
  "#....################....#",
  "#...#................#...#",
  "#...#................#...#",
  "#...#...#.#....#.#...#...#",
  "#...#....#......#....#...#",
  "#...#...#.#....#.#...#...#",
  "#...#.......#........#...#",
  "#...#.......#........#...#",
  "#...#......##........#...#",
  "#...#................#...#",
  "#...#.....######.....#...#",
  "#...#....#......#....#...#",
  "#...#................#...#",
  "#....################....#",
  "#........................#",
  "#........................#",
  "#..............#######...#",
  "#........................#",
  "#..##....................#",
  "#........................#",
  ".#......................#.",
  "..######################..",
  "..#....................#..",
  "..#....................#..",
  "..######################..",
];

const pixels = SAD_MAC.map((row, y) =>
  [...row.matchAll(/#+/g)].map((run) => `M${run.index} ${y}h${run[0].length}v1h${-run[0].length}z`).join(""),
).join("");

/**
 * The 404 screen, in the language of the desktop: the Sad Mac of a failed startup.
 * It renders outside both route groups, so it brings its own styles and uses plain links
 * (a full page load picks up the right stylesheet on the other side).
 */
export default function NotFound() {
  return (
    <main className="sadmac">
      <svg className="sadmac-icon" viewBox={`0 0 ${SAD_MAC[0].length} ${SAD_MAC.length}`} shapeRendering="crispEdges" aria-hidden="true">
        <path d={pixels} fill="currentColor" />
      </svg>
      {/* The classic pair of codes under the icon. The second one is the real status. */}
      <p className="sadmac-codes" aria-hidden="true">
        0000000F
        <br />
        00000404
      </p>
      <h1 className="sadmac-title">Sorry, a system error occurred.</h1>
      <p className="sadmac-text">Error 404: the page you asked for is not on this disk.</p>
      <p className="sadmac-actions">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load, see above */}
        <a className="sadmac-primary" href="/">
          Restart the desktop
        </a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load, see above */}
        <a href="/work">See the work</a>
      </p>
    </main>
  );
}
