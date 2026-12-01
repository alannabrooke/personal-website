"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { appCatalog, libraryAppIds } from "@/components/desktop/appCatalog";
import { APPS } from "@/components/desktop/apps";
import { useDesktop } from "@/components/desktop/DesktopContext";
import { useViewport } from "@/components/desktop/hooks";
import { useOs } from "@/components/desktop/os";
import { WIN98_NAMES } from "@/components/desktop/win98/names";
import { MENU_BAR_H, type AppId } from "@/components/desktop/types";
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
function useGridSize(isMobile: boolean, win98: boolean) {
  const { w, h } = useViewport();
  if (isMobile) return { cols: 4, rows: Infinity };
  // The Windows 98 folder window is one scrolling list.
  if (win98) return { cols: w >= 700 ? 6 : 4, rows: Infinity };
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
  const win98 = useOs() === "win98";
  /** One scrolling page (phones and the Windows 98 folder) instead of swipeable pages. */
  const single = isMobile || win98;
  const { cols, rows } = useGridSize(isMobile, win98);
  const label = (id: AppId) => (win98 && WIN98_NAMES[id]) || appName(id);

  const search = query.trim().toLowerCase();
  const apps = search
    ? allApps.filter((id) => `${label(id)} ${appName(id)} ${id in appCatalog ? appCatalog[id as keyof typeof appCatalog].keywords : ""}`.toLowerCase().includes(search))
    : allApps;
  const perPage = cols * rows;
  const pages: AppId[][] = [];
  for (let i = 0; i < apps.length; i += perPage) pages.push(apps.slice(i, i + perPage));
  const pageCount = Math.max(1, pages.length);
  const current = Math.min(page, pageCount - 1);

  // The Windows 98 folder window can be dragged by its title bar, like the other windows.
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const startDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const frame = e.currentTarget.closest<HTMLElement>(".launchpad");
    if (e.button !== 0 || !frame || (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    const rect = frame.getBoundingClientRect();
    const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
    const move = (ev: PointerEvent) => {
      // Keep part of the title bar on screen, as Window.tsx does.
      const dx = clamp(ev.clientX - e.clientX, 80 - rect.right, window.innerWidth - 80 - rect.left);
      const dy = clamp(ev.clientY - e.clientY, MENU_BAR_H - rect.top, window.innerHeight - 40 - rect.top);
      setOffset({ x: offset.x + dx, y: offset.y + dy });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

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
    if (!start || single) return;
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
      className={cx("launchpad", win98 && "win-programs")}
      style={win98 ? { translate: `calc(-50% + ${offset.x}px) calc(-50% + ${offset.y}px)` } : undefined}
      onPointerDown={(e) => { swipe.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={onPointerUp}
      onClick={isMobile ? (e) => { if (e.target === e.currentTarget) leave(); } : undefined}
      onWheel={(e) => {
        if (single || Math.abs(e.deltaX) < 14 && Math.abs(e.deltaY) < 14) return;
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
      {win98 && (
        <div className="w98">
          <div className="title-bar" onPointerDown={startDrag}>
            <div className="title-bar-text">Programs</div>
            <div className="title-bar-controls">
              <button type="button" aria-label="Close" onClick={() => leave()} />
            </div>
          </div>
        </div>
      )}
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

      <div className={cx("launchpad-viewport", win98 && "w98-app")} data-launchpad-empty>
        {!apps.length && <p role="status" className="launchpad-empty">No results</p>}
        <div className="launchpad-track" style={{ transform: single ? undefined : `translateX(${-current * 100}%)` }} data-launchpad-empty>
          {pages.map((ids, index) => (
            <ul
              key={index}
              aria-label={pageCount > 1 ? `Apps, page ${index + 1} of ${pageCount}` : "Apps"}
              aria-hidden={index !== current && !single ? true : undefined}
              inert={index !== current && !single}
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
                      <span className="launchpad-name">{label(id)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      </div>

      {win98 && (
        <div className="w98">
          <div className="status-bar">
            <p className="status-bar-field">{apps.length} object(s)</p>
          </div>
        </div>
      )}
      {!single && (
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
