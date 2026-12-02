import Link from "next/link";
import { Page, PageIntro } from "@/components/site/Page";
import { JsonLd, pageMeta, person } from "@/components/site/seo";
import { profile } from "@/data/content";
import { formatDate, getPosts } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

const description = `Notes by ${profile.name} on design, typography, CSS and building small things for the web.`;

export const metadata = pageMeta({ title: "Writing", description, path: "/writing" });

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
      />
      <div className="wrap">
        {posts.length === 0 && <p className="lead">Nothing published yet.</p>}
        <ol className="posts" role="list">
          {posts.map((post) => (
            <li key={post.slug} className="reveal">
              <article className="post-row">
                <time className="label" dateTime={post.date}>
                  {formatDate(post.date)}
                </time>
                <div>
                  <h2 className="post-title">
                    <Link href={`/writing/${post.slug}`} prefetch>
                      {post.title}
                    </Link>
                  </h2>
                  <p className="post-summary">{post.summary}</p>
                </div>
                <p className="label post-meta">
                  {post.minutes} min read
                  {post.tags.length > 0 && ` · ${post.tags.join(", ")}`}
                </p>
              </article>
            </li>
          ))}
        </ol>
      </div>
    </Page>
  );
}
