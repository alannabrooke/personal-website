import type { Metadata } from "next";
import { profile, socials } from "@/data/content";
import { absoluteUrl } from "@/lib/site";

type PageMeta = {
  title: string;
  description: string;
  /** Path of the page, for example "/work". Resolved against metadataBase from the root layout. */
  path: string;
  keywords?: string[];
  /** Set for writing: the page is shared as an article with this date (YYYY-MM-DD). */
  published?: string;
};

/** The metadata every page needs: canonical, Open Graph and a large Twitter card. */
export function pageMeta({ title, description, path, keywords, published }: PageMeta): Metadata {
  const shared = { title, description, url: path, siteName: profile.name, locale: "en_GB" };
  return {
    title,
    description,
    keywords,
    alternates: { canonical: path },
    openGraph: published
      ? { ...shared, type: "article", publishedTime: published, authors: [profile.name], tags: keywords }
      : { ...shared, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** Structured data, with the script pattern from the Next docs ("<" escaped so content cannot close the tag). */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") }}
    />
  );
}

/** A reference to Alanna, for author and creator fields. */
export const person = {
  "@type": "Person",
  "@id": absoluteUrl("/about#person"),
  name: profile.name,
  url: absoluteUrl("/about"),
  jobTitle: profile.title,
  sameAs: socials.map((social) => social.href),
};

export const breadcrumbs = (trail: [name: string, path: string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: trail.map(([name, path], index) => ({
    "@type": "ListItem",
    position: index + 1,
    name,
    item: absoluteUrl(path),
  })),
});
