import { profile, socials } from "@/data/content";
import { LocalTime } from "./LocalTime";

// Where Alanna works. Keep it in step with "location" in content/site.json.
const TIME_ZONE = "America/Sao_Paulo";

/** The foot of every page: the contact first, large, then a few small lines. */
export function SiteFooter() {
  const city = profile.location.split(",")[0];
  return (
    <footer className="footer">
      <div className="close-top">
        <p className="label">Contact</p>
        <div>
          <p className="close-mail">
            <a className="wipe" href={`mailto:${profile.email}`}>
              {profile.email}
            </a>
          </p>
          <p className="footer-note">{profile.availability}</p>
        </div>
      </div>
      <div className="footer-grid">
        <div>
          <p className="label">Local time</p>
          <p>
            <LocalTime timeZone={TIME_ZONE} /> in {city}
          </p>
        </div>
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
          <p className="label">The other half</p>
          <ul role="list">
            <li>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the desktop is a full page load */}
              <a className="wipe" href="/">
                Back to the desktop
              </a>
            </li>
            <li>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a className="wipe" href="/?os=win98">
                Boot Windows 98
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
