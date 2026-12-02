import type { MetadataRoute } from "next";
import { absoluteUrl, isDraft } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const rules = { userAgent: "*", allow: "/", disallow: "/api/" };
  // Placeholder words are not for search engines (see "draft" in content/site.json). Crawlers are
  // still let in, because a page they may not read can be listed anyway: they have to fetch it to
  // see the noindex that the layout and the X-Robots-Tag header (next.config.ts) send.
  if (isDraft) return { rules };
  return { rules, sitemap: absoluteUrl("/sitemap.xml") };
}
