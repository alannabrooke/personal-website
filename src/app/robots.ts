import type { MetadataRoute } from "next";
import { absoluteUrl, isDraft } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // Placeholder words are not for search engines (see "draft" in content/site.json).
  if (isDraft) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
