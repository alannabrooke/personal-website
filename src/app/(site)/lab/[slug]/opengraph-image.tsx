import { notFound } from "next/navigation";
import { profile } from "@/data/content";
import { labSlugs, labTool } from "@/lab/registry";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = `A creative tool from the Lab of ${profile.name}`;
export const size = ogSize;
export const contentType = ogContentType;

// One card per tool, drawn at build time.
export const generateStaticParams = () => labSlugs.map((slug) => ({ slug }));

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const tool = labTool((await params).slug);
  if (!tool) notFound();
  return ogImage({ label: `Lab · ${tool.kicker}`, title: tool.title, accent: tool.accent });
}
