import Link from "next/link";
import { profile } from "@/data/content";
import { SiteNav } from "./SiteNav";

/** A thin bar of pill-shaped segments that stays at the top: the name, the navigation and the way to the desktop. */
export function SiteHeader() {
  return (
    <header className="masthead">
      <div className="bar bar-brand">
        <Link className="wordmark" href="/about">
          {profile.name}
        </Link>
        <span className="bar-note">{profile.title}</span>
      </div>
      <SiteNav />
      {/* A plain link on purpose: the desktop has its own styles, so going there is a full page load. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="bar bar-desktop" href="/">
        <span className="bar-dot" aria-hidden="true" />
        <span>
          <span className="bar-more">Open the </span>desktop
        </span>
      </a>
    </header>
  );
}
