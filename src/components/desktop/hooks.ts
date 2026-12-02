"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** True once running in the browser (false during server render / prerender). */
export function useMounted() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function useIsMobile() {
  return useMediaQuery("(max-width: 767px), (pointer: coarse) and (max-width: 950px) and (orientation: landscape)");
}

/** Current time in whole seconds, ticking every second. Null on the server. */
export function useNowSeconds() {
  return useSyncExternalStore(
    (onChange) => {
      const id = setInterval(onChange, 1000);
      return () => clearInterval(id);
    },
    () => Math.floor(Date.now() / 1000),
    () => null,
  );
}

/** Calls `onChange` at the start of every minute, and when the tab comes back into view. */
function everyMinute(onChange: () => void) {
  let timeout = 0;
  const schedule = () => {
    timeout = window.setTimeout(() => {
      onChange();
      schedule();
    }, 60_000 - (Date.now() % 60_000) + 50);
  };
  schedule();
  // Browsers slow or pause timers in background tabs, so catch up on the way back.
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.clearTimeout(timeout);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/**
 * Current time in whole minutes, for clocks that show hours and minutes: one timer a minute
 * and not one a second. Null on the server. Pass `live` false while the clock is out of sight.
 */
export function useNowMinutes(live = true) {
  return useSyncExternalStore(
    live ? everyMinute : noopSubscribe,
    () => Math.floor(Date.now() / 60_000),
    () => null,
  );
}

const clockFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/** Clock time such as "3:50", without AM or PM. Matches the menu bar clock. */
export function formatClockTime(date: Date | number) {
  return clockFormat.format(date).replace(/\s?[AP]M$/i, "");
}

/** Viewport size, kept in sync on resize. Zero on the server. */
let cachedSize = { w: 0, h: 0 };
export function useViewport() {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("resize", onChange);
      return () => window.removeEventListener("resize", onChange);
    },
    () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (w !== cachedSize.w || h !== cachedSize.h) cachedSize = { w, h };
      return cachedSize;
    },
    () => cachedSize,
  );
}
