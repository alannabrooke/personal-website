#!/usr/bin/env node
/**
 * Checks everything in content/ before it reaches the site. Run it with: npm run content:check
 *
 * Plain Node, no dependencies. Errors end with exit code 1, warnings with 0.
 * The rules mirror the types in src/data/content.ts and the front matter and Markdown
 * that src/lib/content/markdown.tsx can read. If those change, change this file too.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const at = (path) => join(root, path);

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// Written as a code point so this file passes its own rule.
const EM_DASH = String.fromCharCode(0x2014);
/** Pages that exist besides the ones made from content. */
const PAGES = ["/", "/about", "/work", "/writing", "/lab", "/resume"];
/** The four JSON files are downloaded by every visitor, so they have a size budget. */
const JSON_BUDGET = 16_000;

// ---------------------------------------------------------------- reporting

/** file -> [{ level, message }], in the order the problems were found. */
const found = new Map();
const report = (level) => (file, message) => found.set(file, [...(found.get(file) ?? []), { level, message }]);
const error = report("error");
const warn = report("warning");
const count = (amount, word) => `${amount} ${word}${amount === 1 ? "" : "s"}`;

// ---------------------------------------------------------------- field rules
// A rule takes a value and returns a sentence ending such as 'is empty', or nothing when the value is fine.

const describe = (value) =>
  Array.isArray(value) ? "a list" : value === null ? "nothing (null)" : { string: "text", boolean: "true or false", number: "a number", object: "a group in { }" }[typeof value];

const text = ({ pattern, hint, max, allowEmpty = false } = {}) => (value) => {
  if (typeof value !== "string") return `should be text in "quotes", but it is ${describe(value)}`;
  if (!allowEmpty && !value.trim()) return "is empty";
  if (pattern && !pattern.test(value)) return `${hint}, but it is "${value}"`;
  if (max && value.length > max) return `is ${value.length} characters long, the limit is ${max}`;
};
const flag = (value) => (typeof value === "boolean" ? undefined : `should be true or false without quotes, but it is ${describe(value)}`);
const listOf = (rule, { min = 1, max = Infinity } = {}) => (value) => {
  if (!Array.isArray(value)) return `should be a list in [ ], but it is ${describe(value)}`;
  if (value.length < min) return `needs at least ${min} ${min === 1 ? "item" : "items"}, but it has ${value.length}`;
  if (value.length > max) return `can have at most ${max} items, but it has ${value.length}`;
  for (const [index, item] of value.entries()) {
    const problem = rule(item);
    if (problem) return `item ${index + 1} ${problem}`;
  }
};
const optional = (rule) => Object.assign((value) => rule(value), { optional: true });

const id = text({ pattern: KEBAB, hint: "should be lowercase words joined by hyphens, like my-project" });
const httpsUrl = text({ pattern: /^https:\/\/\S+$/, hint: "should be a full link starting with https://" });
const isoDate = (value) => {
  const problem = text({ pattern: /^\d{4}-\d{2}-\d{2}$/, hint: "should be a date written as YYYY-MM-DD, like 2026-03-14" })(value);
  if (problem) return problem;
  const day = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== value) return `is not a real date ("${value}")`;
};
const stat = text({ pattern: /^[^|]*\S[^|]*\|[^|]*\S[^|]*$/, hint: 'should be "value | label", like "38% | faster checkout"' });

/** Checks one { } group against a shape of rules. `where` names the group in messages, for example 'project 2 (trama): '. */
function checkShape(file, where, value, shape) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    error(file, `${where}should be a group in { }, but it is ${describe(value)}.`);
    return false;
  }
  for (const [key, rule] of Object.entries(shape)) {
    if (!(key in value)) {
      if (!rule.optional) error(file, `${where}"${key}" is missing.`);
      continue;
    }
    const problem = rule(value[key]);
    if (problem) error(file, `${where}"${key}" ${problem}.`);
  }
  for (const key of Object.keys(value)) {
    if (!(key in shape) && key !== "$schema") warn(file, `${where}"${key}" is not a field the site reads. Check the spelling, or remove it.`);
  }
  return true;
}

/** Reports ids used twice. `label` is the word for one entry, for example 'project'. */
function checkUnique(file, label, ids) {
  const seen = new Set();
  for (const value of ids) {
    if (seen.has(value)) error(file, `Two ${label}s share the id "${value}". Every id must be different.`);
    seen.add(value);
  }
}

// ---------------------------------------------------------------- reading files

function readJson(file) {
  if (!existsSync(at(file))) return void error(file, "This file is missing.");
  try {
    return JSON.parse(readFileSync(at(file), "utf8"));
  } catch (cause) {
    error(file, `This is not valid JSON, so the site cannot read it (${cause.message}). The usual cause is a missing comma or quote.`);
  }
}

const markdownFiles = (folder) => (existsSync(at(folder)) ? readdirSync(at(folder)).filter((name) => name.endsWith(".md")).sort() : []);

/** The same front matter rules as parseFrontMatter in src/lib/content/markdown.tsx, with complaints. */
function readMarkdown(file) {
  const source = readFileSync(at(file), "utf8");
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!match) {
    error(file, "The file must start with front matter: a line of ---, the fields, then another line of ---.");
    return { data: {}, body: source, firstLine: 1 };
  }
  const data = {};
  const unquote = (value) => value.trim().replace(/^(["'])(.*)\1$/, "$2");
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    const pair = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (!pair) {
      error(file, `Front matter line "${line.trim()}" is not "key: value". Every field must fit on one line.`);
      continue;
    }
    const [, key, rest] = pair;
    const raw = rest.trim();
    if (key in data) error(file, `Front matter has "${key}" twice.`);
    if (raw === "true" || raw === "false") data[key] = raw === "true";
    else if (raw.startsWith("[") && raw.endsWith("]")) {
      const parts = raw.slice(1, -1).split(",").map((part) => part.trim());
      // Lists are split at every comma, even inside quotes, so a quoted item with a comma arrives in two halves.
      if (parts.some((part) => /^["']/.test(part) !== /["']$/.test(part))) {
        error(file, `An item in "${key}" contains a comma. Lists are split at commas, so reword that item without one.`);
      }
      data[key] = parts.map(unquote).filter(Boolean);
    } else data[key] = unquote(raw);
  }
  // firstLine lets problems in the text be reported with the line number an editor shows.
  return { data, body: source.slice(match[0].length), firstLine: match[0].split("\n").length };
}

// ---------------------------------------------------------------- site.json

function checkSite() {
  const file = "content/site.json";
  const site = readJson(file);
  if (!site) return;
  const ok = checkShape(file, "", site, {
    draft: flag,
    url: text({ pattern: /^https:\/\/[^/\s]+$/, hint: "should be the site's address with https:// and no slash at the end, like https://alanna.design" }),
    name: text(),
    initials: text({ max: 3 }),
    title: text(),
    location: text(),
    email: text({ pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, hint: "should be an email address" }),
    handle: text({ pattern: /^[a-z0-9_-]+$/, hint: "should be lowercase with no spaces (it is the user in the Terminal prompt)" }),
    host: text({ pattern: /^[a-z0-9_-]+$/, hint: "should be lowercase with no spaces (it is the computer in the Terminal prompt)" }),
    tagline: text({ max: 120 }),
    description: text(),
    availability: text(),
    bio: listOf(text()),
    now: optional(listOf(text())),
    keywords: optional(listOf(text())),
    socials: listOf(() => undefined),
  });
  if (!ok) return;

  if (Array.isArray(site.socials)) {
    site.socials.forEach((social, index) => checkShape(file, `socials, item ${index + 1}: `, social, { id, label: text(), href: httpsUrl }));
    const ids = site.socials.map((social) => social?.id);
    checkUnique(file, "social link", ids);
    for (const needed of ["github", "linkedin"]) {
      if (!ids.includes(needed)) warn(file, `socials has no "${needed}" entry. The desktop has a ${needed} icon that will lead nowhere.`);
    }
  }

  if (typeof site.description === "string") {
    const length = site.description.length;
    if (length < 120 || length > 160) {
      warn(file, `"description" is ${length} characters. Search results show about 150 to 160, so aim for that range.`);
    }
  }

  const exampleEmail = /@example\.(com|org|net)$/i.test(site.email ?? "");
  const exampleUrl = /^https:\/\/(www\.)?example\.(com|org|net)$/i.test(site.url ?? "");
  // Placeholders are fine while drafting, but not on a site that asks to be indexed.
  const placeholder = site.draft === false ? error : warn;
  if (exampleEmail) placeholder(file, `"email" is still the example address (${site.email}). Messages from the site will go nowhere.`);
  if (exampleUrl) placeholder(file, `"url" is still ${site.url}. Set it to the real address so links and previews point to your site.`);
  if (site.draft === true) {
    warn(file, '"draft" is true, so search engines are told not to index the site. Set it to false when your real content is in.');
  }
}

// ---------------------------------------------------------------- projects.json and content/work

function checkProjects() {
  const file = "content/projects.json";
  const projects = readJson(file);
  if (projects === undefined) return [];
  if (!Array.isArray(projects)) {
    error(file, "This file should be a list of projects in [ ].");
    return [];
  }

  projects.forEach((project, index) => {
    const where = `project ${index + 1}${typeof project?.id === "string" ? ` (${project.id})` : ""}: `;
    checkShape(file, where, project, {
      id,
      name: text(),
      year: text({ pattern: /^\d{4}$/, hint: 'should be four digits in quotes, like "2025"' }),
      role: text(),
      client: optional(text()),
      description: text({ max: 220 }),
      tags: listOf(text(), { max: 5 }),
      href: optional(text({ pattern: /^(https?:\/\/|\/)\S+$/, hint: "should be a link starting with https:// or /" })),
      color: text({ pattern: /^#[0-9a-fA-F]{6}$/, hint: "should be a six-digit hex colour, like #c9683f" }),
      featured: optional(flag),
    });
  });

  const ids = projects.map((project) => project?.id).filter((value) => typeof value === "string");
  checkUnique(file, "project", ids);
  if (projects.length && !projects.some((project) => project?.featured === true)) {
    warn(file, 'No project has "featured": true. Mark about three so the site has something to highlight.');
  }

  const studies = markdownFiles("content/work").map((name) => name.slice(0, -3));
  for (const projectId of ids) {
    if (!studies.includes(projectId)) error(file, `Project "${projectId}" has no case study. Add the file content/work/${projectId}.md.`);
  }
  for (const study of studies) {
    if (!ids.includes(study)) {
      error(`content/work/${study}.md`, `No project in content/projects.json has the id "${study}". Add the project, rename this file, or delete it.`);
    }
  }
  return ids;
}

function checkCaseStudy(file, links) {
  const { data, body, firstLine } = readMarkdown(file);
  checkShape(file, "front matter: ", data, {
    title: text({ max: 90 }),
    summary: text({ max: 300 }),
    services: listOf(text()),
    timeline: text(),
    stats: listOf(stat, { min: 2, max: 4 }),
    cover: optional(text({ max: 160 })),
    wide: optional(text({ max: 160 })),
  });
  // "cover" and "wide" describe pictures in public/work. Without the files the pages fall back quietly, so say so here.
  const id = file.slice(file.lastIndexOf("/") + 1, -3);
  for (const [kind, width] of [["cover", 560], ["wide", 960]]) {
    if (typeof data[kind] === "string" && !existsSync(at(`public/work/${id}-${kind}-${width}.webp`))) {
      warn(file, `front matter: "${kind}" describes a picture, but public/work/${id}-${kind}-${width}.webp does not exist. Make the files with: node scripts/work-images.mjs <folder>.`);
    }
  }
  checkBody(file, body, firstLine, links, 200);
}

// ---------------------------------------------------------------- content/writing

function checkPost(file, links) {
  const { data, body, firstLine } = readMarkdown(file);
  const slug = file.slice(file.lastIndexOf("/") + 1, -3);
  if (!KEBAB.test(slug)) error(file, "The file name becomes the page address, so it must be lowercase words joined by hyphens, like my-first-post.md.");
  checkShape(file, "front matter: ", data, {
    title: text({ max: 90 }),
    date: isoDate,
    summary: text({ max: 300 }),
    tags: listOf(text(), { max: 5 }),
    draft: optional(flag),
  });
  if (typeof data.date === "string" && !isoDate(data.date) && new Date(`${data.date}T00:00:00Z`) > new Date()) {
    warn(file, `"date" (${data.date}) is in the future.`);
  }
  checkBody(file, body, firstLine, links, 150);
  return data.draft === true;
}

// ---------------------------------------------------------------- Markdown bodies

/** Turns a heading into its anchor, the same way slugify does in src/lib/content/markdown.tsx. */
const anchor = (heading) =>
  heading.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function checkBody(file, body, firstLine, links, minWords) {
  const lines = body.split(/\r?\n/);
  const anchors = new Set();
  const prose = [];
  let fenced = false;
  lines.forEach((line, index) => {
    if (line.startsWith("```")) fenced = !fenced;
    else if (!fenced) prose.push({ line, number: firstLine + index });
  });
  if (fenced) error(file, "A code block is opened with ``` but never closed.");
  // Repeated headings get -2, -3 and so on, as in src/lib/content/markdown.tsx.
  const seen = new Map();
  for (const { line, number } of prose) {
    const heading = /^#{2,3}\s+(\S.*)$/.exec(line);
    if (heading) {
      const base = anchor(heading[1]) || "section";
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      anchors.add(count > 1 ? `${base}-${count}` : base);
    } else if (/^#{2,3}\s*$/.test(line)) {
      error(file, `Line ${number} is a heading with no words. Write the heading after the ## or delete the line.`);
    }
  }

  let words = 0;
  for (const { line, number } of prose) {
    const here = `Line ${number}`;
    words += line.split(/\s+/).filter((word) => /\w/.test(word)).length;
    if (/^#\s/.test(line)) error(file, `${here} is a # heading. The page title comes from "title" in the front matter, so start sections with ##.`);
    if (/^#{4,}\s/.test(line)) error(file, `${here} uses a heading smaller than ###, which the site shows as plain text. Use ## or ###.`);
    if (/^\s+([-*]|\d+\.)\s/.test(line)) warn(file, `${here} is an indented list item. Lists inside lists are not supported, so it will not look like a list.`);
    if (/^\s*\|.*\|\s*$/.test(line)) warn(file, `${here} looks like a table. Tables are not supported and will show as plain text.`);

    const plain = line.replace(/`[^`]*`/g, "");
    if (/<\/?[a-z][^>]*>/i.test(plain)) warn(file, `${here} contains HTML. It will be shown as text, not as formatting.`);

    const figure = /^!\[([^\]]*)\]\((\S+?)(?:\s+"[^"]*")?\)$/.exec(line.trim());
    if (figure) {
      const [, alt, src] = figure;
      if (!alt.trim()) warn(file, `${here}: the image has no description. Write what it shows between the [ ] for people who cannot see it.`);
      if (!src.startsWith("/")) error(file, `${here}: image paths must start with /, pointing at a file in the public folder (found "${src}").`);
      else if (!existsSync(at(join("public", src)))) error(file, `${here}: the image public${src} does not exist.`);
      continue;
    }
    if (/!\[/.test(plain)) warn(file, `${here}: an image must be on a line of its own, or it is shown as text.`);

    for (const [, href] of plain.matchAll(/(?<!!)\[[^\]]+\]\(([^)]*)\)/g)) {
      if (/\s/.test(href.trim())) error(file, `${here}: the link (${href}) has a space in it. Links cannot have spaces or titles.`);
      else if (href.startsWith("#")) {
        if (!anchors.has(href.slice(1))) warn(file, `${here}: the link ${href} does not match any heading in this file.`);
      } else if (href.startsWith("/")) {
        const path = href.replace(/[?#].*$/, "").replace(/(.)\/$/, "$1");
        const known = links.has(path) || (existsSync(at(join("public", path))) && statSync(at(join("public", path))).isFile());
        if (!known && /^\/(work|writing|lab)\//.test(path)) error(file, `${here}: the link ${href} goes to a page that does not exist.`);
        else if (!known) warn(file, `${here}: the link ${href} is not a page this check knows about.`);
      } else if (!/^(https?:|mailto:)/.test(href)) {
        error(file, `${here}: the link (${href}) must start with /, #, https:// or mailto:. As written it is shown as plain text.`);
      }
    }
  }
  if (words < minWords) warn(file, `The text is only ${count(words, "word")} long. It may look unfinished on the page.`);
}

// ---------------------------------------------------------------- notes.json

function checkNotes() {
  const file = "content/notes.json";
  const notes = readJson(file);
  if (notes === undefined) return 0;
  if (!Array.isArray(notes)) {
    error(file, "This file should be a list of notes in [ ].");
    return 0;
  }

  notes.forEach((note, index) => {
    const where = `note ${index + 1}${typeof note?.id === "string" ? ` (${note.id})` : ""}: `;
    checkShape(file, where, note, { id, title: text(), date: text(), body: listOf(text({ allowEmpty: true })) });
    const tokens = Array.isArray(note?.body) ? note.body.join(" ").match(/\{\w+\}/g) ?? [] : [];
    for (const token of new Set(tokens)) {
      if (token !== "{name}") warn(file, `${where}${token} is not replaced with anything. Only {name} is.`);
    }
  });
  const ids = notes.map((note) => note?.id).filter((value) => typeof value === "string");
  checkUnique(file, "note", ids);
  if (!ids.includes("about")) error(file, 'There must be a note with the id "about". The desktop opens it from the menu bar, the dock and the Terminal.');
  return notes.length;
}

// ---------------------------------------------------------------- resume.json

function checkResume() {
  const file = "content/resume.json";
  const resume = readJson(file);
  if (!resume) return;
  const group = listOf(() => undefined);
  if (!checkShape(file, "", resume, { summary: text({ max: 320 }), experience: group, education: listOf(() => undefined, { min: 0 }), skills: listOf(text()) })) return;

  if (Array.isArray(resume.experience)) {
    resume.experience.forEach((job, index) => {
      const where = `experience, item ${index + 1}: `;
      checkShape(file, where, job, { role: text(), company: text(), period: text(), points: listOf(text()) });
      const points = Array.isArray(job?.points) ? job.points : [];
      if (points.length > 3 || points.some((point) => typeof point === "string" && point.length > 160)) {
        warn(file, `${where}has more than three points or a point over 160 characters. The résumé in Preview is one fixed page and may cut it off.`);
      }
    });
    if (resume.experience.length > 4) warn(file, "More than four jobs may not fit on the one-page résumé in Preview.");
  }
  if (Array.isArray(resume.education)) {
    resume.education.forEach((entry, index) => checkShape(file, `education, item ${index + 1}: `, entry, { school: text(), degree: text(), period: text() }));
  }
  if (Array.isArray(resume.skills) && resume.skills.length > 16) warn(file, `${resume.skills.length} skills is a long list. Ten to fourteen read best.`);
}

// ---------------------------------------------------------------- checks across every file

function checkHouseStyle() {
  let jsonBytes = 0;
  for (const name of readdirSync(at("content"), { recursive: true }).sort()) {
    const file = `content/${name}`;
    if (!/\.(json|md)$/.test(file) || file.startsWith("content/schema/")) continue;
    const source = readFileSync(at(file), "utf8");
    if (/^content\/[^/]+\.json$/.test(file)) jsonBytes += Buffer.byteLength(source);
    source.split(/\r?\n/).forEach((line, index) => {
      if (line.includes(EM_DASH)) error(file, `Line ${index + 1} has an em dash (${EM_DASH}). Use a comma, a full stop, a colon or brackets instead.`);
    });
  }
  if (jsonBytes > JSON_BUDGET) {
    warn("content/", `The JSON files add up to ${(jsonBytes / 1000).toFixed(1)} kB and every visitor downloads them. Keep them under ${JSON_BUDGET / 1000} kB: long text belongs in the Markdown files.`);
  }
}

/** The slugs of the Lab tools, read from the registry so links to /lab/<slug> can be checked. */
function labSlugs() {
  const registry = "src/lab/registry.ts";
  if (!existsSync(at(registry))) {
    warn(registry, "The Lab registry was not found, so links to /lab/... were not checked.");
    return [];
  }
  return [...readFileSync(at(registry), "utf8").matchAll(/^\s*slug:\s*"([^"]+)"/gm)].map((match) => match[1]);
}

// ---------------------------------------------------------------- run

if (!existsSync(at("content"))) {
  console.error("There is no content folder. Run this from the project: npm run content:check");
  process.exit(1);
}

checkSite();
const projectIds = checkProjects();
const noteCount = checkNotes();
checkResume();

const posts = markdownFiles("content/writing");
const links = new Set([
  ...PAGES,
  ...projectIds.map((value) => `/work/${value}`),
  ...posts.map((name) => `/writing/${name.slice(0, -3)}`),
  ...labSlugs().map((slug) => `/lab/${slug}`),
]);
for (const name of markdownFiles("content/work")) checkCaseStudy(`content/work/${name}`, links);
const drafts = posts.filter((name) => checkPost(`content/writing/${name}`, links)).length;
checkHouseStyle();

const colour = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code, value) => (colour ? `\u001b[${code}m${value}\u001b[0m` : value);
const all = [...found.values()].flat();
const errors = all.filter((problem) => problem.level === "error").length;
const warnings = all.length - errors;

console.log(`\n${paint(1, "Content check")}`);
console.log(`Read ${count(projectIds.length, "project")}, ${count(posts.length, "post")} (${count(drafts, "draft")}) and ${count(noteCount, "note")}.\n`);
for (const [file, problems] of [...found].sort(([a], [b]) => a.localeCompare(b))) {
  console.log(paint(1, file));
  for (const { level, message } of problems) {
    console.log(`  ${level === "error" ? paint(31, "error  ") : paint(33, "warning")}  ${message}`);
  }
  console.log("");
}

if (errors) {
  console.log(paint(31, `${count(errors, "error")}, ${count(warnings, "warning")}.`), "Fix the errors, then run npm run content:check again.\n");
  process.exit(1);
}
console.log(
  warnings
    ? `${paint(32, "No errors.")} ${count(warnings, "warning")}: these are reminders, the site still works.\n`
    : `${paint(32, "Everything looks good.")}\n`,
);
