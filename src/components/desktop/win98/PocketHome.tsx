"use client";

import { Sparkle } from "lucide-react";
import { useEffect, useState } from "react";
import { profile } from "@/data/content";
import { libraryAppIds } from "../appCatalog";
import { APPS } from "../apps";
import { useDesktop } from "../DesktopContext";
import { useNowSeconds } from "../hooks";
import { useSwitchOs } from "../os";
import type { AppId } from "../types";
import { WIN98_NAMES } from "./names";
import { WindowsFlag } from "./WindowsFlag";

const HOME_APPS: AppId[] = ["finder", "notes", "mail", "preview", "photos", "terminal", "linkedin", "about", ...libraryAppIds, "trash"];

const appLabel = (id: AppId) => WIN98_NAMES[id] ?? (APPS[id].title || APPS[id].name);

/**
 * The phone layout in Windows mode: a pretend late-90s Windows handheld.
 * A title bar with Start on top, a "Today" strip and icon list, and a command bar below.
 * Open apps fill the space between the two bars (see Window.tsx).
 */
export function PocketHome() {
  const { state, dispatch, openApp, closeApp } = useDesktop();
  const switchOs = useSwitchOs();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);
  const now = useNowSeconds();
  const date = now === null ? null : new Date(now * 1000);

  const focused = state.focused;
  const current = focused !== null && state.wins[focused].open && !state.wins[focused].minimized ? focused : null;
  const running = Object.values(state.wins).filter((win) => win.open).length;
  const goHome = () => dispatch({ type: "showDesktop" });

  const menuItem = (label: string, action: () => void) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setMenuOpen(false);
        action();
      }}
    >
      {label}
    </button>
  );

  return (
    <>
      <header className="pocket-bar">
        <button type="button" className="pocket-start" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          <WindowsFlag />
          <span>{current ? appLabel(current) : "Start"}</span>
        </button>
        <div className="pocket-tray">
          <button type="button" data-os-toggle aria-label="Switch to Mac" onClick={(e) => switchOs(e.currentTarget)}>
            <Sparkle aria-hidden="true" className="size-[15px] fill-current" />
          </button>
          <span>{date?.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>
          {current && (
            <button type="button" className="pocket-ok" aria-label={`Close ${appLabel(current)}`} onClick={() => closeApp(current)}>
              ok
            </button>
          )}
        </div>
      </header>

      {menuOpen && (
        <>
          <div className="pocket-menu-backdrop" onPointerDown={() => setMenuOpen(false)} />
          <div role="menu" aria-label="Start menu" className="pocket-menu">
            {menuItem("Today", goHome)}
            {menuItem("Control Panel", () => openApp("settings"))}
            {menuItem("About This Site", () => openApp("about"))}
            <hr />
            {menuItem("Switch to Mac", () => switchOs(document.querySelector("[data-os-toggle]")))}
            {menuItem("Lock Screen", () => dispatch({ type: "setLocked", locked: true }))}
            {menuItem("Shut Down…", () => dispatch({ type: "power", power: "off" }))}
          </div>
        </>
      )}

      <div className="pocket-home" inert={current !== null} aria-hidden={current !== null || undefined}>
        <div className="pocket-today">
          <b>{date?.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</b>
          <span>Owner: {profile.name}</span>
        </div>
        <div role="group" aria-label="Programs" className="pocket-grid">
          {HOME_APPS.map((id) => {
            const Icon = APPS[id].Icon;
            return (
              <button key={id} type="button" className="pocket-app" onClick={() => openApp(id)}>
                <span className="pocket-app-art"><Icon /></span>
                <span className="pocket-app-label">{appLabel(id)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <footer className="pocket-bottom">
        {current ? <button type="button" onClick={goHome}>◀ Today</button> : <span>Tap an icon to open it</span>}
        <span>{running ? `${running} running` : "Nothing running"}</span>
      </footer>
    </>
  );
}
