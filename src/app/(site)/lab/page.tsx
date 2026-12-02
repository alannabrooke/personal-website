import Link from "next/link";
import type { CSSProperties } from "react";
import { Cover } from "@/components/site/Cover";
import { Page, PageIntro } from "@/components/site/Page";
import { JsonLd, pageMeta } from "@/components/site/seo";
import { profile } from "@/data/content";
import { labTools } from "@/lab/registry";
import { absoluteUrl } from "@/lib/site";

const description = `Small creative tools and demos by ${profile.name}: WebGL portraits, gradients, ASCII art, posters, fluid type, contrast, easing and patterns. Free, and they run in the browser.`;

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
        split
        label={`Lab · ${labTools.length} tools`}
        title="The Lab"
        lead="Small tools and demos I built for my own work, then tidied up for yours. Everything runs in the browser and nothing is uploaded."
      />
      <ul className="tiles bleed" role="list">
        {labTools.map((tool, index) => (
          <li key={tool.slug} className="reveal" style={{ "--i": index % 4 } as CSSProperties}>
            <Link
              className="tile tile-plain tile-tool"
              href={`/lab/${tool.slug}`}
              prefetch
              style={{ "--accent": tool.accent } as CSSProperties}
              data-cursor={`Open ${tool.title}`}
              data-cursor-note={tool.kicker}
            >
              <span className="label">
                {String(index + 1).padStart(2, "0")} <span aria-hidden="true">·</span> {tool.kicker}
              </span>
              {/* A small picture of the tool: a white card with a pattern drawn from its colour. */}
              <span className="tile-art">
                <Cover seed={tool.slug} color={tool.accent} />
              </span>
              <span>
                <h2 className="tile-title">{tool.title}</h2>
                <span className="tile-text">{tool.description}</span>
              </span>
            </Link>
          </li>
        ))}
        {/* The tools fill whole rows (eight of them, two or four to a row), so this one closes the grid as a band. */}
        <li className="reveal tile-row" style={{ "--i": 0 } as CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the desktop is a full page load */}
          <a className="tile tile-plain" href="/">
            <span className="label">The other half</span>
            <span>
              <h2 className="tile-title">Every tool is also an app on the desktop.</h2>
              <span className="arrow-link" style={{ marginTop: "1.25rem" }}>
                Open the desktop
              </span>
            </span>
          </a>
        </li>
      </ul>
    </Page>
  );
}
