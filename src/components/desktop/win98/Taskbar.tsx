"use client";

import { Search } from "lucide-react";
import { BrandMark } from "../BrandMark";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { focusMenuItem, menuKeyDown } from "../a11y";
import { APPS } from "../apps";
import { useDesktop } from "../DesktopContext";
import { DesktopSearch, TOGGLE_SEARCH } from "../DesktopSearch";
import { SHOW_LAB } from "../Dock";
import { useNowMinutes } from "../hooks";
import { useSwitchOs } from "../os";
import { WIN98_NAMES } from "./names";
import type { AppId } from "../types";
import { useLiveTitle } from "../windowTitles";
import { PixelIcon } from "./icons";
import { WindowsFlag } from "./WindowsFlag";

const START_APPS: AppId[] = ["finder", "notes", "mail", "preview", "photos", "terminal", "linkedin", "trash"];

export function Taskbar() {
  const { state, dispatch, openApp } = useDesktop();
  const switchOs = useSwitchOs();
  // The Start menu, and whether the keyboard opened it (focus then goes to its first or last item).
  const [start, setStart] = useState<{ focus?: "first" | "last" } | null>(null);
  const startOpen = start !== null;
  const setStartOpen = (open: boolean, focus?: "first" | "last") => setStart(open ? { focus } : null);
  const [searchOpen, setSearchOpen] = useState(false);
  const barRef = useRef<HTMLElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const startId = useId();
  const startFocus = start?.focus;
  const focusStartItem = useCallback((menu: HTMLDivElement | null) => {
    if (startFocus) focusMenuItem(menu, startFocus);
  }, [startFocus]);

  useEffect(() => {
    if (!startOpen && !searchOpen) return;
    const close = () => {
      setStartOpen(false);
      setSearchOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      if (!barRef.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Focus was on a menu item that is about to go, so it returns to Start.
      if (startOpen) startButton.current?.focus();
      close();
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [startOpen, searchOpen]);

  useEffect(() => {
    const toggle = () => {
      setStart(null);
      setSearchOpen((prev) => !prev);
    };
    window.addEventListener(TOGGLE_SEARCH, toggle);
    return () => window.removeEventListener(TOGGLE_SEARCH, toggle);
  }, []);

  const open = (Object.keys(state.wins) as AppId[])
    .filter((id) => id !== "launchpad" && state.wins[id].open)
    .sort((a, b) => state.wins[a].launch - state.wins[b].launch);

  const item = (label: string, icon: React.ReactNode, action: () => void) => (
    <li key={label} role="none">
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        onClick={() => {
          setStartOpen(false);
          action();
        }}
      >
        <span className="w98-icon">{icon}</span>
        {label}
      </button>
    </li>
  );
  const appItem = (id: AppId, label: string) => {
    const Icon = APPS[id].Icon;
    return item(label, <Icon />, () => openApp(id));
  };

  return (
    <footer ref={barRef} className="w98 w98-taskbar">
      <button
        ref={startButton}
        id={startId}
        type="button"
        className="w98-start"
        aria-haspopup="menu"
        aria-expanded={startOpen}
        // A click from the keyboard or assistive technology (a detail of 0) lands on the first item.
        onClick={(e) => { setSearchOpen(false); setStartOpen(!startOpen, e.detail === 0 ? "first" : undefined); }}
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          setSearchOpen(false);
          // The menu opens upwards, so Up starts from the item nearest the button.
          setStartOpen(true, e.key === "ArrowUp" ? "last" : "first");
        }}
      >
        <WindowsFlag className="w98-icon" />
        Start
      </button>
      {startOpen && (
        <div
          ref={focusStartItem}
          role="menu"
          aria-labelledby={startId}
          className="window w98-start-menu"
          onKeyDown={(e) => {
            if (menuKeyDown(e) || e.key !== "Tab") return;
            setStartOpen(false);
            startButton.current?.focus();
          }}
        >
          <div aria-hidden="true" className="w98-start-banner">Alanna 98</div>
          <ul role="none">
            {START_APPS.map((id) => appItem(id, WIN98_NAMES[id] ?? APPS[id].name))}
            <li role="none"><hr /></li>
            {appItem("launchpad", "Programs")}
            {item("The Lab", <PixelIcon name="lab-particles" accent="#ff6b57" />, () => window.dispatchEvent(new Event(SHOW_LAB)))}
            {item("Classic Website", <PixelIcon name="safari" />, () => window.open("/home", "_blank", "noopener"))}
            {appItem("settings", "Control Panel")}
            {item("Find…", <PixelIcon name="search" />, () => setSearchOpen(true))}
            <li role="none"><hr /></li>
            {item("Switch to Mac", <BrandMark className="size-full" />, () => switchOs(document.querySelector("[data-os-toggle]")))}
            {item("Lock Screen", <PixelIcon name="lock" />, () => dispatch({ type: "setLocked", locked: true }))}
            {item("Shut Down…", <PixelIcon name="shutdown" />, () => dispatch({ type: "power", power: "off" }))}
          </ul>
        </div>
      )}
      <div className="vertical-bar" />
      <button type="button" className="w98-quick" aria-label="Show Desktop" title="Show Desktop" onClick={() => dispatch({ type: "showDesktop" })}>
        <span className="w98-icon"><PixelIcon name="computer" /></span>
      </button>
      <button type="button" className="w98-quick" aria-label="Open The Lab" title="The Lab" onClick={() => window.dispatchEvent(new Event(SHOW_LAB))}>
        <span className="w98-icon"><PixelIcon name="lab-particles" accent="#ff6b57" /></span>
      </button>
      <button type="button" className="w98-quick" aria-label="Open Classic Website" title="Classic Website" onClick={() => window.open("/home", "_blank", "noopener")}>
        <span className="w98-icon"><PixelIcon name="safari" /></span>
      </button>
      <div className="vertical-bar" />

      {open.map((id) => {
        const Icon = APPS[id].Icon;
        const active = state.focused === id && !state.wins[id].minimized;
        return (
          <button
            key={id}
            type="button"
            className="w98-task"
            // Where the window shrinks to when it is minimized (Window.tsx).
            data-task={id}
            aria-pressed={active}
            onClick={() => dispatch(active ? { type: "minimize", id } : { type: "focus", id })}
          >
            <span className="w98-icon"><Icon /></span>
            <TaskTitle id={id} />
          </button>
        );
      })}

      <div className="w98-tray">
        <button type="button" aria-label="Search this desktop" title="Find" aria-expanded={searchOpen} onClick={() => { setStartOpen(false); setSearchOpen(!searchOpen); }}>
          <Search aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
        </button>
        <button type="button" data-os-toggle aria-label="Switch to Mac" title="Switch to Mac" onClick={(e) => switchOs(e.currentTarget)}>
          <BrandMark className="size-3.5" />
        </button>
        <Clock />
      </div>
      {searchOpen && <DesktopSearch onDone={() => setSearchOpen(false)} />}
    </footer>
  );
}

function TaskTitle({ id }: { id: AppId }) {
  const live = useLiveTitle(id);
  return <span>{live ?? WIN98_NAMES[id] ?? (APPS[id].title || APPS[id].name)}</span>;
}

function Clock() {
  const now = useNowMinutes();
  if (now === null) return null;
  return <span>{new Date(now * 60_000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>;
}
