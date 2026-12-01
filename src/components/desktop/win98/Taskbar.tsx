"use client";

import { Sparkle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { APPS } from "../apps";
import { useDesktop } from "../DesktopContext";
import { useNowSeconds } from "../hooks";
import { useSwitchOs } from "../os";
import type { AppId } from "../types";
import { WindowsFlag } from "./WindowsFlag";

const START_APPS: AppId[] = ["finder", "notes", "mail", "preview", "photos", "terminal", "linkedin", "trash"];

export function Taskbar() {
  const { state, dispatch, openApp } = useDesktop();
  const switchOs = useSwitchOs();
  const [startOpen, setStartOpen] = useState(false);
  const barRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!startOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setStartOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setStartOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [startOpen]);

  const open = (Object.keys(state.wins) as AppId[])
    .filter((id) => id !== "launchpad" && state.wins[id].open)
    .sort((a, b) => state.wins[a].launch - state.wins[b].launch);

  const item = (label: string, icon: React.ReactNode, action: () => void) => (
    <li key={label}>
      <button
        type="button"
        role="menuitem"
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
        type="button"
        className="w98-start"
        aria-haspopup="menu"
        aria-expanded={startOpen}
        onClick={() => setStartOpen(!startOpen)}
      >
        <WindowsFlag className="w98-icon" />
        Start
      </button>
      {startOpen && (
        <div role="menu" aria-label="Start menu" className="window w98-start-menu">
          <div className="w98-start-banner">Alanna 98</div>
          <ul>
            {START_APPS.map((id) => appItem(id, id === "trash" ? "Recycle Bin" : APPS[id].name))}
            <li><hr /></li>
            {appItem("launchpad", "All Programs")}
            {appItem("settings", "Settings")}
            <li><hr /></li>
            {item("Switch to Mac", <Sparkle className="size-full" />, () => switchOs(document.querySelector("[data-os-toggle]")))}
            {item("Lock Screen", null, () => dispatch({ type: "setLocked", locked: true }))}
            {item("Shut Down…", null, () => dispatch({ type: "power", power: "off" }))}
          </ul>
        </div>
      )}
      <div className="vertical-bar" />

      {open.map((id) => {
        const Icon = APPS[id].Icon;
        const active = state.focused === id && !state.wins[id].minimized;
        return (
          <button
            key={id}
            type="button"
            className="w98-task"
            aria-pressed={active}
            onClick={() => dispatch(active ? { type: "minimize", id } : { type: "focus", id })}
          >
            <span className="w98-icon"><Icon /></span>
            <span>{APPS[id].title || APPS[id].name}</span>
          </button>
        );
      })}

      <div className="w98-tray">
        <button
          data-os-toggle
          type="button"
          aria-label="Switch to Mac"
          title="Switch to Mac"
          onClick={(e) => switchOs(e.currentTarget)}
        >
          <Sparkle aria-hidden="true" className="size-[14px] fill-current text-black" />
        </button>
        <Clock />
      </div>
    </footer>
  );
}

function Clock() {
  const now = useNowSeconds();
  if (now === null) return null;
  return <span>{new Date(now * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>;
}
