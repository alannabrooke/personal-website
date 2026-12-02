"use client";

import { BatteryFull, Wifi } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { libraryAppIds } from "./appCatalog";
import { prefersReducedMotion } from "./a11y";
import { APPS, preloadApp } from "./apps";
import { useDesktop, useDesktopActions } from "./DesktopContext";
import { formatClockTime, useNowMinutes } from "./hooks";
import { useSwitchOs } from "./os";
import { WindowsFlag } from "./win98/WindowsFlag";
import type { AppId } from "./types";

// The dock: two favourites either side of the Apps button, which opens the full app drawer.
const dockApps: AppId[] = ["safari", "messages", "launchpad", "mail", "photos"];
// The first screen stays sparse, so the wallpaper shows. These sit in the rows just above the dock.
const firstApps: AppId[] = ["about", "finder", "notes", "preview", "calendar", "weather", "linkedin", "settings"];
// Everything else fills the pages to the right.
const moreApps: AppId[] = [
  ...libraryAppIds.filter((id) => !firstApps.includes(id) && !dockApps.includes(id)),
  "terminal", "trash",
];
const labels: Partial<Record<AppId, string>> = { finder: "Files", settings: "Settings", linkedin: "LinkedIn", about: "About", trash: "Trash" };

function StatusTime() {
  const minutes = useNowMinutes();
  return <span className="tabular-nums">{minutes !== null && formatClockTime(minutes * 60_000)}</span>;
}

function PhoneApp({ id, dock = false, style }: { id: AppId; dock?: boolean; style?: React.CSSProperties }) {
  const { openApp } = useDesktopActions();
  const { Icon, name } = APPS[id];
  const label = labels[id] ?? name;
  return (
    <button type="button" aria-label={label} className={dock ? "phone-app phone-dock-app" : "phone-app"} style={style} onPointerDown={() => preloadApp(id)} onClick={() => openApp(id)}>
      <span className="phone-app-art"><Icon /></span>
      {!dock && <span className="phone-app-label">{label}</span>}
    </button>
  );
}

const COLUMNS = 4;
// Keep in step with .phone-home-grid in desktop-apps.css.
const GRID_ROW_GAP = 18;
const GRID_PADDING_Y = 21;

/** The sparse first page, then the other apps split into pages that each fit the space above the dock. */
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
  // On a very short screen the first page may not hold all of its apps: the rest join the later pages.
  const rest = [...firstApps.slice(perPage), ...moreApps];
  const pages: AppId[][] = [firstApps.slice(0, perPage)];
  for (let i = 0; i < rest.length; i += perPage) pages.push(rest.slice(i, i + perPage));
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
    el?.scrollTo({ left: index * el.clientWidth, behavior: prefersReducedMotion() ? "auto" : "smooth" });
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
              {/* The first page starts low, leaving the top of the wallpaper clear. */}
              {ids.map((id, i) => (
                <PhoneApp key={id} id={id} style={index === 0 ? { gridRowStart: Math.max(1, rows - Math.ceil(ids.length / COLUMNS) + 1) + Math.floor(i / COLUMNS) } : undefined} />
              ))}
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
