import type { CSSProperties } from "react";
import Link from "next/link";
import { Page, PageIntro } from "@/components/site/Page";
import { ViewSwitch } from "@/components/site/ViewSwitch";
import { JsonLd, pageMeta, person } from "@/components/site/seo";
import { profile } from "@/data/content";
import { formatDate, getPosts } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

const description = `Notes by ${profile.name} on design, typography, CSS and building small things for the web.`;

export const metadata = pageMeta({ title: "Writing", description, path: "/writing" });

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

export default function WritingPage() {
  const posts = getPosts();
  return (
    <Page>
      <JsonLd
        data={{
          "@type": "Blog",
          name: `Writing by ${profile.name}`,
          description,
          url: absoluteUrl("/writing"),
          author: person,
          blogPost: posts.map((post) => ({
            "@type": "BlogPosting",
            headline: post.title,
            datePublished: post.date,
            url: absoluteUrl(`/writing/${post.slug}`),
          })),
        }}
      />
      <PageIntro
        label={`Writing · ${posts.length} ${posts.length === 1 ? "essay" : "essays"}`}
        title="Writing"
        lead="Short essays on design, type and code. Written slowly, published rarely."
      >
        {posts.length > 1 && <ViewSwitch target="essays" />}
      </PageIntro>
      <div className="wrap">
        {posts.length === 0 && <p className="lead">Nothing published yet.</p>}
        {/* One list, three layouts: site.css reads data-view, which the toggle above sets. */}
        <ol id="essays" className="essays" role="list" data-view="list">
          {posts.map((post, index) => (
            <li key={post.slug} className="essay reveal" style={place(index, posts.length)}>
              <article>
                <p className="essay-top">
                  <time className="label" dateTime={post.date}>
                    {formatDate(post.date)}
                  </time>
                  <span className="label essay-read">{post.minutes} min read</span>
                </p>
                <div className="essay-main">
                  <h2 className="essay-title">
                    <Link href={`/writing/${post.slug}`} prefetch draggable={false}>
                      {post.title}
                    </Link>
                  </h2>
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
        <p className="essays-hint label">
          <span className="hint-fine">Drag the pages around. Click one to read it.</span>
          <span className="hint-coarse">Tap a page to read it.</span>
        </p>
      </div>
    </Page>
  );
}
