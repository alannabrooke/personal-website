import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Page } from "@/components/site/Page";
import { breadcrumbs, JsonLd, pageMeta, person } from "@/components/site/seo";
import { formatDate, getPost, getPosts } from "@/lib/content";
import { Markdown } from "@/lib/content/markdown";
import { absoluteUrl } from "@/lib/site";

// The build needs at least one entry. With no posts the placeholder simply renders the 404.
export function generateStaticParams() {
  const posts = getPosts();
  return posts.length ? posts.map((post) => ({ slug: post.slug })) : [{ slug: "none" }];
}

// Reading the slug at the top keeps a real 404 status for unknown slugs (inside <Suspense> the
// status would already be sent). The page is prerendered, so "blocking" here means waiting for a static file.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/writing/[slug]">): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return {};
  return pageMeta({
    title: post.title,
    description: post.summary,
    path: `/writing/${post.slug}`,
    keywords: post.tags,
    published: post.date,
  });
}

export default async function PostPage({ params }: PageProps<"/writing/[slug]">) {
  const { slug } = await params;
  const posts = getPosts();
  const index = posts.findIndex((post) => post.slug === slug);
  if (index < 0) notFound();
  const post = posts[index];
  const path = `/writing/${post.slug}`;
  // Posts are sorted newest first.
  const newer = posts[index - 1];
  const older = posts[index + 1];

  return (
    <Page className="post">
      <JsonLd
        data={{
          "@type": "BlogPosting",
          headline: post.title,
          description: post.summary,
          datePublished: post.date,
          dateModified: post.date,
          url: absoluteUrl(path),
          mainEntityOfPage: absoluteUrl(path),
          keywords: post.tags.join(", "),
          wordCount: post.body.split(/\s+/).length,
          author: person,
          publisher: person,
        }}
      />
      <JsonLd data={breadcrumbs([["Writing", "/writing"], [post.title, path]])} />

      <article>
        <header className="intro wrap">
          <p className="label">
            <Link className="wipe" href="/writing">
              Writing
            </Link>{" "}
            / <time dateTime={post.date}>{formatDate(post.date)}</time> <span aria-hidden="true">·</span> {post.minutes} min read
          </p>
          <h1 className="display display-long">{post.title}</h1>
          {post.summary && <p className="lead">{post.summary}</p>}
          {post.tags.length > 0 && (
            <ul className="tags" role="list" aria-label="Topics">
              {post.tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          )}
        </header>

        <div className="post-body wrap">
          {post.headings.length > 1 && (
            <nav className="toc" aria-label="On this page">
              <p className="label">On this page</p>
              <ol role="list">
                {post.headings.map((heading) => (
                  <li key={heading.id} className={heading.depth === 3 ? "toc-sub" : undefined}>
                    <a className="wipe" href={`#${heading.id}`}>
                      {heading.text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <div className="prose">
            <Markdown source={post.body} />
          </div>
        </div>
      </article>

      {(newer || older) && (
        <nav className="pager wrap" aria-label="More writing">
          {older && (
            <Link className="pager-link" href={`/writing/${older.slug}`} rel="prev" prefetch>
              <span className="label">Older</span>
              <span className="pager-name">{older.title}</span>
            </Link>
          )}
          {newer && (
            <Link className="pager-link pager-next" href={`/writing/${newer.slug}`} rel="next" prefetch>
              <span className="label">Newer</span>
              <span className="pager-name">{newer.title}</span>
            </Link>
          )}
        </nav>
      )}
    </Page>
  );
}
