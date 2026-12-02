"use client";

import { Sparkle, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { focusMenuItem, menuKeyDown } from "../a11y";
import { APPS } from "../apps";
import { useDesktop } from "../DesktopContext";
import { useNowMinutes } from "../hooks";
import { useSwitchOs } from "../os";
import type { AppId } from "../types";
import { PixelIcon } from "./icons";
import { useLiveTitle } from "../windowTitles";
import { WIN98_NAMES } from "./names";
import { WindowsFlag } from "./WindowsFlag";

// The home screen keeps to a few shortcuts so the wallpaper shows. Programs opens the full list.
const HOME_APPS: AppId[] = ["about", "finder", "notes", "mail", "preview", "photos", "linkedin", "terminal"];

const appLabel = (id: AppId) => WIN98_NAMES[id] ?? (APPS[id].title || APPS[id].name);

/**
 * The phone layout in Windows mode: a pretend late-90s Windows handheld.
 * The home screen is the wallpaper with a few shortcuts. A taskbar along the bottom holds
 * Start, Desktop and Programs. Open apps get a title bar on top and fill the space between (see Window.tsx).
 */
function PocketTitle({ id }: { id: AppId }) {
  const live = useLiveTitle(id);
  return <span className="pocket-title">{live ?? appLabel(id)}</span>;
}

export function PocketHome() {
  const { state, dispatch, openApp, closeApp } = useDesktop();
  const switchOs = useSwitchOs();
  // The Start menu, and whether the keyboard opened it (focus then goes to its first item).
  const [menu, setMenu] = useState<{ focus?: "first" } | null>(null);
  const menuOpen = menu !== null;
  const setMenuOpen = (open: boolean, focus?: "first") => setMenu(open ? { focus } : null);
  const startButton = useRef<HTMLButtonElement>(null);
  const startId = useId();
  const menuFocus = menu?.focus;
  const focusFirstItem = useCallback((el: HTMLDivElement | null) => {
    if (menuFocus) focusMenuItem(el, menuFocus);
  }, [menuFocus]);
  /** Closes the menu and puts focus back on Start, for the keyboard ways out. */
  const closeToStart = () => {
    setMenu(null);
    startButton.current?.focus();
  };
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenu(null);
      startButton.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);
  const now = useNowMinutes();
  const date = now === null ? null : new Date(now * 60_000);

  const focused = state.focused;
  const current = focused !== null && state.wins[focused].open && !state.wins[focused].minimized ? focused : null;
  const goHome = () => dispatch({ type: "showDesktop" });

  const menuItem = (label: string, icon: React.ReactNode, action: () => void) => (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      onClick={() => {
        setMenuOpen(false);
        action();
      }}
    >
      <span className="pocket-menu-icon">{icon}</span>
      {label}
    </button>
  );
  const appItem = (id: AppId) => {
    const Icon = APPS[id].Icon;
    return menuItem(appLabel(id), <Icon />, () => openApp(id));
  };
  const ProgramsIcon = APPS.launchpad.Icon;

  return (
    <>
      {/* Title bar, only while an app is open. */}
      {current && (
        <header className="pocket-bar">
          <PocketTitle id={current} />
          <button type="button" className="pocket-close" aria-label={`Close ${appLabel(current)}`} onClick={() => closeApp(current)}>
            <X aria-hidden="true" strokeWidth={3} />
          </button>
        </header>
      )}

      <div className="pocket-home" inert={current !== null} aria-hidden={current !== null || undefined}>
        <div role="group" aria-label="Shortcuts" className="pocket-grid">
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

      {menuOpen && (
        <>
          <div className="pocket-menu-backdrop" onPointerDown={() => setMenuOpen(false)} />
          <div
            ref={focusFirstItem}
            role="menu"
            aria-labelledby={startId}
            className="pocket-menu"
            onKeyDown={(e) => {
              if (!menuKeyDown(e) && e.key === "Tab") closeToStart();
            }}
          >
            {appItem("launchpad")}
            {appItem("settings")}
            {appItem("about")}
            <hr />
            {menuItem("Switch to Mac", <Sparkle className="size-full fill-current" />, () => switchOs(document.querySelector("[data-os-toggle]")))}
            {menuItem("Lock Screen", null, () => dispatch({ type: "setLocked", locked: true }))}
            {menuItem("Shut Down…", null, () => dispatch({ type: "power", power: "off" }))}
          </div>
        </>
      )}

      <nav className="pocket-nav" aria-label="Taskbar">
        <button
          ref={startButton}
          id={startId}
          type="button"
          className="pocket-nav-button pocket-start"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          // A click from the keyboard or assistive technology (a detail of 0) lands on the first item.
          onClick={(e) => setMenuOpen(!menuOpen, e.detail === 0 ? "first" : undefined)}
        >
          <WindowsFlag />
          <span>Start</span>
        </button>
        <button type="button" className="pocket-nav-button" aria-pressed={current === null} onClick={goHome}>
          <PixelIcon name="computer" />
          <span>Desktop</span>
        </button>
        <button
          type="button"
          className="pocket-nav-button"
          aria-pressed={current === "launchpad"}
          onClick={() => (current === "launchpad" ? closeApp("launchpad") : openApp("launchpad"))}
        >
          <ProgramsIcon />
          <span>Programs</span>
        </button>
        <div className="pocket-tray">
          <button type="button" data-os-toggle aria-label="Switch to Mac" onClick={(e) => switchOs(e.currentTarget)}>
            <Sparkle aria-hidden="true" className="size-4 fill-current" />
          </button>
          <span>{date?.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>
        </div>
      </nav>
    </>
  );
}
