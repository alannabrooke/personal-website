import Link from "next/link";
import type { CSSProperties } from "react";
import { Page } from "@/components/site/Page";
import { JsonLd, pageMeta } from "@/components/site/seo";
import { WorkImage } from "@/components/site/WorkImage";
import { profile } from "@/data/content";
import { labTools } from "@/lab/registry";
import { hasWorkPicture } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

const description = `Small creative tools and demos by ${profile.name}: WebGL portraits, gradients, ASCII art, posters, fluid type, contrast and easing. Free, and they run in the browser.`;

export const metadata = pageMeta({
  title: "Lab",
  description,
  path: "/lab",
  keywords: ["creative tools", "webgl", "generative design", "css tools", "design tools"],
});

/** What each tool's picture shows (public/work/lab-<slug>-cover-*). A tool not listed here still works. */
const PICTURES: Record<string, string> = {
  particles: "Hundreds of tiny beads gathered into a sphere that is drifting apart at one side",
  gradient: "A frosted glass sphere lit from inside by soft lilac, peach and blue",
  ascii: "A block of blank keyboard keys in white, grey and charcoal, one of them sage green",
  poster: "Three blank posters rolled into tubes, one of them mustard yellow",
  "type-scale": "Five plain cubes in a row, each larger than the last",
  contrast: "A charcoal disc and a white disc overlapping, with a small rose disc beside them",
  easing: "A white ramp curving like an S, with a small mint ball resting on it",
};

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
      {/* A lot of white, one small line, then the pictures: the same opening as the work index. */}
      <header className="intro intro-quiet wrap">
        <h1 className="display">The Lab</h1>
        <p className="lead">
          Small tools and demos I built for my own work, then tidied up for yours. Everything runs in the browser and nothing is uploaded.
        </p>
        <p className="intro-count">{labTools.length} tools</p>
      </header>
      <ul className="tiles bleed" role="list">
        {labTools.map((tool, index) => (
          <li key={tool.slug} className="reveal" style={{ "--i": index % 4 } as CSSProperties}>
            <Link className="tile-link" href={`/lab/${tool.slug}`} prefetch data-cursor={tool.title} data-cursor-note={tool.kicker}>
              <span className="tile media">
                <WorkImage
                  id={`lab-${tool.slug}`}
                  kind="cover"
                  // A tool without a picture in public/work gets a pattern drawn from its colour.
                  alt={hasWorkPicture(`lab-${tool.slug}`) ? (PICTURES[tool.slug] ?? "") : undefined}
                  color={tool.accent}
                  sizes="(min-width: 64rem) 25vw, 50vw"
                  eager={index < 4}
                />
              </span>
              <span className="tile-caption">
                <h2>{tool.title}</h2>
                <span className="visually-hidden">{tool.description}</span>
              </span>
            </Link>
          </li>
        ))}
        <li className="reveal" style={{ "--i": labTools.length % 4 } as CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the desktop is a full page load */}
          <a className="tile-link" href="/" data-cursor="The desktop" data-cursor-note="Every tool is also an app there">
            <span className="tile media">
              <WorkImage
                id="desktop"
                kind="cover"
                alt={hasWorkPicture("desktop") ? "A small white model of a desktop computer with a blank screen" : undefined}
                color="#d9d8d5"
                sizes="(min-width: 64rem) 25vw, 50vw"
              />
            </span>
            <span className="tile-caption">
              <h2>The desktop</h2>
              <span className="visually-hidden">Every tool is also an app on the desktop.</span>
            </span>
          </a>
        </li>
      </ul>
    </Page>
  );
}
