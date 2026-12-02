import Link from "next/link";
import { ViewTransition, type CSSProperties } from "react";
import { Cover } from "@/components/site/Cover";
import { Page, PageIntro } from "@/components/site/Page";
import { PointerField } from "@/components/site/PointerField";
import { JsonLd, pageMeta } from "@/components/site/seo";
import { profile } from "@/data/content";
import { getCaseStudies } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

const description = `Selected projects by ${profile.name}: websites, brand systems and small tools, each with a short case study.`;

export const metadata = pageMeta({ title: "Work", description, path: "/work" });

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
        label={`Work · ${studies.length} projects · ${years[0]} to ${years.at(-1)}`}
        title="Selected work"
        lead="Websites, brand systems and small tools. Each one designed and built by the same pair of hands."
      />
      <PointerField className="work wrap">
        <ol className="work-list" role="list">
          {studies.map(({ project }, index) => (
            <li key={project.id} className="reveal">
              <Link className="work-row" href={`/work/${project.id}`} prefetch style={{ "--accent": project.color } as CSSProperties}>
                <span className="work-no label">{String(index + 1).padStart(2, "0")}</span>
                <h2 className="work-name">{project.name}</h2>
                <span className="work-role">{project.role}</span>
                <span className="work-year label">{project.year}</span>
                {/* The same name as the hero of the case study, so the cover travels there. */}
                <ViewTransition name={`cover-${project.id}`} share="cover" default="none">
                  <span className="work-cover">
                    <Cover seed={project.id} color={project.color} />
                  </span>
                </ViewTransition>
              </Link>
            </li>
          ))}
        </ol>
      </PointerField>
    </Page>
  );
}
