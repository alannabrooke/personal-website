import Link from "next/link";
import { ViewTransition, type CSSProperties } from "react";
import { Page } from "@/components/site/Page";
import { JsonLd, pageMeta } from "@/components/site/seo";
import { WorkImage } from "@/components/site/WorkImage";
import { profile } from "@/data/content";
import { labTools } from "@/lab/registry";
import { getCaseStudies, hasWorkPicture } from "@/lib/content";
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
      {/* The index header shared with Lab and Writing: a band of air, the title, a small lead, the count. */}
      <header className="head wrap">
        <h1 className="display">Selected work</h1>
        <p className="lead">Websites, brand systems and small tools. Each one designed and built by the same pair of hands.</p>
        <p className="head-end">
          {studies.length} projects, {years[0]} to {years.at(-1)}
        </p>
      </header>
      <ul className="tiles work-grid" role="list">
        {studies.map(({ project, cover }, index) => (
          <li key={project.id} className="reveal" style={stagger(index)}>
            <Link
              className="tile-link"
              href={`/work/${project.id}`}
              prefetch
              data-cursor={project.name}
              data-cursor-note={`${project.role}, ${project.year}`}
            >
              {/* The same name as the hero of the case study, so the tile travels there. */}
              <ViewTransition name={`cover-${project.id}`} share="cover" default="none">
                <span className="tile media">
                  <WorkImage id={project.id} kind="cover" alt={cover} color={project.color} sizes={TILE_SIZES} eager={index < 4} />
                </span>
              </ViewTransition>
              <span className="tile-caption">
                <h2>{project.name}</h2>
                <span>
                  <span className="visually-hidden">{project.role}, </span>
                  {project.year}
                </span>
              </span>
            </Link>
          </li>
        ))}
        {/* Two more pictures close the grid: the way to the Lab, and to the person. */}
        <li className="reveal" style={stagger(studies.length)}>
          <Link className="tile-link" href="/lab" data-cursor="The Lab" data-cursor-note={`${labTools.length} small tools`}>
            <span className="tile media">
              <WorkImage
                id="lab"
                kind="cover"
                alt={hasWorkPicture("lab") ? "A small white instrument with three black sliders and a round dial" : undefined}
                color="#d9d8d5"
                sizes={TILE_SIZES}
              />
            </span>
            <span className="tile-caption">
              <h2>The Lab</h2>
              <span>{labTools.length} small tools</span>
            </span>
          </Link>
        </li>
        <li className="reveal" style={stagger(studies.length + 1)}>
          <Link className="tile-link" href="/about" data-cursor="About" data-cursor-note={profile.name}>
            <span className="tile media tile-portrait">
              <picture>
                <source type="image/avif" srcSet="/portraits/calm-800.avif 800w, /portraits/calm-1333.avif 1333w" sizes={TILE_SIZES} />
                <source type="image/webp" srcSet="/portraits/calm-800.webp 800w, /portraits/calm-1333.webp 1333w" sizes={TILE_SIZES} />
                <img
                  src="/portraits/calm-800.webp"
                  alt={`${profile.name}, with long dark hair and a black jacket, in front of a pale grey studio backdrop`}
                  width={800}
                  height={1200}
                  loading="lazy"
                  decoding="async"
                />
              </picture>
            </span>
            <span className="tile-caption">
              <h2>About</h2>
              <span>{profile.name}</span>
            </span>
          </Link>
        </li>
      </ul>
    </Page>
  );
}
