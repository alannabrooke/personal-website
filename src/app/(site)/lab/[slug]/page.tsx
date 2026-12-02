import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LabStage } from "@/components/site/LabStage";
import { Page } from "@/components/site/Page";
import { breadcrumbs, JsonLd, pageMeta, person } from "@/components/site/seo";
import { labSlugs, labTools } from "@/lab/registry";
import { absoluteUrl } from "@/lib/site";

export const generateStaticParams = () => labSlugs.map((slug) => ({ slug }));

// Reading the slug at the top keeps a real 404 status for unknown slugs (inside <Suspense> the
// status would already be sent). The page is prerendered, so "blocking" here means waiting for a static file.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/lab/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const tool = labTools.find((item) => item.slug === slug);
  if (!tool) return {};
  return pageMeta({
    title: `${tool.title}: ${tool.kicker}`,
    description: tool.description,
    path: `/lab/${tool.slug}`,
    keywords: [...tool.keywords],
  });
}

export default async function LabToolPage({ params }: PageProps<"/lab/[slug]">) {
  const { slug } = await params;
  const index = labTools.findIndex((item) => item.slug === slug);
  if (index < 0) notFound();
  const tool = labTools[index];
  const path = `/lab/${tool.slug}`;
  const previous = labTools.at(index - 1)!;
  const next = labTools[(index + 1) % labTools.length];

  return (
    <Page className="tool" accent={tool.accent}>
      <JsonLd
        data={{
          "@type": "WebApplication",
          name: tool.title,
          alternateName: tool.kicker,
          description: tool.description,
          url: absoluteUrl(path),
          applicationCategory: "DesignApplication",
          operatingSystem: "Any",
          browserRequirements: "Requires JavaScript and a modern browser",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          keywords: tool.keywords.join(", "),
          author: person,
        }}
      />
      <JsonLd data={breadcrumbs([["Lab", "/lab"], [tool.title, path]])} />

      <header className="intro wrap">
        <p className="label">
          <Link className="wipe" href="/lab">
            Lab
          </Link>{" "}
          / {String(index + 1).padStart(2, "0")}
        </p>
        <h1 className="display">{tool.title}</h1>
        <p className="case-headline">{tool.kicker}</p>
      </header>

      <div className="wrap wrap-wide">
        <LabStage slug={tool.slug} title={tool.title} />
      </div>

      <section className="tool-about wrap" aria-labelledby="tool-about">
        <h2 id="tool-about" className="label">
          About this tool
        </h2>
        <div>
          <p className="lead">{tool.description}</p>
          <ul className="tags" role="list" aria-label="Keywords">
            {tool.keywords.map((keyword) => (
              <li key={keyword}>{keyword}</li>
            ))}
          </ul>
        </div>
      </section>

      <nav className="pager wrap" aria-label="More tools">
        <Link className="pager-link" href={`/lab/${previous.slug}`} rel="prev" prefetch>
          <span className="label">Previous tool</span>
          <span className="pager-name">{previous.title}</span>
        </Link>
        <Link className="pager-link pager-next" href={`/lab/${next.slug}`} rel="next" prefetch>
          <span className="label">Next tool</span>
          <span className="pager-name">{next.title}</span>
        </Link>
      </nav>
    </Page>
  );
}
