import Link from "next/link";
import type { CSSProperties } from "react";
import { formatDate, type Post } from "@/lib/content";
import { EssayCover } from "./EssayCover";

/** The first lines of an essay as plain text, for its page on the desk. */
function opening(body: string) {
  return body
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block && !/^(#|>|[-*] |\d+\. |```|!\[|<)/.test(block))
    .slice(0, 2)
    .join(" ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*`]/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 420);
}

// Where each page lies on the desk: spread left to right, at a few fixed heights and tilts.
const SCATTER = { y: [0.35, 0.95, 0.05, 0.75], r: [-5, 3, -2, 5], mx: [0.05, 0.95, 0.1, 0.9] };
function place(index: number, count: number) {
  const along = count > 1 ? index / (count - 1) : 0.5;
  return {
    "--i": index,
    "--x": along,
    "--y": SCATTER.y[index % 4],
    "--r": `${SCATTER.r[index % 4]}deg`,
    "--mx": SCATTER.mx[index % 4],
    "--my": along,
  } as CSSProperties;
}

/**
 * The essays as one list that site.css lays out three ways (data-view: list, grid or desk).
 * The writing page points its ViewSwitch at the list's id; the home page shows it as a list.
 */
export function EssayList({ posts, id, heading = "h2" }: { posts: Post[]; id?: string; heading?: "h2" | "h3" }) {
  const Title = heading;
  return (
    <ol id={id} className="essays" role="list" data-view="list">
      {posts.map((post, index) => (
        <li key={post.slug} className="essay reveal" style={place(index, posts.length)}>
          <article>
            <EssayCover slug={post.slug} />
            <p className="essay-top">
              <time className="label" dateTime={post.date}>
                {formatDate(post.date)}
              </time>
              <span className="label essay-read">{post.minutes} min read</span>
            </p>
            <div className="essay-main">
              <Title className="essay-title">
                <Link href={`/writing/${post.slug}`} prefetch draggable={false}>
                  {post.title}
                </Link>
              </Title>
              <p className="essay-summary">{post.summary}</p>
              {/* Only shown on the desk, where each essay is its first page. */}
              <p className="essay-opening">{opening(post.body)}</p>
            </div>
            {post.tags.length > 0 && (
              <ul className="tags essay-tags" role="list" aria-label="Topics">
                {post.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
            )}
            <span className="essay-go" aria-hidden="true">
              →
            </span>
          </article>
        </li>
      ))}
    </ol>
  );
}
