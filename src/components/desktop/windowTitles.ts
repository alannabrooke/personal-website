"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { AppId } from "./types";

/**
 * Titles that programs set for their own window while they run, such as
 * "About Me.txt - Notepad". The title bar and taskbar show them.
 */
const titles = new Map<AppId, string>();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const publish = () => listeners.forEach((listener) => listener());

/** Shows `title` on this app's window for as long as the calling component is mounted. */
export function useWindowTitle(id: AppId, title: string) {
  useEffect(() => {
    titles.set(id, title);
    publish();
    return () => {
      titles.delete(id);
      publish();
    };
  }, [id, title]);
}

/** The title a running program asked for, if any. */
export function useLiveTitle(id: AppId) {
  return useSyncExternalStore(subscribe, () => titles.get(id), () => undefined);
}
