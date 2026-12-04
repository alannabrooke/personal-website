import { EssayList } from "@/components/site/EssayList";
import { Page } from "@/components/site/Page";
import { ViewSwitch } from "@/components/site/ViewSwitch";
import { JsonLd, pageMeta, person } from "@/components/site/seo";
import { profile } from "@/data/content";
import { getPosts } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

const description = `Notes by ${profile.name} on design, typography, CSS and building small things for the web.`;

export const metadata = pageMeta({ title: "Writing", description, path: "/writing" });

export default function WritingPage() {
  const posts = getPosts();
  const years = posts.map((post) => post.date.slice(0, 4)).sort();
  return (
    <Page>
      <JsonLd
        data={{
          "@type": "Blog",
          name: `Writing by ${profile.name}`,
          description,
          url: absoluteUrl("/writing"),
          author: person,
          blogPost: posts.map((post) => ({
            "@type": "BlogPosting",
            headline: post.title,
            datePublished: post.date,
            url: absoluteUrl(`/writing/${post.slug}`),
          })),
        }}
      />
      {/* The same header as Work and Lab: title, a small lead, and the layout toggle on the right. */}
      <header className="head wrap">
        <h1 className="display">Writing</h1>
        <p className="lead">
          Short essays on design, type and code. Written slowly, published rarely. {posts.length} {posts.length === 1 ? "essay" : "essays"}
          {years.length > 0 && (years[0] === years.at(-1) ? `, ${years[0]}` : `, ${years[0]} to ${years.at(-1)}`)}.
        </p>
        {posts.length > 1 && <ViewSwitch target="essays" className="head-end" />}
      </header>
      <div className="wrap">
        {posts.length === 0 && <p className="lead">Nothing published yet.</p>}
        {/* One list, three layouts: site.css reads data-view, which the toggle above sets. */}
        <EssayList posts={posts} id="essays" />
        <p className="essays-hint label">
          <span className="hint-fine">Drag the pages around. Click one to read it.</span>
          <span className="hint-coarse">Tap a page to read it.</span>
        </p>
      </div>
    </Page>
  );
}
