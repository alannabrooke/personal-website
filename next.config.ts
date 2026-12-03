import { readdirSync, readFileSync } from "node:fs";
import type { NextConfig } from "next";
import site from "./content/site.json";

/**
 * The addresses of the published posts, for src/proxy.ts, which cannot read files where it runs.
 * Same rule as getPosts in src/lib/content: every .md file in content/writing without "draft: true".
 */
function postSlugs() {
  try {
    return readdirSync("content/writing")
      .filter((file) => file.endsWith(".md"))
      .filter((file) => !/^draft:\s*true\s*$/m.test(/^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(`content/writing/${file}`, "utf8"))?.[1] ?? ""))
      .map((file) => file.slice(0, -3));
  } catch {
    return []; // no folder yet: no posts
  }
}

/**
 * Sent with every response. Deliberately no full Content-Security-Policy: the desktop's
 * browser frames sites the visitor types in, and a static policy cannot list those.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // FaceTime, Voice Memos and a Lab tool use the camera and microphone, on this site only.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()" },
  // Other sites cannot put this one in a frame. The desktop's own browser still can, to show pages such as /work.
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // While the content is placeholder text, nothing is to be indexed: pages, images or previews.
  ...(site.draft === true ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : []),
];

// Files in public/ keep their names when they change, so they are cached for a week
// and then refreshed in the background, not cached forever.
const assetCache = [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }];

const nextConfig: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  env: { POST_SLUGS: postSlugs().join(",") },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      ...["portraits", "wallpapers", "photos", "icons"].map((folder) => ({ source: `/${folder}/:path*`, headers: assetCache })),
    ];
  },
};

export default nextConfig;
