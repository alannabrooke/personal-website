import { notFound } from "next/navigation";
import { profile, projects } from "@/data/content";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = `A case study by ${profile.name}`;
export const size = ogSize;
export const contentType = ogContentType;

// One card per project, drawn at build time.
export const generateStaticParams = () => projects.map((project) => ({ slug: project.id }));

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = projects.find((item) => item.id === slug);
  if (!project) notFound();
  return ogImage({ label: `Work · ${project.year}`, title: project.name, accent: project.color });
}
