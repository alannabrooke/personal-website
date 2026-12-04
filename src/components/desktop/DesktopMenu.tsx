"use client";

import { useEffect } from "react";
import { useDesktopPreferences } from "@/components/apps/library/storage";
import { cx } from "@/lib/cx";
import { useDesktopActions } from "./DesktopContext";
import type { DesktopEntry } from "./DesktopIcons";
import { SHOW_LAB } from "./Dock";
import { MenuDropdown, SEP, type MenuItem } from "./MenuBar";
import { useOs, useSwitchOs } from "./os";
import { useTimeMachine } from "./portrait/timeMachine";

/** The menu a right click (or Shift+F10) on the bare desktop or a desktop icon opens. */
export function DesktopMenu({ at, keys, entry, onClose }: {
  at: { x: number; y: number };
  /** Opened from the keyboard: focus goes to the first item. */
  keys: boolean;
  entry?: DesktopEntry;
  /** `refocus` is true when the keyboard dismissed the menu, so focus should go back to the desktop. */
  onClose: (refocus: boolean) => void;
}) {
  const { openApp } = useDesktopActions();
  const [preferences, setPreferences] = useDesktopPreferences();
  const [timeMachine, setTimeMachine] = useTimeMachine();
  const win98 = useOs() === "win98";
  const switchOs = useSwitchOs();

  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      if (!(event.target as Element).closest?.("[data-desktop-menu]")) onClose(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose(true);
    };
    const dismiss = () => onClose(false);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", dismiss);
    };
  }, [onClose]);

  const items: MenuItem[] = entry
    ? [
        {
          label: `Open “${entry.label}”`,
          action: () => {
            if (entry.href) window.open(entry.href, "_blank", "noopener");
            else if (entry.app) openApp(entry.app, entry.payload);
          },
        },
        SEP,
        win98 ? { label: "Properties…", action: () => openApp("settings") } : { label: "About This Site", action: () => openApp("about") },
      ]
    : win98
      ? [
          { label: "The Lab", action: () => window.dispatchEvent(new Event(SHOW_LAB)) },
          { label: "New Note", action: () => openApp("notes") },
          { label: "Classic Website", hint: "↗", action: () => window.open("/home", "_blank", "noopener") },
          SEP,
          { label: "Switch to Mac", action: () => switchOs() },
          SEP,
          { label: "Properties…", action: () => openApp("settings") },
        ]
      : [
          { label: "Change Wallpaper…", action: () => openApp("settings") },
          { label: "Time Machine", checked: timeMachine, action: () => setTimeMachine(!timeMachine) },
          { label: "Show Widgets", checked: preferences.showWidgets, action: () => setPreferences((c) => ({ ...c, showWidgets: !c.showWidgets })) },
          SEP,
          { label: "Show Lab", action: () => window.dispatchEvent(new Event(SHOW_LAB)) },
          { label: "About This Site", action: () => openApp("about") },
        ];

  return (
    <div data-desktop-menu className={cx(win98 && "w98 win-desktop-menu")}>
      <MenuDropdown items={items} label="Desktop" at={at} focus={keys ? "first" : undefined} onDone={() => onClose(false)} onLeave={() => onClose(true)} />
    </div>
  );
}
