import Link from "next/link";
import type { CSSProperties } from "react";
import { EssayList } from "@/components/site/EssayList";
import { Page, Section } from "@/components/site/Page";
import { JsonLd, pageMeta, person } from "@/components/site/seo";
import { WorkImage } from "@/components/site/WorkImage";
import { profile } from "@/data/content";
import { labTools } from "@/lab/registry";
import { getCaseStudies, getPosts, hasWorkPicture, siteKeywords } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

export const metadata = pageMeta({
  title: "Home",
  description: profile.description,
  path: "/home",
  keywords: siteKeywords,
});

const TILE_SIZES = "(min-width: 64rem) 25vw, 50vw";

/** The front door of the plain site: who, a few projects, the latest writing and the Lab. The footer holds the contact. */
export default function HomePage() {
  const allStudies = getCaseStudies();
  const studies = allStudies.slice(0, 4);
  const allPosts = getPosts();
  const posts = allPosts.slice(0, 3);
  const tools = labTools.slice(0, 4);
  return (
    <Page>
      <JsonLd data={{ "@type": "WebSite", name: profile.name, url: absoluteUrl("/home"), author: person }} />

      <header className="intro wrap">
        <p className="label">
          {profile.title} <span aria-hidden="true">·</span> {profile.location}
        </p>
        <h1 className="display display-long">{profile.tagline}</h1>
        <p className="lead">
          I work with studios and founders, and I do both halves of the job: the person who draws the layout is the person who ships it.
        </p>
        <p className="home-links">
          <Link className="arrow-link primary" href="/work">
            See the work
          </Link>
          <Link className="arrow-link ghost" href="/about">
            About me
          </Link>
        </p>
      </header>

      <Section title="Selected work" className="home-wide">
        <ul className="tiles" role="list">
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
            All {allStudies.length} projects
          </Link>
        </p>
      </Section>

      {posts.length > 0 && (
        <Section title="Latest writing" className="home-wide">
          <EssayList posts={posts} heading="h3" />
          <p>
            <Link className="arrow-link" href="/writing">
              All {allPosts.length} essays
            </Link>
          </p>
        </Section>
      )}

      <Section title="The Lab" className="home-wide">
        <ul className="tiles" role="list">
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
            All {labTools.length} tools
          </Link>
        </p>
      </Section>
    </Page>
  );
}
