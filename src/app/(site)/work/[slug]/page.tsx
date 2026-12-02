import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { Cover } from "@/components/site/Cover";
import { Page } from "@/components/site/Page";
import { breadcrumbs, JsonLd, pageMeta, person } from "@/components/site/seo";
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
  const { project, title, summary, services, timeline, stats, body } = studies[index];
  const next = studies[(index + 1) % studies.length].project;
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
        <header className="intro wrap">
          <p className="label">
            <Link className="wipe" href="/work">
              Work
            </Link>{" "}
            / {String(index + 1).padStart(2, "0")}
          </p>
          <h1 className="display">{project.name}</h1>
          {title !== project.name && <p className="case-headline">{title}</p>}
        </header>

        <div className="wrap">
          <ViewTransition name={`cover-${project.id}`} share="cover" default="none">
            <div className="case-cover">
              <Cover seed={project.id} color={project.color} />
            </div>
          </ViewTransition>
        </div>

        <div className="case-summary wrap">
          <p className="lead">{summary}</p>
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

        {stats.length > 0 && (
          <dl className="stats wrap">
            {stats.map((stat) => (
              <div key={stat.label} className="reveal">
                <dt>{stat.label}</dt>
                <dd>{stat.value}</dd>
              </div>
            ))}
          </dl>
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
        <nav className="next wrap" aria-label="Next project">
          <Link className="next-link" href={`/work/${next.id}`} prefetch>
            <span className="next-text">
              <span className="label">Next project</span>
              <span className="next-name">{next.name}</span>
            </span>
            <ViewTransition name={`cover-${next.id}`} share="cover" default="none">
              <span className="next-cover">
                <Cover seed={next.id} color={next.color} />
              </span>
            </ViewTransition>
          </Link>
        </nav>
      )}
    </Page>
  );
}
