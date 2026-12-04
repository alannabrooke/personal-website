import type { LibraryAppId } from "@/components/desktop/appCatalog";
import notesFile from "../../content/notes.json";
import projectsFile from "../../content/projects.json";
import resumeFile from "../../content/resume.json";
import site from "../../content/site.json";

/**
 * The site's words live in the content/ folder at the root of the repo (see CONTENT.md).
 * This module gives them types and hands them to both the desktop and the pages.
 * It is imported by client components, so keep it to small structured data:
 * long-form writing stays in Markdown and is read on the server (src/lib/content).
 */

export type Social = { id: string; label: string; href: string };

export const profile = {
  name: site.name,
  initials: site.initials,
  title: site.title,
  location: site.location,
  email: site.email,
  // Shown in the terminal prompt: user@host
  handle: site.handle,
  host: site.host,
  tagline: site.tagline,
  description: site.description,
  availability: site.availability,
  now: site.now as string[],
  bio: site.bio as string[],
};

export const socials: Social[] = site.socials;
const social = (id: string): Social => socials.find((item) => item.id === id) ?? { id, label: id, href: "#" };
export const githubLink = social("github");
export const linkedinLink = social("linkedin");

export const portraitPhoto = {
  id: "alanna-portrait",
  title: "Alanna Portrait",
  src: "/portraits/smile-1333-v2.webp",
  alt: "Portrait of Alanna smiling, with long dark hair, against a pale gray studio backdrop",
};

export const desktopPhotos = [
  {
    id: "baby-alanna",
    title: "Baby Alanna",
    src: "/photos/baby-alanna-v2.webp",
    alt: "Alanna as a baby wearing a straw hat",
  },
  portraitPhoto,
];

export const portfolioPhotos = [
  { id: "coastal-dusk", title: "Coastal Dusk", src: "/wallpapers/coastal-dusk.webp" },
  ...desktopPhotos,
];

export type Note = {
  id: string;
  title: string;
  date: string;
  body: string[];
};

// Shown in the Notes app. The first note is selected when the app opens.
// "{name}" in a line is replaced with the name from site.json.
export const notes: Note[] = (notesFile as Note[]).map((note) => ({
  ...note,
  body: note.body.map((line) => line.replaceAll("{name}", site.name)),
}));

export type Project = {
  /** Also the slug of the case study page: /work/<id>, written in content/work/<id>.md. */
  id: string;
  name: string;
  year: string;
  role: string;
  client?: string;
  description: string;
  tags: string[];
  href?: string;
  color: string; // folder tint and case study accent, any CSS color
  featured?: boolean;
};

// Shown in Finder and on /work.
export const projects: Project[] = projectsFile;

export type Resume = {
  summary: string;
  experience: { role: string; company: string; period: string; points: string[] }[];
  education: { school: string; degree: string; period: string }[];
  skills: string[];
};

// Shown in Preview and on /resume.
export const resume: Resume = resumeFile;

export type IconName =
  | "finder"
  | "notes"
  | "mail"
  | "preview"
  | "photos"
  | "terminal"
  | "trash"
  | "github"
  | "linkedin"
  | "launchpad"
  | LibraryAppId;

// Optional: replace any app icon with your own image.
// Put the file in public/icons/ and add a line here, for example:
//   finder: "/icons/finder.png",
// Square PNG, SVG or WebP files around 512×512 work best. Use only icons you
// made or have a license to use on a website. Leave an entry out to keep the
// built-in icon.
export const customIcons: Partial<Record<IconName, string>> = {};
