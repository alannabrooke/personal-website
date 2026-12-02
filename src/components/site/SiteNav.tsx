"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const links = [
  ["Work", "/work"],
  ["Writing", "/writing"],
  ["Lab", "/lab"],
  ["About", "/about"],
  ["Résumé", "/resume"],
] as const;

function NavLinks({ pathname }: { pathname: string }) {
  return (
    <nav className="nav" aria-label="Main">
      <ul role="list">
        {links.map(([label, href]) => (
          <li key={href}>
            <Link
              className="wipe"
              href={href}
              // "page" on the page itself, "true" on a page inside the section (a case study, a post, a tool).
              aria-current={pathname === href ? "page" : pathname.startsWith(`${href}/`) ? "true" : undefined}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function CurrentNav() {
  return <NavLinks pathname={usePathname()} />;
}

/** The main navigation. Only the current-page marker needs the browser, so the fallback is the same list unmarked. */
export function SiteNav() {
  return (
    <Suspense fallback={<NavLinks pathname="" />}>
      <CurrentNav />
    </Suspense>
  );
}
