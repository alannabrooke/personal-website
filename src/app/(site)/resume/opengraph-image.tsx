import { profile } from "@/data/content";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = `The résumé of ${profile.name}`;
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return ogImage({ label: "Résumé", title: profile.name });
}
