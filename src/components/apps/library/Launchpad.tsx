"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { appCatalog, libraryAppIds } from "@/components/desktop/appCatalog";
import { APPS } from "@/components/desktop/apps";
import { useDesktop } from "@/components/desktop/DesktopContext";
import { useViewport } from "@/components/desktop/hooks";
import type { AppId } from "@/components/desktop/types";
import { cx } from "@/lib/cx";

const portfolioApps: AppId[] = ["finder", "notes", "mail", "preview", "photos", "terminal", "about", "linkedin", "trash"];
const groupOrder = ["Explore", "Connect", "Create", "Media", "Utilities"];
const allApps: AppId[] = [
  ...portfolioApps,
  ...[...libraryAppIds].sort((a, b) => groupOrder.indexOf(appCatalog[a].group) - groupOrder.indexOf(appCatalog[b].group)),
];

const LEAVE_MS = 180;

function appName(id: AppId) {
  return id === "trash" || id === "about" ? APPS[id].title : id === "linkedin" ? "LinkedIn" : APPS[id].name;
}

/** Columns and rows that fit the screen, like the real grid at each size. */
function useGridSize(isMobile: boolean) {
  const { w, h } = useViewport();
  if (isMobile) return { cols: 4, rows: Infinity };
  const cols = w >= 1180 ? 7 : w >= 900 ? 6 : 5;
  const icon = Math.min(80, Math.max(56, h * 0.076));
  // Search bar above, page dots and the dock below.
  const rows = Math.floor((h - 128 - 150) / (icon + 52));
  return { cols, rows: Math.max(2, Math.min(5, rows)) };
}

export function Launchpad() {
  const { openApp, closeApp, isMobile, state } = useDesktop();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const wheelLock = useRef(0);
  const { cols, rows } = useGridSize(isMobile);

  const search = query.trim().toLowerCase();
  const apps = search
    ? allApps.filter((id) => `${appName(id)} ${id in appCatalog ? appCatalog[id as keyof typeof appCatalog].keywords : ""}`.toLowerCase().includes(search))
    : allApps;
  const perPage = cols * rows;
  const pages: AppId[][] = [];
  for (let i = 0; i < apps.length; i += perPage) pages.push(apps.slice(i, i + perPage));
  const pageCount = Math.max(1, pages.length);
  const current = Math.min(page, pageCount - 1);

  const leave = (then?: () => void) => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(() => (then ? then() : closeApp("launchpad")), LEAVE_MS);
  };
  const launch = (id: AppId) => leave(() => openApp(id));
  const turn = (by: number) => setPage(Math.max(0, Math.min(pageCount - 1, current + by)));

  useEffect(() => {
    // Focus search so typing filters straight away, as on a Mac.
    const t = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 60);
    return () => window.clearTimeout(t);
  }, []);

  const onPointerUp = (e: ReactPointerEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start || isMobile) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - start.y)) turn(dx < 0 ? 1 : -1);
    else if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.launchpadEmpty !== undefined) leave();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Apps"
      data-leaving={leaving}
      className="launchpad"
      onPointerDown={(e) => { swipe.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={onPointerUp}
      onClick={isMobile ? (e) => { if (e.target === e.currentTarget) leave(); } : undefined}
      onWheel={(e) => {
        if (isMobile || Math.abs(e.deltaX) < 14 && Math.abs(e.deltaY) < 14) return;
        const now = Date.now();
        if (now - wheelLock.current < 450) return;
        wheelLock.current = now;
        turn((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) > 0 ? 1 : -1);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          if (query) setQuery("");
          else leave();
        } else if (!query && (e.key === "ArrowRight" || e.key === "ArrowLeft") && e.target === inputRef.current) {
          e.preventDefault();
          turn(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <form
        role="search"
        className="launchpad-search"
        onSubmit={(e) => {
          e.preventDefault();
          if (search && apps.length) launch(apps[0]);
        }}
      >
        <Search aria-hidden="true" className="size-3.5 shrink-0 opacity-75" />
        <input
          ref={inputRef}
          aria-label="Search apps"
          placeholder="Search"
          spellCheck={false}
          autoComplete="off"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(0); }}
        />
      </form>

      <div className="launchpad-viewport" data-launchpad-empty>
        {!apps.length && <p role="status" className="launchpad-empty">No results</p>}
        <div className="launchpad-track" style={{ transform: isMobile ? undefined : `translateX(${-current * 100}%)` }} data-launchpad-empty>
          {pages.map((ids, index) => (
            <ul
              key={index}
              aria-label={pageCount > 1 ? `Apps, page ${index + 1} of ${pageCount}` : "Apps"}
              aria-hidden={index !== current && !isMobile ? true : undefined}
              inert={index !== current && !isMobile}
              className="launchpad-page"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
              data-launchpad-empty
            >
              {ids.map((id) => {
                const { Icon } = APPS[id];
                return (
                  <li key={id}>
                    <button type="button" className="launchpad-app" onClick={() => launch(id)}>
                      <span className="launchpad-art">
                        <Icon />
                        {state.wins[id].open && <span aria-hidden="true" className="launchpad-running" />}
                      </span>
                      <span className="launchpad-name">{appName(id)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      </div>

      {!isMobile && (
        <div className="launchpad-dots">
          {pageCount > 1 && pages.map((ids, index) => (
            <button
              key={ids[0]}
              type="button"
              aria-label={`Go to page ${index + 1}`}
              aria-current={index === current || undefined}
              className={cx(index === current && "on")}
              onClick={() => setPage(index)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
