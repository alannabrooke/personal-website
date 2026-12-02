import Link from "next/link";
import { ViewTransition, type CSSProperties } from "react";
import { Field } from "@/components/site/Field";
import { Page, PageIntro } from "@/components/site/Page";
import { JsonLd, pageMeta } from "@/components/site/seo";
import { WorkImage } from "@/components/site/WorkImage";
import { profile } from "@/data/content";
import { labTools } from "@/lab/registry";
import { getCaseStudies } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

const description = `Selected projects by ${profile.name}: websites, brand systems and small tools, each with a short case study.`;

export const metadata = pageMeta({ title: "Work", description, path: "/work" });

/** Four tiles to a row on wide screens, two on narrow ones. */
const TILE_SIZES = "(min-width: 64rem) 25vw, 50vw";
/** Tiles in a row arrive one after another. */
const stagger = (index: number) => ({ "--i": index % 4 }) as CSSProperties;

export default function WorkPage() {
  const studies = getCaseStudies();
  const years = studies.map((study) => study.project.year).sort();
  return (
    <Page>
      <JsonLd
        data={{
          "@type": "CollectionPage",
          name: `Work by ${profile.name}`,
          description,
          url: absoluteUrl("/work"),
          mainEntity: {
            "@type": "ItemList",
            itemListElement: studies.map(({ project }, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: project.name,
              url: absoluteUrl(`/work/${project.id}`),
            })),
          },
        }}
      />
      <PageIntro
        split
        label={`Work · ${studies.length} projects · ${years[0]} to ${years.at(-1)}`}
        title="Selected work"
        lead="Websites, brand systems and small tools. Each one designed and built by the same pair of hands."
      />
      <ul className="tiles work-grid" role="list">
        {studies.map(({ project, cover }, index) => (
          <li key={project.id} className="reveal" style={stagger(index)}>
            <Link
              className="tile"
              href={`/work/${project.id}`}
              prefetch
              data-cursor={project.name}
              data-cursor-note={`${project.role} · ${project.year}`}
            >
              {/* The same name as the hero of the case study, so the tile travels there. */}
              <ViewTransition name={`cover-${project.id}`} share="cover" default="none">
                <span className="media">
                  <WorkImage id={project.id} kind="cover" alt={cover} color={project.color} sizes={TILE_SIZES} eager={index < 4} />
                </span>
              </ViewTransition>
              <span className="tile-caption">
                <h2>{project.name}</h2>
                <span className="tile-meta">
                  <span className="visually-hidden">{project.role}, </span>
                  {project.year}
                </span>
              </span>
            </Link>
          </li>
        ))}
        {/* Two tiles that are not projects close the grid: the Lab, and an invitation. */}
        <li className="reveal" style={stagger(studies.length)}>
          <Link className="tile tile-plain tile-night" href="/lab" data-cursor="Open the Lab" data-cursor-note={`${labTools.length} small tools`}>
            <Field />
            <span className="label">The Lab</span>
            <h2 className="tile-title">{labTools.length} small tools, free to play with</h2>
          </Link>
        </li>
        <li className="reveal" style={stagger(studies.length + 1)}>
          <a className="tile tile-plain" href={`mailto:${profile.email}`}>
            <span className="label">{profile.availability}</span>
            <span>
              <h2 className="tile-title">Yours could be the next tile.</h2>
              <span className="arrow-link arrow-out" style={{ marginTop: "1.25rem" }}>
                Say hello
              </span>
            </span>
          </a>
        </li>
      </ul>
    </Page>
  );
}
