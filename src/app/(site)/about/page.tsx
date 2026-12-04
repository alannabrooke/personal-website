import Link from "next/link";
import type { CSSProperties } from "react";
import { LocalTime } from "@/components/site/LocalTime";
import { Page } from "@/components/site/Page";
import { JsonLd, pageMeta, person } from "@/components/site/seo";
import { StackLogos, stackNames } from "@/components/site/StackLogos";
import { WorkImage } from "@/components/site/WorkImage";
import { profile, projects, resume, socials } from "@/data/content";
import { labTools } from "@/lab/registry";
import { getPosts, hasWorkPicture, now, siteKeywords } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

export const metadata = pageMeta({
  title: "About",
  description: profile.description,
  path: "/about",
  keywords: siteKeywords,
});

const PORTRAIT = "/portraits/calm";
const sizes = "(min-width: 64rem) 25vw, 96vw";

export default function AboutPage() {
  // The second paragraph of the bio ("I do both halves of the job. ...") becomes its own section:
  // its first sentence is the heading, the rest the lead.
  const [intro, halves = "", ...bio] = profile.bio;
  const halvesBreak = halves.indexOf(". ") + 1;
  const halvesTitle = halves.slice(0, halvesBreak);
  const halvesLead = halves.slice(halvesBreak).trim();
  // Years of work: from the earliest start in the résumé to the newest dated thing on the site.
  // Not today's date, because every page here is built ahead of time.
  const posts = getPosts();
  const firstYear = Math.min(...resume.experience.map((job) => Number.parseInt(job.period, 10)));
  const lastYear = Math.max(...projects.map((project) => Number(project.year)), ...posts.map((post) => Number(post.date.slice(0, 4))));
  const years = lastYear - firstYear;
  const essays = posts.length;
  // Skills with a mark of their own sit in the logos; the rest stay as tags.
  const otherSkills = resume.skills.filter((skill) => !stackNames.includes(skill));
  const github = socials.find((social) => social.id === "github");
  return (
    <Page className="about">
      <JsonLd
        data={{
          "@type": "ProfilePage",
          url: absoluteUrl("/about"),
          mainEntity: {
            ...person,
            description: profile.description,
            email: `mailto:${profile.email}`,
            image: absoluteUrl(`${PORTRAIT}-1333.webp`),
            address: { "@type": "PostalAddress", addressLocality: profile.location },
            knowsAbout: resume.skills,
          },
        }}
      />

      <header className="about-hero">
        <div className="about-hero-text">
          <p className="label">
            About <span aria-hidden="true">·</span> {profile.title} <span aria-hidden="true">·</span> {profile.location}
          </p>
          <h1 className="display display-long">{profile.tagline}</h1>
        </div>
        <figure className="portrait">
          <picture>
            <source type="image/avif" srcSet={`${PORTRAIT}-800.avif 800w, ${PORTRAIT}-1333.avif 1333w`} sizes={sizes} />
            <source type="image/webp" srcSet={`${PORTRAIT}-800.webp 800w, ${PORTRAIT}-1333.webp 1333w`} sizes={sizes} />
            {/* Pre-sized AVIF and WebP files from public/, so no image optimizer is involved. */}
            <img
              src={`${PORTRAIT}-800.webp`}
              alt={`${profile.name}, with long dark hair and a black jacket, in front of a pale grey studio backdrop`}
              width={800}
              height={1200}
              fetchPriority="high"
              decoding="async"
            />
          </picture>
          <figcaption className="label">Fig. 1: the designer, at rest</figcaption>
        </figure>
      </header>

      <section className="about-bio wrap" aria-label="Bio">
        <p className="lead">{intro}</p>
        <div className="about-bio-more">
          {bio.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <p>
            <Link className="arrow-link" href="/work">
              See the work
            </Link>
          </p>
        </div>
      </section>

      {halvesTitle && (
        <section className="halves-sec wrap" aria-labelledby="halves-title">
          <div className="halves-say">
            <p className="label">How I work</p>
            <h2 id="halves-title" className="display">
              {halvesTitle}
            </h2>
            {halvesLead && <p className="lead">{halvesLead}</p>}
          </div>
          <div className="halves">
            <section className="half" aria-labelledby="half-draw">
              <h3 id="half-draw" className="label">
                What I draw
              </h3>
              <div className="half-stage">
                <Link className="arrow-link primary lg" href="/work">
                  See the work
                </Link>
              </div>
            </section>
            <section className="half" aria-labelledby="half-ship">
              <h3 id="half-ship" className="label">
                What I ship
              </h3>
              <pre className="half-code">
                <i>.button</i>
                {` {
  min-height: 3rem;
  padding: 0 1.5rem;
  border-radius: 99rem;
  background: var(--sheet);
  box-shadow: 0 1px 2px
    var(--shadow);
}`}
              </pre>
            </section>
          </div>
        </section>
      )}

      {/* Seven cards of mixed size, drawn for a developer portfolio. */}
      <div className="bento-dev bleed">
        {now.length > 0 && (
          <section className="card card-tall reveal" aria-labelledby="about-now">
            <h2 id="about-now" className="label">
              Now
            </h2>
            <ul className="rows" role="list">
              {now.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="card card-s reveal" aria-labelledby="about-time" style={{ "--i": 1 } as CSSProperties}>
          <h2 id="about-time" className="label">
            {profile.location.split(",")[0]}
          </h2>
          <p className="card-big">
            <LocalTime timeZone="America/Sao_Paulo" />
          </p>
          <p className="card-status">{profile.availability}</p>
        </section>

        <section className="card card-s reveal" aria-labelledby="about-years" style={{ "--i": 2 } as CSSProperties}>
          <h2 id="about-years" className="label">
            Experience
          </h2>
          <p className="card-big">{years}</p>
          <p className="card-small">years across brand, web and product</p>
        </section>

        <section className="card reveal" aria-labelledby="about-stack">
          <h2 id="about-stack" className="label">
            Stack
          </h2>
          <StackLogos />
          {otherSkills.length > 0 && (
            <ul className="tags" role="list">
              {otherSkills.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          )}
          <p>
            <Link className="arrow-link" href="/resume">
              Read the full résumé
            </Link>
          </p>
        </section>

        <Link className="card card-s card-pic reveal" href="/lab" style={{ "--i": 1 } as CSSProperties}>
          <WorkImage
            id="lab"
            kind="cover"
            alt={hasWorkPicture("lab") ? "A small white instrument with three black sliders and a round dial" : undefined}
            color="#d9d8d5"
            sizes="(min-width: 64rem) 25vw, 50vw"
          />
          <span className="card-pill">{labTools.length} Lab tools</span>
        </Link>

        <section className="card card-s reveal" aria-labelledby="about-shipped" style={{ "--i": 2 } as CSSProperties}>
          <h2 id="about-shipped" className="label">
            Shipped
          </h2>
          <p className="card-big">20+</p>
          <p className="card-small">projects designed and built solo</p>
        </section>

        <section className="card reveal" aria-labelledby="about-site">
          <h2 id="about-site" className="label">
            This site
          </h2>
          <dl className="card-code">
            <dt>framework</dt>
            <dd>Next.js</dd>
            <dt>hosting</dt>
            <dd>Cloudflare Workers</dd>
            <dt>type</dt>
            <dd>Geist, Geist Mono</dd>
            <dt>pages</dt>
            <dd>
              {projects.length} projects, {labTools.length} tools, {essays} essays
            </dd>
          </dl>
          {github && (
            <p>
              <a className="arrow-link arrow-out" href={github.href} target="_blank" rel="noopener noreferrer me">
                {github.label}
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </p>
          )}
        </section>
      </div>
    </Page>
  );
}
