/**
 * The Lab: small creative tools and demos. Each one is a page at /lab/<slug>
 * and an app on the desktop. This list is small on purpose: it is imported by
 * the desktop, the pages and the sitemap. The tools themselves are loaded on demand (views.tsx).
 */
export type LabTool = {
  slug: string;
  title: string;
  /** One line under the title. */
  kicker: string;
  /** A sentence or two for the page, search results and link previews. */
  description: string;
  keywords: string[];
  /** Accent colour of the tool's controls and its card. */
  accent: string;
  /** Window size on the desktop. */
  size: [number, number];
};

export const labTools = [
  {
    slug: "particles",
    title: "Particle Portrait",
    kicker: "A portrait made of 40,000 points",
    description: "A WebGL portrait built from tens of thousands of particles that scatter from the pointer and drift back into place.",
    keywords: ["webgl", "particles", "portrait", "shader", "interactive"],
    accent: "#ff6b57",
    size: [760, 600],
  },
  {
    slug: "gradient",
    title: "Mesh Gradient",
    kicker: "Liquid colour, rendered on the GPU",
    description: "Design a flowing mesh gradient in the browser, then export it as a wallpaper or copy it as CSS.",
    keywords: ["gradient", "mesh", "webgl", "wallpaper", "generator", "css"],
    accent: "#b18cff",
    size: [820, 560],
  },
  {
    slug: "ascii",
    title: "ASCII Studio",
    kicker: "Any picture, typed out",
    description: "Turn a photo or your camera into live ASCII art, tune the character ramp, and copy the result as text.",
    keywords: ["ascii", "art", "image", "camera", "converter", "text"],
    accent: "#7ee787",
    size: [820, 600],
  },
  {
    slug: "poster",
    title: "Poster Machine",
    kicker: "Generative Swiss posters",
    description: "A generative poster maker: pick a seed, a palette and a grid, and export print-ready SVG or PNG.",
    keywords: ["generative", "poster", "design", "svg", "swiss", "typography"],
    accent: "#ffcf4a",
    size: [800, 620],
  },
  {
    slug: "type-scale",
    title: "Type Scale",
    kicker: "Fluid type, as copy-paste CSS",
    description: "Build a fluid typographic scale with CSS clamp(), preview it at any viewport width and copy the custom properties.",
    keywords: ["typography", "type scale", "fluid", "clamp", "css", "calculator"],
    accent: "#5ab8ff",
    size: [860, 600],
  },
  {
    slug: "contrast",
    title: "Contrast",
    kicker: "WCAG and APCA, side by side",
    description: "Check a colour pair against WCAG 2 and APCA contrast, see it on real text, and get the nearest passing colour.",
    keywords: ["contrast", "accessibility", "wcag", "apca", "colour", "checker"],
    accent: "#ff8fd2",
    size: [760, 560],
  },
  {
    slug: "easing",
    title: "Easing Lab",
    kicker: "Curves and springs for CSS",
    description: "Draw a cubic-bezier or tune a spring, watch it move, and copy it as a CSS easing, including linear() for real springs.",
    keywords: ["easing", "animation", "spring", "cubic-bezier", "css", "linear()"],
    accent: "#4de1c1",
    size: [800, 560],
  },
  {
    slug: "pattern",
    title: "Pattern Loom",
    kicker: "Brand patterns from rows of shapes",
    description: "Build a brand pattern from rows of bars, pills, dots and arcs, with a soft glow of colour that follows the pointer. Export it as SVG, PNG or a repeating CSS background.",
    keywords: ["pattern", "generator", "brand", "background", "svg", "css"],
    accent: "#c8ee4a",
    size: [860, 600],
  },
] as const satisfies readonly LabTool[];

export type LabSlug = (typeof labTools)[number]["slug"];
export const labSlugs = labTools.map((tool) => tool.slug) as LabSlug[];
export const labTool = (slug: string): LabTool | undefined => labTools.find((tool) => tool.slug === slug);
