import { notFound } from "next/navigation";
import { profile } from "@/data/content";
import { formatDate, getPost, getPosts } from "@/lib/content";
import { ogContentType, ogImage, ogSize } from "@/lib/og";

export const alt = `An essay by ${profile.name}`;
export const size = ogSize;
export const contentType = ogContentType;

// One card per post, drawn at build time.
export const generateStaticParams = () => getPosts().map((post) => ({ slug: post.slug }));

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  return ogImage({ label: `Writing · ${formatDate(post.date)}`, title: post.title });
}
