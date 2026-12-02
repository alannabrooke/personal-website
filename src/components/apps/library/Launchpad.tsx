"use client";

import { Search } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { trapTab } from "@/components/desktop/a11y";
import { appCatalog, libraryAppIds, type LibraryAppId } from "@/components/desktop/appCatalog";
import { APPS, preloadApp } from "@/components/desktop/apps";
import { useDesktop } from "@/components/desktop/DesktopContext";
import { useDragRect } from "@/components/desktop/drag";
import { useViewport } from "@/components/desktop/hooks";
import { TASKBAR_H, osInsets, useOs } from "@/components/desktop/os";
import { WIN98_NAMES } from "@/components/desktop/win98/names";
import { fitRect, RESIZE_CURSOR, RESIZE_HANDLES, resizeRect, type Rect, type ResizeDir, type Screen } from "@/components/desktop/resize";
import type { AppId } from "@/components/desktop/types";
import { useLibraryStorage, type Reader } from "./storage";
import { cx } from "@/lib/cx";

const portfolioApps: AppId[] = ["finder", "notes", "mail", "preview", "photos", "terminal", "about", "linkedin", "trash"];
// The Lab comes first: it is the owner's own work, the rest are stand-ins for familiar apps.
const groupOrder = ["Lab", "Explore", "Connect", "Create", "Media", "Utilities"];
const allApps: AppId[] = [
  ...portfolioApps,
  ...[...libraryAppIds].sort((a, b) => groupOrder.indexOf(appCatalog[a].group) - groupOrder.indexOf(appCatalog[b].group)),
];

const LEAVE_MS = 180;
/** A saved window frame is used only if all four numbers are there. */
const readFrame: Reader<Rect | null> = (value) => {
  const frame = value as Partial<Rect>;
  return [frame.x, frame.y, frame.w, frame.h].every(Number.isFinite) ? (frame as Rect) : undefined;
};
const PROGRAMS_MIN = { w: 300, h: 220 };

function appName(id: AppId) {
  return id === "trash" || id === "about" ? APPS[id].title : id === "linkedin" ? "LinkedIn" : APPS[id].name;
}

/** Columns and rows that fit the screen, like the real grid at each size. */
function useGridSize(isMobile: boolean, win98: boolean) {
  const { w, h } = useViewport();
  // Phones turn pages sideways: as many rows as fit between the search box and the page dots.
  // Keep in step with the phone rules in desktop-apps.css. The Windows taskbar is taller than the Mac home bar.
  if (isMobile) return { cols: 4, rows: Math.max(1, Math.floor((h - (win98 ? 190 : 160)) / 115)) };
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
  const rootRef = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const wheelLock = useRef(0);
  const win98 = useOs() === "win98";
  /** The folder window frame, on the Windows desktop only. */
  const windowed = win98 && !isMobile;
  /** One scrolling page (the Windows 98 folder) instead of swipeable pages. */
  const single = windowed;
  const { cols, rows } = useGridSize(isMobile, win98);
  const label = (id: AppId) => (win98 && WIN98_NAMES[id]) || appName(id);

  const search = query.trim().toLowerCase();
  const apps = search
    ? allApps.filter((id) => `${label(id)} ${appName(id)} ${Object.hasOwn(appCatalog, id) ? appCatalog[id as LibraryAppId].keywords : ""}`.toLowerCase().includes(search))
    : allApps;
  const perPage = cols * rows;
  const pages: AppId[][] = [];
  for (let i = 0; i < apps.length; i += perPage) pages.push(apps.slice(i, i + perPage));
  const pageCount = Math.max(1, pages.length);
  const current = Math.min(page, pageCount - 1);

  // The Windows 98 folder window moves and resizes like the other windows, and remembers where it was left.
  const { w: vw, h: vh } = useViewport();
  const [saved, setSaved] = useLibraryStorage("programs-window", null, readFrame);
  const dragRect = useDragRect();
  const screen: Screen = { w: vw, h: vh, top: osInsets("win98").top, bottom: TASKBAR_H };
  const fallback = { w: Math.min(640, vw - 40), h: Math.min(470, vh - 110) };
  const stored = saved ?? { ...fallback, x: Math.round((vw - fallback.w) / 2), y: Math.round((vh - fallback.h) / 2) };
  // A saved frame may come from a bigger screen, and the browser can be resized while it is open.
  const frame = fitRect(stored, screen);

  const startDrag = (e: ReactPointerEvent) => {
    if (e.button !== 0 || !rootRef.current || (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    dragRect(e, rootRef.current, frame, (dx, dy) => fitRect({ ...frame, x: frame.x + dx, y: frame.y + dy }, screen), setSaved);
  };
  const startResize = (dir: ResizeDir) => (e: ReactPointerEvent) => {
    if (e.button !== 0 || !rootRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    dragRect(e, rootRef.current, frame, (dx, dy) => resizeRect(frame, dir, dx, dy, PROGRAMS_MIN, screen), setSaved, RESIZE_CURSOR[dir]);
  };

  // What happens after the fade out. It is called off if the grid goes away first (the Lab's grid
  // took its place, or the dock closed it), so it can never close or open something later by surprise.
  const leaveTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);
  const leave = (then?: () => void) => {
    if (leaving) return;
    setLeaving(true);
    leaveTimer.current = window.setTimeout(() => (then ? then() : closeApp("launchpad")), LEAVE_MS);
  };
  const launch = (id: AppId) => leave(() => openApp(id));
  const turn = (by: number) => setPage(Math.max(0, Math.min(pageCount - 1, current + by)));

  useEffect(() => {
    // Focus search so typing filters straight away, as on a Mac.
    const t = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 60);
    return () => window.clearTimeout(t);
  }, []);

  // The full-screen grid closes on Escape wherever focus is, even on the dock button that opened it.
  // An open menu or the search panel takes Escape first. The Windows folder only listens while focus is inside it.
  const onEscape = useEffectEvent((e: KeyboardEvent) => {
    const target = e.target instanceof Element ? e.target : null;
    if (e.key !== "Escape" || (windowed ? !rootRef.current?.contains(target) : target?.closest("header"))) return;
    e.preventDefault();
    if (query) setQuery("");
    else leave();
  });
  useEffect(() => {
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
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
      ref={rootRef}
      data-window={windowed || undefined}
      role="dialog"
      aria-modal={windowed ? undefined : true}
      aria-label={win98 ? "Programs" : "Apps"}
      data-leaving={leaving}
      className={cx("launchpad", windowed && "win-programs")}
      style={windowed ? { left: frame.x, top: frame.y, width: frame.w, height: frame.h } : undefined}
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
        // The full-screen grid is modal, so Tab stays inside it. The Windows folder is an ordinary window.
        if (!windowed) trapTab(e, e.currentTarget);
        if (!query && (e.key === "ArrowRight" || e.key === "ArrowLeft") && e.target === inputRef.current) {
          e.preventDefault();
          turn(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      {windowed && (
        <div className="w98">
          <div className="title-bar" onPointerDown={startDrag}>
            <div className="title-bar-text">Programs</div>
            <div className="title-bar-controls">
              <button type="button" aria-label="Close" title="Close" onClick={() => leave()} />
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

      <div className={cx("launchpad-viewport", windowed && "w98-app")} data-launchpad-empty>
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
                    <button type="button" className="launchpad-app" onPointerEnter={() => preloadApp(id, win98)} onFocus={() => preloadApp(id, win98)} onClick={() => launch(id)}>
                      <span className="launchpad-art">
                        <Icon />
                        {state.wins[id].open && <span aria-hidden="true" className="launchpad-running" />}
                      </span>
                      <span className="launchpad-name">{label(id)}{state.wins[id].open && <span className="sr-only">, open</span>}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      </div>

      {windowed && (
        <div className="w98">
          <div className="status-bar">
            <p className="status-bar-field">{apps.length} object(s)</p>
          </div>
        </div>
      )}
      {windowed && RESIZE_HANDLES.map(({ dir, className }) => (
        <div key={dir} onPointerDown={startResize(dir)} className={cx("absolute z-30", className)} />
      ))}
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
