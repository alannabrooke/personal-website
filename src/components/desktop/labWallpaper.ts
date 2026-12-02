"use client";

import { useSyncExternalStore } from "react";
import { useDesktopPreferences } from "@/components/apps/library/storage";

/**
 * The Lab's Mesh Gradient tool can leave a wallpaper behind: a JPEG data URL in localStorage
 * under this key, with a window event of the same name when it changes (see src/lab/gradient).
 */
export const LAB_WALLPAPER = "lab:wallpaper";

let cached: string | null | undefined;

function read() {
  if (cached === undefined) {
    try {
      const value = localStorage.getItem(LAB_WALLPAPER);
      cached = value?.startsWith("data:image/") ? value : null;
    } catch {
      cached = null;
    }
  }
  return cached;
}

function subscribe(listener: () => void) {
  const changed = () => {
    cached = undefined;
    listener();
  };
  window.addEventListener(LAB_WALLPAPER, changed);
  window.addEventListener("storage", changed);
  return () => {
    window.removeEventListener(LAB_WALLPAPER, changed);
    window.removeEventListener("storage", changed);
  };
}

/** The wallpaper to show, and the Lab's picture if one was made. A saved "lab" choice with no picture left falls back to the portrait. */
export function useWallpaper() {
  const [preferences] = useDesktopPreferences();
  const lab = useSyncExternalStore(subscribe, read, () => null);
  return { wallpaper: preferences.wallpaper === "lab" && !lab ? "portrait" as const : preferences.wallpaper, lab };
}
