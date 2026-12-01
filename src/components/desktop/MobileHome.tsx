"use client";

import { BatteryFull, Wifi } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { libraryAppIds } from "./appCatalog";
import { APPS } from "./apps";
import { useDesktop } from "./DesktopContext";
import { formatClockTime, useNowSeconds } from "./hooks";
import { useSwitchOs } from "./os";
import { WindowsFlag } from "./win98/WindowsFlag";
import type { AppId } from "./types";

const dockApps: AppId[] = ["safari", "messages", "mail", "photos"];
const firstApps: AppId[] = [
  "calendar", "preview", "finder", "notes", "weather", "maps", "clock", "reminders",
  "contacts", "facetime", "music", "podcasts", "tv", "books", "settings", "launchpad",
];
const homeApps: AppId[] = [
  ...firstApps,
  ...libraryAppIds.filter((id) => !firstApps.includes(id) && !dockApps.includes(id)),
  "terminal", "linkedin", "trash", "about",
];
const labels: Partial<Record<AppId, string>> = { finder: "Files", settings: "Settings", linkedin: "LinkedIn", about: "About", trash: "Trash" };

function StatusTime() {
  const seconds = useNowSeconds();
  return <span className="tabular-nums">{seconds !== null && formatClockTime(seconds * 1000)}</span>;
}

function PhoneApp({ id, dock = false }: { id: AppId; dock?: boolean }) {
  const { openApp } = useDesktop();
  const { Icon, name } = APPS[id];
  const label = labels[id] ?? name;
  return (
    <button type="button" aria-label={label} className={dock ? "phone-app phone-dock-app" : "phone-app"} onClick={() => openApp(id)}>
      <span className="phone-app-art"><Icon /></span>
      {!dock && <span className="phone-app-label">{label}</span>}
    </button>
  );
}

const COLUMNS = 4;
// Keep in step with .phone-home-grid in desktop-apps.css.
const GRID_ROW_GAP = 18;
const GRID_PADDING_Y = 21;

/** Splits the home apps into pages that each fit the space above the dock. */
function useHomePages() {
  const pagesRef = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState(6);

  useEffect(() => {
    const el = pagesRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const cell = el.querySelector<HTMLElement>(".phone-app");
      if (!cell || !cell.offsetHeight) return;
      const fit = Math.floor((el.clientHeight - GRID_PADDING_Y + GRID_ROW_GAP) / (cell.offsetHeight + GRID_ROW_GAP));
      setRows(Math.max(1, fit));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const perPage = rows * COLUMNS;
  const pages: AppId[][] = [];
  for (let i = 0; i < homeApps.length; i += perPage) pages.push(homeApps.slice(i, i + perPage));
  return { pagesRef, pages, rows };
}

export function MobileHome() {
  const { state, dispatch } = useDesktop();
  const { pagesRef, pages, rows } = useHomePages();
  const switchOs = useSwitchOs();
  const [page, setPage] = useState(0);
  const currentPage = Math.min(page, pages.length - 1);
  const goToPage = (index: number) => {
    const el = pagesRef.current;
    el?.scrollTo({ left: index * el.clientWidth, behavior: "smooth" });
  };
  const hasApp = state.focused !== null && state.wins[state.focused].open && !state.wins[state.focused].minimized;
  return (
    <>
      <div className="phone-status" data-in-app={hasApp}>
        <StatusTime />
        <div className="flex items-center gap-1.5">
          <button type="button" data-os-toggle aria-label="Switch to Windows 98" className="-my-2 grid size-8 place-items-center" onClick={(e) => switchOs(e.currentTarget)}>
            <WindowsFlag className="size-[15px]" />
          </button>
          <Wifi aria-hidden="true" className="size-4" strokeWidth={2.2} />
          <BatteryFull aria-hidden="true" className="size-5" strokeWidth={1.8} />
        </div>
      </div>

      <div className="phone-home" inert={hasApp} aria-hidden={hasApp || undefined}>
        <div
          ref={pagesRef}
          role="group"
          aria-label="Home apps"
          className="phone-home-pages"
          style={{ "--phone-rows": rows } as React.CSSProperties}
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.clientWidth) setPage(Math.round(el.scrollLeft / el.clientWidth));
          }}
        >
          {pages.map((ids, index) => (
            <div key={ids[0]} role="group" aria-label={`Page ${index + 1} of ${pages.length}`} className="phone-home-grid">
              {ids.map((id) => <PhoneApp key={id} id={id} />)}
            </div>
          ))}
        </div>
        {pages.length > 1 && (
          <div className="phone-page-dots">
            {pages.map((ids, index) => (
              <button
                key={ids[0]}
                type="button"
                aria-label={`Go to page ${index + 1}`}
                aria-current={index === currentPage || undefined}
                onClick={() => goToPage(index)}
              />
            ))}
          </div>
        )}
        <nav className="phone-dock dock-glass" aria-label="Phone Dock">
          {dockApps.map((id) => <PhoneApp key={id} id={id} dock />)}
        </nav>
      </div>

      <div className="phone-home-bottom" data-in-app={hasApp}>
        {hasApp ? (
          <button type="button" aria-label="Go to Home Screen" className="phone-home-control" onClick={() => dispatch({ type: "showDesktop" })}>
            <span />
          </button>
        ) : <span aria-hidden="true" className="phone-home-control"><span /></span>}
      </div>
    </>
  );
}
