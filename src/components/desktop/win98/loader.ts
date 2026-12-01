"use client";

import { useSyncExternalStore } from "react";

/**
 * Everything Windows-only (styles, taskbar, handheld layout, pixel icons, log on box)
 * lives in ./bundle and is downloaded the first time Windows mode is needed,
 * so Mac-mode visitors never pay for it.
 */
type Win98 = typeof import("./bundle");

type Snapshot = { bundle: Win98 | null; failed: boolean };

let snapshot: Snapshot = { bundle: null, failed: false };
let pending: Promise<Win98> | null = null;
const listeners = new Set<() => void>();

const publish = (next: Snapshot) => {
  snapshot = next;
  listeners.forEach((listener) => listener());
};

/** Starts (or joins) the download. Rejects if it fails; a later call tries again. */
export function loadWin98(): Promise<Win98> {
  pending ??= import("./bundle").then(
    (bundle) => {
      publish({ bundle, failed: false });
      return bundle;
    },
    (error) => {
      pending = null;
      publish({ bundle: null, failed: true });
      throw error;
    },
  );
  return pending;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const serverSnapshot: Snapshot = { bundle: null, failed: false };

/** The loaded bundle (null until it arrives) and whether the last download failed. */
export function useWin98Bundle() {
  return useSyncExternalStore(subscribe, () => snapshot, () => serverSnapshot);
}
