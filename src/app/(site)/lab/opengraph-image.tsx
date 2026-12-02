import { profile } from "@/data/content";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = `The Lab: small creative tools by ${profile.name}`;
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return ogImage({ label: "Lab", title: "Small creative tools and demos" });
}
