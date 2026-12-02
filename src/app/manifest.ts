import type { MetadataRoute } from "next";
import { profile } from "@/data/content";

// The grey of the desktop wallpaper, as in the viewport of the root layout.
const WALLPAPER = "#8f938f";

/** Lets the desktop be installed as an app: it is one, after all. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${profile.name} · ${profile.title}`,
    short_name: profile.name.split(" ")[0],
    description: profile.description,
    start_url: "/",
    display: "standalone",
    background_color: WALLPAPER,
    theme_color: WALLPAPER,
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
