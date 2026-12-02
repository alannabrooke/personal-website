import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { projects, type Project } from "@/data/content";
import site from "../../../content/site.json";
import { headings, parseFrontMatter, type FrontMatter, type Heading } from "./markdown";

/**
 * Server-side loaders for the long-form files in content/ (see CONTENT.md).
 * Reads are synchronous on purpose: sync file reads count as static under cacheComponents,
 * so every page that uses these is prerendered at build time with no cache directive.
 * Never import this from a client component.
 */

/** The optional "now" and "keywords" lists in content/site.json. */
const extras: { now?: string[]; keywords?: string[] } = site;
export const now = extras.now ?? [];
export const siteKeywords = extras.keywords ?? [];

const WORK_DIR = path.join(process.cwd(), "content", "work");
const WRITING_DIR = path.join(process.cwd(), "content", "writing");
const WORK_IMAGES = path.join(process.cwd(), "public", "work");

const text = (value: FrontMatter[string] | undefined) => (typeof value === "string" ? value : "");
const list = (value: FrontMatter[string] | undefined) =>
  Array.isArray(value) ? value : typeof value === "string" && value ? [value] : [];

function read(dir: string, slug: string) {
  try {
    return parseFrontMatter(readFileSync(path.join(dir, `${slug}.md`), "utf8"));
  } catch {
    return undefined; // no file: the caller falls back to what it has
  }
}

/** True when public/work has the sized files for this picture (made by scripts/work-images.mjs). */
export const hasWorkPicture = (id: string, kind: "cover" | "wide" = "cover") =>
  existsSync(path.join(WORK_IMAGES, `${id}-${kind}-${kind === "cover" ? 560 : 960}.webp`));

export type Stat = { value: string; label: string };

export type CaseStudy = {
  project: Project;
  title: string;
  summary: string;
  services: string[];
  timeline: string;
  stats: Stat[];
  /**
   * Alt text of the project's pictures in public/work (<id>-cover-*.webp, tall, and <id>-wide-*.webp).
   * Undefined when the front matter has no "cover" or "wide" line or the files are missing:
   * the pages then draw a generative cover, or leave the wide picture out.
   */
  cover?: string;
  wide?: string;
  /** Markdown. Empty when the project has no file in content/work. */
  body: string;
};

/** A project always has a case study page: without a Markdown file it shows the short description. */
function caseStudy(project: Project): CaseStudy {
  const file = read(WORK_DIR, project.id);
  const data = file?.data ?? {};
  const picture = (kind: "cover" | "wide") => (hasWorkPicture(project.id, kind) && text(data[kind])) || undefined;
  return {
    project,
    title: text(data.title) || project.name,
    summary: text(data.summary) || project.description,
    services: list(data.services).length ? list(data.services) : project.tags,
    timeline: text(data.timeline),
    // Written as "value | label", for example "38% | faster checkout".
    stats: list(data.stats).map((stat) => {
      const [value, ...label] = stat.split("|");
      return { value: value.trim(), label: label.join("|").trim() };
    }),
    cover: picture("cover"),
    wide: picture("wide"),
    body: file?.body.trim() ?? "",
  };
}

/** Every project, in the order of content/projects.json. */
export const getCaseStudies = (): CaseStudy[] => projects.map(caseStudy);

export function getCaseStudy(slug: string): CaseStudy | undefined {
  const project = projects.find((item) => item.id === slug);
  return project && caseStudy(project);
}

export type Post = {
  slug: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  summary: string;
  tags: string[];
  body: string;
  /** Reading time in minutes. */
  minutes: number;
  headings: Heading[];
};

const WORDS_PER_MINUTE = 220;

/** Published posts, newest first. Files with "draft: true" are left out. */
export function getPosts(): Post[] {
  let files: string[] = [];
  try {
    files = readdirSync(WRITING_DIR);
  } catch {
    // no folder yet: no posts
  }
  return files
    .filter((file) => file.endsWith(".md"))
    .flatMap((file) => {
      const slug = file.slice(0, -3);
      const parsed = read(WRITING_DIR, slug);
      if (!parsed || parsed.data.draft === true) return [];
      const body = parsed.body.trim();
      const words = body.split(/\s+/).filter(Boolean).length;
      return {
        slug,
        title: text(parsed.data.title) || slug,
        date: text(parsed.data.date),
        summary: text(parsed.data.summary),
        tags: list(parsed.data.tags),
        body,
        minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
        headings: headings(body),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

export const getPost = (slug: string): Post | undefined => getPosts().find((post) => post.slug === slug);

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-03-04" becomes "4 March 2026". Anything that is not a date is returned as written. */
export function formatDate(iso: string) {
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? iso : dateFormat.format(date);
}
