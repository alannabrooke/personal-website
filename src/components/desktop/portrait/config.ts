/**
 * The wallpaper portrait. Three frames from one shoot sit on the same stage:
 * `smile` is the desktop, `glance` cross-fades in when the pointer is off to her side,
 * and `calm` is the lock screen. Each exists in public/portraits as -800 and -1333, AVIF and WebP.
 */
export const PORTRAIT_SIZES = "(max-width: 767px) 120vw, 92vh";

export const portraitSources = (name: "smile" | "glance" | "calm", type: "avif" | "webp") =>
  `/portraits/${name}-800.${type} 800w, /portraits/${name}-1333.${type} 1333w`;

/**
 * Time Machine: the childhood photo seen through a round lens that follows the pointer.
 * The box places the photo on the stage (fractions of the stage, origin top left) so that
 * the two faces share a centre. The photo is small (760px wide), so it is shown as small as
 * it can be while still covering the part of the stage that is on screen: the more it is
 * enlarged, the softer it looks. To swap either photo, measure the face centre in the new
 * photo as fractions of its width and height (fx, fy), then for a width w in stage widths:
 *   h = w * (photoH / photoW) / 1.5,  x = FACE.x - fx * w,  y = FACE.y - fy * h
 * The files are the original resampled to twice its size and lightly sharpened, which looks
 * crisper on a dense screen than letting the browser stretch the small one.
 */
export const THROWBACK = {
  src: "/photos/baby-alanna-1520-v2.webp",
  avif: "/photos/baby-alanna-1520-v2.avif",
  box: { x: -0.212, y: 0.09, w: 1.25, h: 1.0526 },
  /** Lens radius as a fraction of the stage width. */
  radius: 0.22,
};

/** Her face on the stage, used to decide when she glances and where the hint points. */
export const FACE = { x: 0.5, y: 0.49 };
