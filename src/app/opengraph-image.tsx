import { profile } from "@/data/content";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = `${profile.name}, ${profile.title}`;
export const size = ogSize;
export const contentType = ogContentType;

/** The fallback card, for any route that does not bring its own (the 404 screen, for one). */
export default function Image() {
  return ogImage({ label: `Portfolio · ${profile.location}`, title: profile.name });
}
