import Link from "next/link";
import { Fragment, type ReactNode } from "react";

/**
 * A small Markdown reader for the long-form files in content/ (case studies and writing).
 * It runs on the server only and returns React elements, so no parser ships to the browser
 * and nothing is injected as raw HTML.
 *
 * Supported: front matter, ## and ### headings, paragraphs, - and 1. lists, > quotes,
 * ``` code fences, --- rules, ![alt](src "caption") figures, and inline **bold**, *italic*,
 * `code` and [links](url). Anything else is shown as plain text. See CONTENT.md.
 */

export type FrontMatter = Record<string, string | string[] | boolean>;

/** Splits "---\nkey: value\n---\nbody". Values are strings, true/false, or [a, b] lists. */
export function parseFrontMatter(source: string): { data: FrontMatter; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!match) return { data: {}, body: source };
  const data: FrontMatter = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (!pair) continue;
    const raw = pair[2].trim();
    const unquote = (value: string) => value.trim().replace(/^(["'])(.*)\1$/, "$2");
    if (raw === "true" || raw === "false") data[pair[1]] = raw === "true";
    else if (raw.startsWith("[") && raw.endsWith("]")) {
      data[pair[1]] = raw.slice(1, -1).split(",").map(unquote).filter(Boolean);
    } else data[pair[1]] = unquote(raw);
  }
  return { data, body: source.slice(match[0].length) };
}

const INLINE = /\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const [whole, bold, italic, code, label, href] = match;
    if (bold !== undefined) out.push(<strong key={key++}>{inline(bold)}</strong>);
    else if (italic !== undefined) out.push(<em key={key++}>{inline(italic)}</em>);
    else if (code !== undefined) out.push(<code key={key++}>{code}</code>);
    else if (/^(\/|#)/.test(href)) out.push(<Link key={key++} href={href}>{inline(label)}</Link>);
    else if (/^(https?:|mailto:)/.test(href)) {
      out.push(<a key={key++} href={href} target="_blank" rel="noopener noreferrer">{inline(label)}</a>);
    } else out.push(whole);
    last = match.index + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export const slugify = (text: string) =>
  text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export type Heading = { depth: 2 | 3; text: string; id: string };

/** A ## or ### heading with words in it. A bare "## " is not one, and is shown as plain text. */
const HEADING = /^(#{2,3})\s+(\S.*)$/;

/**
 * Gives each heading its anchor, in document order. A repeated heading gets -2, -3 and so on,
 * so every anchor is unique. The contents list and the article both use this, so they agree.
 */
function anchors() {
  const seen = new Map<string, number>();
  return (text: string) => {
    const base = slugify(text) || "section";
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count > 1 ? `${base}-${count}` : base;
  };
}

/** The ## and ### headings of a document, for a table of contents. */
export function headings(body: string): Heading[] {
  const out: Heading[] = [];
  const anchor = anchors();
  let fenced = false;
  for (const line of body.split(/\r?\n/)) {
    if (line.startsWith("```")) fenced = !fenced;
    const match = !fenced && HEADING.exec(line);
    if (match) out.push({ depth: match[1].length as 2 | 3, text: match[2].replace(/[*`]/g, ""), id: anchor(match[2]) });
  }
  return out;
}

const FIGURE = /^!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)$/;
const BLOCK_START = /^(#{2,3}\s|>\s?|```|---+$|[-*]\s|\d+\.\s|!\[)/;

export function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  const anchor = anchors();
  let i = 0;
  const take = (test: (line: string) => boolean) => {
    const taken: string[] = [];
    while (i < lines.length && test(lines[i])) taken.push(lines[i++]);
    return taken;
  };

  while (i < lines.length) {
    const line = lines[i];
    const key = blocks.length;
    if (!line.trim()) {
      i++;
    } else if (line.startsWith("```")) {
      i++;
      const code = take((l) => !l.startsWith("```"));
      i++;
      blocks.push(<pre key={key}><code>{code.join("\n")}</code></pre>);
    } else if (HEADING.test(line)) {
      const [, marks, text] = HEADING.exec(line)!;
      const Tag = marks.length === 2 ? "h2" : "h3";
      blocks.push(<Tag key={key} id={anchor(text)}>{inline(text)}</Tag>);
      i++;
    } else if (/^---+$/.test(line.trim())) {
      blocks.push(<hr key={key} />);
      i++;
    } else if (FIGURE.test(line.trim())) {
      const [, alt, src, caption] = FIGURE.exec(line.trim())!;
      blocks.push(
        <figure key={key}>
          {/* eslint-disable-next-line @next/next/no-img-element -- content images are pre-sized files in public/ */}
          <img src={src} alt={alt} loading="lazy" decoding="async" />
          {caption && <figcaption>{inline(caption)}</figcaption>}
        </figure>,
      );
      i++;
    } else if (/^>\s?/.test(line)) {
      const quote = take((l) => /^>\s?/.test(l)).map((l) => l.replace(/^>\s?/, ""));
      blocks.push(<blockquote key={key}><p>{inline(quote.join(" "))}</p></blockquote>);
    } else if (/^[-*]\s/.test(line)) {
      const items = take((l) => /^[-*]\s/.test(l));
      blocks.push(<ul key={key}>{items.map((item, n) => <li key={n}>{inline(item.replace(/^[-*]\s+/, ""))}</li>)}</ul>);
    } else if (/^\d+\.\s/.test(line)) {
      const items = take((l) => /^\d+\.\s/.test(l));
      blocks.push(<ol key={key}>{items.map((item, n) => <li key={n}>{inline(item.replace(/^\d+\.\s+/, ""))}</li>)}</ol>);
    } else {
      const text = take((l) => l.trim() !== "" && !BLOCK_START.test(l));
      // A line that looks like a block start but was not handled above: show it as text.
      if (!text.length) text.push(lines[i++]);
      blocks.push(<p key={key}>{text.map((part, n) => <Fragment key={n}>{n > 0 && " "}{inline(part)}</Fragment>)}</p>);
    }
  }
  return <>{blocks}</>;
}
