import { profile, socials } from "@/data/content";
import { Field } from "./Field";
import { LocalTime } from "./LocalTime";

// Where Alanna works. Keep it in step with "location" in content/site.json.
const TIME_ZONE = "America/Sao_Paulo";

export function SiteFooter() {
  const city = profile.location.split(",")[0];
  return (
    <footer className="footer">
      <div className="footer-panel">
        {/* Decoration: bars with a glow that follows the pointer, behind the name. */}
        <Field live />
        <div className="footer-inner">
          <p className="label">Contact</p>
          <a className="footer-mail" href={`mailto:${profile.email}`}>
            {profile.email}
          </a>
          <p className="footer-note">{profile.availability}</p>
          <div className="footer-grid">
            <div>
              <p className="label">Elsewhere</p>
              <ul role="list">
                {socials.map((social) => (
                  <li key={social.id}>
                    <a className="wipe" href={social.href} target="_blank" rel="noopener noreferrer me">
                      {social.label}
                      <span className="visually-hidden"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="label">Local time</p>
              <p>
                <LocalTime timeZone={TIME_ZONE} /> in {city}
              </p>
            </div>
            <div>
              <p className="label">Colophon</p>
              <p>Set in Geist. Drawn and coded by hand, with no trackers.</p>
            </div>
            <div>
              <p className="label">The other half</p>
              <p>
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the desktop is a full page load */}
                <a className="wipe" href="/">
                  Back to the desktop
                </a>
              </p>
            </div>
          </div>
        </div>
        {/* Decoration: the name, set huge and cut off by the bottom of the panel. */}
        <p className="footer-name" aria-hidden="true">
          {profile.name}
        </p>
      </div>
    </footer>
  );
}
