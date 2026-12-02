import type { Metadata } from "next";
import { Desktop } from "@/components/desktop/Desktop";
import { JsonLd, pageMeta, person } from "@/components/site/seo";
import { SiteIndex } from "@/components/site/SiteIndex";
import { profile } from "@/data/content";
import { siteKeywords } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

const title = `${profile.name} · ${profile.title}`;

export const metadata: Metadata = {
  ...pageMeta({ title, description: profile.description, path: "/", keywords: siteKeywords }),
  // Already the full title: the template of the root layout would add the name a second time.
  title: { absolute: title },
};

export default function Home() {
  return (
    <>
      <JsonLd
        data={{
          "@graph": [
            {
              "@type": "WebSite",
              "@id": absoluteUrl("/#website"),
              url: absoluteUrl("/"),
              name: profile.name,
              description: profile.description,
              inLanguage: "en",
              publisher: { "@id": person["@id"] },
            },
            { ...person, description: profile.description },
          ],
        }}
      />
      <SiteIndex />
      <Desktop />
    </>
  );
}
