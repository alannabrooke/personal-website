import Link from "next/link";
import type { CSSProperties } from "react";
import { Page } from "@/components/site/Page";
import { JsonLd, pageMeta, person } from "@/components/site/seo";
import { profile, projects, resume, socials } from "@/data/content";
import { labTools } from "@/lab/registry";
import { getPosts, now, siteKeywords } from "@/lib/content";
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
  const [intro, ...bio] = profile.bio;
  const counts: [count: number, label: string, href: string][] = [
    [projects.length, "projects", "/work"],
    [labTools.length, "Lab tools", "/lab"],
    [getPosts().length, "essays", "/writing"],
  ];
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

      <div className="bento bleed">
        {now.length > 0 && (
          <section className="card card-now reveal" aria-labelledby="about-now">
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

        <section className="card card-count reveal" aria-labelledby="about-count" style={{ "--i": 1 } as CSSProperties}>
          <h2 id="about-count" className="label">
            On this site
          </h2>
          <ul role="list">
            {counts.map(([count, label, href]) => (
              <li key={href}>
                <Link href={href}>
                  <span className="card-number">{count}</span>
                  <span>{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="card card-skills reveal" aria-labelledby="about-skills">
          <h2 id="about-skills" className="label">
            Skills
          </h2>
          <ul className="tags" role="list">
            {resume.skills.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
          <p>
            <Link className="arrow-link" href="/resume">
              Read the full résumé
            </Link>
          </p>
        </section>

        <section className="card card-contact reveal" aria-labelledby="about-contact" style={{ "--i": 1 } as CSSProperties}>
          <h2 id="about-contact" className="label">
            Contact
          </h2>
          <p className="lead">{profile.availability}.</p>
          <ul className="card-links" role="list">
            <li>
              <a className="arrow-link arrow-out primary" href={`mailto:${profile.email}`}>
                {profile.email}
              </a>
            </li>
            {socials.map((social) => (
              <li key={social.id}>
                <a className="arrow-link arrow-out" href={social.href} target="_blank" rel="noopener noreferrer me">
                  {social.label}
                  <span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Page>
  );
}
