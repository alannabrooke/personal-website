import { Page } from "@/components/site/Page";
import { PrintButton } from "@/components/site/PrintButton";
import { pageMeta } from "@/components/site/seo";
import { profile, resume } from "@/data/content";
import { siteUrl } from "@/lib/site";

export const metadata = pageMeta({
  title: "Résumé",
  description: `The résumé of ${profile.name}, ${profile.title.toLowerCase()} in ${profile.location}: experience, education and skills.`,
  path: "/resume",
});

export default function ResumePage() {
  return (
    <Page className="resume">
      <header className="intro wrap">
        <p className="label">Résumé</p>
        <h1 className="display">
          {profile.name}
          <span className="visually-hidden">, résumé</span>
        </h1>
        <p className="lead">{resume.summary}</p>
        <ul className="resume-contact" role="list">
          <li>{profile.title}</li>
          <li>{profile.location}</li>
          <li>
            <a className="wipe" href={`mailto:${profile.email}`}>
              {profile.email}
            </a>
          </li>
          <li>{siteUrl.replace(/^https?:\/\//, "")}</li>
        </ul>
        <PrintButton />
      </header>

      {/* Each part: its name in the margin, then dates beside the job, so the left half of the page is used. */}
      <section className="cv wrap" aria-labelledby="cv-experience">
        <h2 id="cv-experience" className="section-title">
          Experience
        </h2>
        <div className="cv-body">
          {resume.experience.map((job) => (
            <article key={job.company + job.period} className="cv-job">
              <p className="label">{job.period}</p>
              <div>
                <h3>{job.role}</h3>
                <p>{job.company}</p>
                <ul>
                  {job.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="cv wrap" aria-labelledby="cv-education">
        <h2 id="cv-education" className="section-title">
          Education
        </h2>
        <div className="cv-body">
          {resume.education.map((entry) => (
            <article key={entry.school + entry.period} className="cv-job">
              <p className="label">{entry.period}</p>
              <div>
                <h3>{entry.degree}</h3>
                <p>{entry.school}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="cv wrap" aria-labelledby="cv-skills">
        <h2 id="cv-skills" className="section-title">
          Skills
        </h2>
        <div className="cv-body">
          <ul className="tags" role="list">
            {resume.skills.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
        </div>
      </section>
    </Page>
  );
}
