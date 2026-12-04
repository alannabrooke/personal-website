/**
 * The wallpaper portrait. Three frames from one shoot sit on the same stage:
 * `smile` is the desktop, `glance` cross-fades in when the pointer is off to her side,
 * and `calm` is the lock screen. Each exists in public/portraits as -800 and -1333, AVIF and WebP.
 */
export const PORTRAIT_SIZES = "(max-width: 767px) 120vw, 92vh";

type PortraitName = "smile" | "glance" | "calm";

/**
 * Browsers keep files in public/ for a week by name, so a frame whose files are replaced
 * gets a new suffix here and on its four files. Other files spell the path out: search for
 * the old name when changing one.
 */
const PORTRAIT_VERSION: Record<PortraitName, string> = { smile: "-v2", glance: "", calm: "" };

export const portraitFile = (name: PortraitName, size: 800 | 1333, type: "avif" | "webp") =>
  `/portraits/${name}-${size}${PORTRAIT_VERSION[name]}.${type}`;

export const portraitSources = (name: PortraitName, type: "avif" | "webp") =>
  `${portraitFile(name, 800, type)} 800w, ${portraitFile(name, 1333, type)} 1333w`;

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
