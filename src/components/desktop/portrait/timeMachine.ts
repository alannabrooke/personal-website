"use client";

import { useCallback } from "react";
import { useDesktopPreferences } from "@/components/apps/library/storage";
import { announce, toast } from "../a11y";

/**
 * Time Machine, on or off, for every switch that controls it (menu bar, System Settings,
 * the desktop's own menu, Terminal). Turning it on also brings back the portrait wallpaper,
 * the only one it works on, and says what to do next.
 */
export function useTimeMachine() {
  const [preferences, setPreferences] = useDesktopPreferences();
  const set = useCallback((on: boolean) => {
    setPreferences((current) => ({ ...current, timeMachine: on, wallpaper: on ? "portrait" : current.wallpaper }));
    if (!on) announce("Time Machine off");
    else toast(
      window.matchMedia("(hover: hover)").matches ? "Hover over the portrait to look back" : "Touch the portrait to look back",
      "Time Machine on. Move the pointer over the portrait to see a childhood photo beneath it.",
    );
  }, [setPreferences]);
  return [preferences.timeMachine, set] as const;
}
