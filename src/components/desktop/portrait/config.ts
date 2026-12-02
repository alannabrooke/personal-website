/**
 * The wallpaper portrait. Three frames from one shoot sit on the same stage:
 * `smile` is the desktop, `glance` cross-fades in when the pointer is off to her side,
 * and `calm` is the lock screen. Each exists in public/portraits as -800 and -1333, AVIF and WebP.
 */
export const PORTRAIT_SIZES = "(max-width: 767px) 120vw, 92vh";

export const portraitSources = (name: "smile" | "glance" | "calm", type: "avif" | "webp") =>
  `/portraits/${name}-800.${type} 800w, /portraits/${name}-1333.${type} 1333w`;

/**
 * Time Machine: the childhood photo that shows through the portrait.
 * The box places the photo on the stage (fractions of the stage, origin top left) so that
 * the two faces sit on top of each other. To swap either photo, re-measure the two face
 * centres and widths and recompute the box:
 *   scale = adultFaceWidth / babyFaceWidth
 *   w = babyW * scale / stageW,  x = (adultFaceX - babyFaceX * scale) / stageW  (same for h, y)
 */
export const THROWBACK = {
  src: "/photos/baby-alanna.webp",
  box: { x: -0.362, y: -0.003, w: 1.397, h: 1.176 },
  /** Lens radius as a fraction of the stage width. */
  radius: 0.19,
};

/** Her face on the stage, used to decide when she glances and where the hint points. */
export const FACE = { x: 0.48, y: 0.475 };
