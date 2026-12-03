import { NextResponse, type NextRequest } from "next/server";
import projects from "../content/projects.json";
import { labSlugs } from "@/lab/registry";

/**
 * Answers a wrong project, post or Lab address with the 404 page before any page code runs.
 * Every real one is built ahead of time, so nothing else under these three folders needs
 * rendering on request, and some hosts (Cloudflare Workers) cannot render these pages on request.
 */
const known: Record<string, Set<string>> = {
  work: new Set(projects.map((project) => project.id)),
  lab: new Set(labSlugs),
  // Filled in by next.config.ts when the server starts or the site is built.
  writing: new Set((process.env.POST_SLUGS ?? "").split(",").filter(Boolean)),
};

export function proxy(request: NextRequest) {
  const [, section, slug, ...rest] = request.nextUrl.pathname.split("/");
  // A file straight inside the folder (public/work/casa-irere-cover-560.avif) is a picture, not a page.
  // Only the dev server asks: Cloudflare serves files from public/ before this runs, and a missing
  // one let through there would try to render a page on request and fail with a 500.
  if (process.env.NODE_ENV !== "production" && rest.length === 0 && slug.includes(".")) return NextResponse.next();
  // While writing, a new post appears without restarting the dev server, so its page is left to answer.
  if (section === "writing" && process.env.NODE_ENV !== "production") return NextResponse.next();
  if (known[section]?.has(slug)) return NextResponse.next();
  // No page lives at this address, so the site's own 404 page answers, with a 404 status.
  return NextResponse.rewrite(new URL("/404", request.url));
}

export const config = { matcher: ["/work/:slug/:rest*", "/writing/:slug/:rest*", "/lab/:slug/:rest*"] };
