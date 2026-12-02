"use client";

import { useEffect } from "react";
import { useDesktopActions } from "./DesktopContext";
import { SHOW_LAB } from "./Dock";
import { MenuDropdown, SEP, type MenuItem } from "./MenuBar";
import { useTimeMachine } from "./portrait/timeMachine";

/** The menu a right click (or Shift+F10) on the bare desktop opens. */
export function DesktopMenu({ at, keys, onClose }: {
  at: { x: number; y: number };
  /** Opened from the keyboard: focus goes to the first item. */
  keys: boolean;
  /** `refocus` is true when the keyboard dismissed the menu, so focus should go back to the desktop. */
  onClose: (refocus: boolean) => void;
}) {
  const { openApp } = useDesktopActions();
  const [timeMachine, setTimeMachine] = useTimeMachine();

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

  const items: MenuItem[] = [
    { label: "Change Wallpaper…", action: () => openApp("settings") },
    { label: "Time Machine", checked: timeMachine, action: () => setTimeMachine(!timeMachine) },
    SEP,
    { label: "Show Lab", action: () => window.dispatchEvent(new Event(SHOW_LAB)) },
    { label: "About This Site", action: () => openApp("about") },
  ];

  return (
    <div data-desktop-menu>
      <MenuDropdown items={items} label="Desktop" at={at} focus={keys ? "first" : undefined} onDone={() => onClose(false)} onLeave={() => onClose(true)} />
    </div>
  );
}
