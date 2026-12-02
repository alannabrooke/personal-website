import Link from "next/link";
import { profile } from "@/data/content";
import { SiteNav } from "./SiteNav";

export function SiteHeader() {
  return (
    <header className="masthead wrap">
      <Link className="wordmark" href="/about">
        {profile.name}
      </Link>
      <SiteNav />
      {/* A plain link on purpose: the desktop has its own styles, so going there is a full page load. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="pill" href="/">
        <span className="pill-dot" aria-hidden="true" />
        <span>
          <span className="pill-more">Open the </span>desktop
        </span>
      </a>
    </header>
  );
}
