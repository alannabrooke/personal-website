import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition, type CSSProperties } from "react";
import { Page } from "@/components/site/Page";
import { breadcrumbs, JsonLd, pageMeta, person } from "@/components/site/seo";
import { WorkImage } from "@/components/site/WorkImage";
import { projects } from "@/data/content";
import { getCaseStudies, getCaseStudy } from "@/lib/content";
import { Markdown } from "@/lib/content/markdown";
import { absoluteUrl } from "@/lib/site";

// The build needs at least one entry. With no projects the placeholder simply renders the 404.
export const generateStaticParams = () => (projects.length ? projects.map((project) => ({ slug: project.id })) : [{ slug: "none" }]);

// Reading the slug at the top keeps a real 404 status for unknown slugs (inside <Suspense> the
// status would already be sent). The page is prerendered, so "blocking" here means waiting for a static file.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/work/[slug]">): Promise<Metadata> {
  const study = getCaseStudy((await params).slug);
  if (!study) return {};
  const { project, title, summary } = study;
  return pageMeta({
    title: title === project.name ? title : `${project.name}: ${title}`,
    description: summary,
    path: `/work/${project.id}`,
    keywords: project.tags,
  });
}

export default async function CaseStudyPage({ params }: PageProps<"/work/[slug]">) {
  const { slug } = await params;
  const studies = getCaseStudies();
  const index = studies.findIndex((study) => study.project.id === slug);
  if (index < 0) notFound();
  const { project, title, summary, services, timeline, stats, cover, wide, body } = studies[index];
  const { project: next, cover: nextCover } = studies[(index + 1) % studies.length];
  const path = `/work/${project.id}`;
  const facts: [term: string, detail: string][] = [
    ["Client", project.client ?? "Self-initiated"],
    ["Role", project.role],
    ["Year", project.year],
    ["Timeline", timeline],
    ["Services", services.join(", ")],
  ];

  return (
    <Page className="case" accent={project.color}>
      <JsonLd
        data={{
          "@type": "CreativeWork",
          name: project.name,
          headline: title,
          description: summary,
          url: absoluteUrl(path),
          dateCreated: project.year,
          keywords: project.tags.join(", "),
          creator: person,
          ...(project.client && { sourceOrganization: { "@type": "Organization", name: project.client } }),
        }}
      />
      <JsonLd data={breadcrumbs([["Work", "/work"], [project.name, path]])} />

      <article>
        <header className="case-hero">
          <div className="case-hero-text">
            <p className="label">
              <Link className="wipe" href="/work">
                Work
              </Link>{" "}
              / {String(index + 1).padStart(2, "0")}
            </p>
            <h1 className="display">{project.name}</h1>
            {title !== project.name && <p className="case-headline">{title}</p>}
          </div>
          <ViewTransition name={`cover-${project.id}`} share="cover" default="none">
            <div className="case-cover media">
              <WorkImage id={project.id} kind="cover" alt={cover} color={project.color} sizes="(min-width: 64rem) 50vw, 100vw" eager />
            </div>
          </ViewTransition>
        </header>

        <div className="case-summary wrap">
          <p className="lead">{summary}</p>
          <div className="case-facts">
            <dl className="facts">
              {facts.map(([term, detail]) => detail && (
                <div key={term}>
                  <dt className="label">{term}</dt>
                  <dd>{detail}</dd>
                </div>
              ))}
            </dl>
            {project.href && (
              <p className="case-visit">
                <a className="arrow-link arrow-out" href={project.href} target="_blank" rel="noopener noreferrer">
                  Visit {project.name}
                  <span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              </p>
            )}
          </div>
        </div>

        {stats.length > 0 && (
          <dl className="stats">
            {stats.map((stat, at) => (
              <div key={stat.label} className="reveal" style={{ "--i": at } as CSSProperties}>
                <dt>{stat.label}</dt>
                <dd>{stat.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {wide && (
          <figure className="case-wide media reveal">
            <WorkImage id={project.id} kind="wide" alt={wide} color={project.color} sizes="100vw" />
          </figure>
        )}

        {body && (
          <div className="case-body wrap">
            <div className="prose">
              <Markdown source={body} />
            </div>
          </div>
        )}
      </article>

      {next.id !== project.id && (
        <nav className="next" aria-label="Next project">
          <Link className="next-link" href={`/work/${next.id}`} prefetch data-cursor="Next project" data-cursor-note={next.name}>
            <span className="next-text">
              <span className="label">Next project</span>
              <span className="next-name">{next.name}</span>
            </span>
            <ViewTransition name={`cover-${next.id}`} share="cover" default="none">
              <span className="next-cover media">
                <WorkImage id={next.id} kind="cover" alt={nextCover === undefined ? undefined : ""} color={next.color} sizes="(min-width: 64rem) 25vw, 50vw" />
              </span>
            </ViewTransition>
          </Link>
        </nav>
      )}
    </Page>
  );
}
