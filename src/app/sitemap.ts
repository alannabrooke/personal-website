import type { MetadataRoute } from "next";
import { projects } from "@/data/content";
import { labSlugs } from "@/lab/registry";
import { getPosts } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

/** Every page worth finding. Only writing has real dates, so only writing says when it changed. */
export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getPosts();
  const page = (path: string, lastModified?: string) => ({ url: absoluteUrl(path), lastModified });
  return [
    page("/"),
    page("/home"),
    page("/about"),
    page("/work"),
    ...projects.map((project) => page(`/work/${project.id}`)),
    page("/writing", posts[0]?.date),
    ...posts.map((post) => page(`/writing/${post.slug}`, post.date)),
    page("/lab"),
    ...labSlugs.map((slug) => page(`/lab/${slug}`)),
    page("/resume"),
  ];
}
