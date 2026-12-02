import Link from "next/link";
import { Page, Section } from "@/components/site/Page";
import { JsonLd, pageMeta, person } from "@/components/site/seo";
import { profile, resume, socials } from "@/data/content";
import { now, siteKeywords } from "@/lib/content";
import { absoluteUrl } from "@/lib/site";

export const metadata = pageMeta({
  title: "About",
  description: profile.description,
  path: "/about",
  keywords: siteKeywords,
});

const PORTRAIT = "/portraits/calm";
const sizes = "(min-width: 60rem) 34vw, 92vw";

export default function AboutPage() {
  const [intro, ...bio] = profile.bio;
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

      <header className="about-hero wrap">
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

      <Section title="Bio">
        <p className="lead">{intro}</p>
        {bio.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <p>
          <Link className="arrow-link" href="/work">
            See the work
          </Link>
        </p>
      </Section>

      {now.length > 0 && (
        <Section title="Now">
          <ul className="rows" role="list">
            {now.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Skills">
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
      </Section>

      <Section title="Contact">
        <p className="lead">{profile.availability}.</p>
        <ul className="rows" role="list">
          <li>
            <a className="wipe" href={`mailto:${profile.email}`}>
              {profile.email}
            </a>
          </li>
          {socials.map((social) => (
            <li key={social.id}>
              <a className="wipe" href={social.href} target="_blank" rel="noopener noreferrer me">
                {social.label}
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </Section>
    </Page>
  );
}
