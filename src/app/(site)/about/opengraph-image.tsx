import { profile } from "@/data/content";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = `About ${profile.name}, ${profile.title}`;
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return ogImage({ label: `About · ${profile.location}`, title: profile.name });
}
