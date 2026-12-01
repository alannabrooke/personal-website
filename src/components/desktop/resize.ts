/** Edge and corner resizing shared by app windows and the Windows 98 Programs window. */

export type Rect = { x: number; y: number; w: number; h: number };

export type ResizeDir = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export const RESIZE_HANDLES: { dir: ResizeDir; className: string }[] = [
  { dir: "n", className: "top-0 left-3.5 right-3.5 h-1.5 cursor-ns-resize" },
  { dir: "s", className: "bottom-0 left-3.5 right-3.5 h-1.5 cursor-ns-resize" },
  { dir: "e", className: "right-0 top-3.5 bottom-3.5 w-1.5 cursor-ew-resize" },
  { dir: "w", className: "left-0 top-3.5 bottom-3.5 w-1.5 cursor-ew-resize" },
  { dir: "ne", className: "top-0 right-0 size-3.5 cursor-nesw-resize" },
  { dir: "nw", className: "top-0 left-0 size-3.5 cursor-nwse-resize" },
  { dir: "se", className: "bottom-0 right-0 size-3.5 cursor-nwse-resize" },
  { dir: "sw", className: "bottom-0 left-0 size-3.5 cursor-nesw-resize" },
];

export const RESIZE_CURSOR: Record<ResizeDir, string> = {
  n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize",
  ne: "nesw-resize", sw: "nesw-resize", nw: "nwse-resize", se: "nwse-resize",
};

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/** The usable screen: the viewport between the top bar and anything fixed at the bottom (`bottom`, default 0). */
export type Screen = { w: number; h: number; top: number; bottom?: number };

/** The rect after dragging one edge or corner by (dx, dy), kept inside the screen. */
export function resizeRect(
  start: Rect,
  dir: ResizeDir,
  dx: number,
  dy: number,
  min: { w: number; h: number },
  screen: Screen,
): Rect {
  let { x, y, w, h } = start;
  const right = start.x + start.w;
  const bottom = start.y + start.h;
  if (dir.includes("e")) w = clamp(start.w + dx, min.w, screen.w - start.x);
  if (dir.includes("s")) h = clamp(start.h + dy, min.h, screen.h - (screen.bottom ?? 0) - start.y);
  // The left and top edges move the window while the opposite edge stays put.
  if (dir.includes("w")) {
    w = clamp(start.w - dx, min.w, right);
    x = right - w;
  }
  if (dir.includes("n")) {
    h = clamp(start.h - dy, min.h, bottom - screen.top);
    y = bottom - h;
  }
  return { x, y, w, h };
}

/** Keeps part of a window's title bar on screen. */
export const clampPosition = (r: Rect, screen: Screen): Rect => ({
  ...r,
  x: clamp(r.x, 80 - r.w, screen.w - 80),
  y: clamp(r.y, screen.top, screen.h - 40),
});

/**
 * Shrinks a window to fit the screen if it has to, then moves it fully inside.
 * Used while drawing, so a window placed on a bigger screen comes back to its own
 * size and place when the screen grows again.
 */
export function fitRect(r: Rect, screen: Screen): Rect {
  const bottom = screen.bottom ?? 0;
  const w = Math.min(r.w, screen.w);
  const h = Math.min(r.h, screen.h - screen.top - bottom);
  return {
    w,
    h,
    x: clamp(r.x, 0, screen.w - w),
    y: clamp(r.y, screen.top, screen.h - bottom - h),
  };
}
