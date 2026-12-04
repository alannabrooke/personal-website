"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

const links = [
  ["Work", "/work"],
  ["Writing", "/writing"],
  ["Lab", "/lab"],
  ["About", "/about"],
  ["Résumé", "/resume"],
] as const;

/**
 * The white marker behind the current page's link. It sits on the link without moving on the
 * first paint, then slides from link to link as the reader moves around (see .nav-thumb in site.css).
 */
function useThumb(pathname: string) {
  const thumb = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = thumb.current;
    if (!el) return;
    const place = () => {
      const link = el.parentElement?.querySelector<HTMLElement>("a[aria-current]");
      if (!link) {
        delete el.dataset.on;
        return;
      }
      const wasOn = "on" in el.dataset;
      el.style.setProperty("--x", `${link.offsetLeft}px`);
      el.style.setProperty("--w", `${link.offsetWidth}px`);
      el.style.setProperty("--h", `${link.offsetHeight}px`);
      el.dataset.on = "";
      // Only slide once it has been placed: the first time it simply appears.
      if (wasOn) el.dataset.moving = "";
      else requestAnimationFrame(() => (el.dataset.moving = ""));
    };
    place();
    addEventListener("resize", place);
    // The links change width when Geist arrives.
    document.fonts?.ready.then(place).catch(() => {});
    return () => removeEventListener("resize", place);
  }, [pathname]);
  return thumb;
}

function NavLinks({ pathname }: { pathname: string }) {
  const thumb = useThumb(pathname);
  return (
    <nav className="bar bar-nav" aria-label="Main">
      <span ref={thumb} className="nav-thumb" aria-hidden="true" />
      <ul role="list">
        {links.map(([label, href]) => (
          <li key={href}>
            <Link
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
