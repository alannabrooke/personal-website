import Link from "next/link";
import type { CSSProperties } from "react";
import { Cover } from "@/components/site/Cover";
import { Page, PageIntro } from "@/components/site/Page";
import { JsonLd, pageMeta } from "@/components/site/seo";
import { profile } from "@/data/content";
import { labTools } from "@/lab/registry";
import { absoluteUrl } from "@/lib/site";

const description = `Small creative tools and demos by ${profile.name}: WebGL portraits, gradients, ASCII art, posters, fluid type, contrast and easing. Free, and they run in the browser.`;

export const metadata = pageMeta({
  title: "Lab",
  description,
  path: "/lab",
  keywords: ["creative tools", "webgl", "generative design", "css tools", "design tools"],
});

export default function LabPage() {
  return (
    <Page>
      <JsonLd
        data={{
          "@type": "CollectionPage",
          name: `Lab by ${profile.name}`,
          description,
          url: absoluteUrl("/lab"),
          mainEntity: {
            "@type": "ItemList",
            itemListElement: labTools.map((tool, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: tool.title,
              url: absoluteUrl(`/lab/${tool.slug}`),
            })),
          },
        }}
      />
      <PageIntro
        label={`Lab · ${labTools.length} tools`}
        title="The Lab"
        lead="Small tools and demos I built for my own work, then tidied up for yours. Everything runs in the browser and nothing is uploaded."
      />
      <ul className="lab-grid wrap" role="list">
        {labTools.map((tool, index) => (
          <li key={tool.slug} className="reveal">
            <Link className="lab-card" href={`/lab/${tool.slug}`} prefetch style={{ "--accent": tool.accent } as CSSProperties}>
              <span className="lab-card-art">
                <Cover seed={tool.slug} color={tool.accent} />
              </span>
              <span className="label">
                {String(index + 1).padStart(2, "0")} <span aria-hidden="true">·</span> {tool.kicker}
              </span>
              <h2 className="lab-card-title">{tool.title}</h2>
              <p>{tool.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}
