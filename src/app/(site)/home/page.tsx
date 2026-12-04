import Link from "next/link";
import type { CSSProperties } from "react";
import { LocalTime } from "@/components/site/LocalTime";
import { Page, Section } from "@/components/site/Page";
import { JsonLd, pageMeta, person } from "@/components/site/seo";
import { WorkImage } from "@/components/site/WorkImage";
import { profile } from "@/data/content";
import { labTools } from "@/lab/registry";
import { formatDate, getCaseStudies, getPosts, hasWorkPicture, siteKeywords } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

export const metadata = pageMeta({
  title: "Home",
  description: profile.description,
  path: "/home",
  keywords: siteKeywords,
});

const TILE_SIZES = "(min-width: 64rem) 25vw, 50vw";

/** The front door of the plain site: who, a few projects, the latest writing, and the ways in. */
export default function HomePage() {
  const studies = getCaseStudies().slice(0, 4);
  const posts = getPosts().slice(0, 3);
  const tools = labTools.slice(0, 4);
  return (
    <Page>
      <JsonLd data={{ "@type": "WebSite", name: profile.name, url: absoluteUrl("/home"), author: person }} />

      <header className="intro wrap">
        <p className="label">
          {profile.name} <span aria-hidden="true">·</span> {profile.title} <span aria-hidden="true">·</span> {profile.location}
        </p>
        <h1 className="display display-long">{profile.tagline}</h1>
        <p className="lead">{profile.bio[0]}</p>
        <p className="label">
          {profile.availability} <span aria-hidden="true">·</span> São Paulo <LocalTime timeZone="America/Sao_Paulo" />
        </p>
        <p className="home-links">
          <Link className="arrow-link primary" href="/work">
            See the work
          </Link>
          <Link className="arrow-link" href="/about">
            About me
          </Link>
          {/* A plain link: the desktop has its own styles, so going there is a full page load. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="arrow-link outline" href="/">
            Open the desktop
          </a>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="arrow-link outline" href="/?os=win98">
            Boot Windows 98
          </a>
        </p>
      </header>

      <Section title="Selected work" className="home-wide">
        <ul className="tiles tiles-captioned" role="list">
          {studies.map(({ project, cover }, index) => (
            <li key={project.id} className="reveal" style={{ "--i": index % 4 } as CSSProperties}>
              <Link className="tile-link" href={`/work/${project.id}`} prefetch data-cursor={project.name} data-cursor-note={`${project.role}, ${project.year}`}>
                <span className="tile media">
                  <WorkImage id={project.id} kind="cover" alt={cover} color={project.color} sizes={TILE_SIZES} eager={index < 4} />
                </span>
                <span className="tile-caption">
                  <h3>{project.name}</h3>
                  <span>
                    {project.role} · {project.year}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p>
          <Link className="arrow-link" href="/work">
            All projects
          </Link>
        </p>
      </Section>

      {posts.length > 0 && (
        <Section title="Latest writing" className="home-wide">
          <ol className="posts" role="list">
            {posts.map((post) => (
              <li key={post.slug} className="reveal">
                <article className="post-row">
                  <time className="label" dateTime={post.date}>
                    {formatDate(post.date)}
                  </time>
                  <div>
                    <h3 className="post-title">
                      <Link href={`/writing/${post.slug}`} prefetch>
                        {post.title}
                      </Link>
                    </h3>
                    <p className="post-summary">{post.summary}</p>
                  </div>
                  <p className="label post-meta">{post.minutes} min read</p>
                </article>
              </li>
            ))}
          </ol>
          <p>
            <Link className="arrow-link" href="/writing">
              All writing
            </Link>
          </p>
        </Section>
      )}

      <Section title="The Lab" className="home-wide">
        <ul className="tiles tiles-captioned" role="list">
          {tools.map((tool, index) => (
            <li key={tool.slug} className="reveal" style={{ "--i": index % 4 } as CSSProperties}>
              <Link className="tile-link" href={`/lab/${tool.slug}`} prefetch data-cursor={tool.title} data-cursor-note={tool.kicker}>
                <span className="tile media">
                  <WorkImage id={`lab-${tool.slug}`} kind="cover" alt={hasWorkPicture(`lab-${tool.slug}`) ? tool.kicker : undefined} color={tool.accent} sizes={TILE_SIZES} />
                </span>
                <span className="tile-caption">
                  <h3>{tool.title}</h3>
                  <span>{tool.kicker}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p>
          <Link className="arrow-link" href="/lab">
            Open the Lab ({labTools.length} tools)
          </Link>
        </p>
      </Section>

      {profile.now.length > 0 && (
        <Section title="Now">
          <ul className="now-list" role="list">
            {profile.now.map((item) => {
              const colon = item.indexOf(":");
              const prefix = colon === -1 ? null : item.slice(0, colon + 1);
              const rest = colon === -1 ? item : item.slice(colon + 1);
              return (
                <li key={item}>
                  {prefix ? (
                    <>
                      <strong>{prefix}</strong>
                      {rest}
                    </>
                  ) : (
                    item
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      <Section title="Contact">
        <p className="lead">{profile.availability}.</p>
        <p className="home-links">
          <a className="arrow-link arrow-out primary" href={`mailto:${profile.email}`}>
            {profile.email}
          </a>
          <Link className="arrow-link outline" href="/resume">
            Read the résumé
          </Link>
        </p>
      </Section>
    </Page>
  );
}
