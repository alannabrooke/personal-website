import { profile } from "@/data/content";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = `${profile.name}, ${profile.title}: ${profile.tagline}`;
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return ogImage({ label: "Portfolio", title: profile.tagline });
}
