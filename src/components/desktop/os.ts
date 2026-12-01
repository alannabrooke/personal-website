"use client";

import { useCallback } from "react";
import { flushSync } from "react-dom";
import { useDesktopPreferences } from "@/components/apps/library/storage";
import { useDesktop } from "./DesktopContext";
import { MENU_BAR_H, DOCK_SPACE } from "./types";

export type Os = "mac" | "win98";

export const TASKBAR_H = 30;

/** Space the desktop chrome takes at the top and bottom of the screen. */
export const osInsets = (os: Os) => (os === "win98" ? { top: 0, bottom: TASKBAR_H } : { top: MENU_BAR_H, bottom: DOCK_SPACE });

/** Which desktop is showing. Phones always get the Mac-style home screen. */
export function useOs(): Os {
  const [preferences] = useDesktopPreferences();
  const { isMobile } = useDesktop();
  return !isMobile && preferences.os === "win98" ? "win98" : "mac";
}

const DURATION = 1150;
const BAND = 130;
const STEPS = 40;
const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;

let switching = false;

/**
 * Swaps the desktop with a circular reveal that grows from `origin`.
 * The View Transitions API shows the old and new desktops at once, and a
 * WebGL canvas draws the pixel ring over the seam between them.
 */
async function runSwitch(to: Os, origin: { x: number; y: number }, apply: () => void) {
  if (switching) return;
  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || typeof document.startViewTransition !== "function") {
    apply();
    return;
  }

  switching = true;
  const { createWipe } = await import("./osWipe");
  const wipe = createWipe(origin, to, BAND);
  root.classList.add("os-switching");
  const transition = document.startViewTransition(() => flushSync(apply));

  transition.ready
    .then(() => {
      const { x, y } = origin;
      const max = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + BAND;
      const animation = root.animate(
        { clipPath: Array.from({ length: STEPS + 1 }, (_, i) => `circle(${ease(i / STEPS) * max}px at ${x}px ${y}px)`) },
        { duration: DURATION, easing: "linear", pseudoElement: "::view-transition-new(root)" },
      );
      const tick = () => {
        if (!switching) return;
        const t = Math.min(Number(animation.currentTime ?? 0) / DURATION, 1);
        wipe?.draw(ease(t) * max, performance.now());
        if (t < 1) requestAnimationFrame(tick);
      };
      tick();
    })
    .catch(() => {});

  transition.finished.finally(() => {
    switching = false;
    wipe?.destroy();
    root.classList.remove("os-switching");
  });
}

/** Returns a function that flips between Mac and Windows 98, starting the effect at an element. */
export function useSwitchOs() {
  const [, setPreferences] = useDesktopPreferences();
  const os = useOs();
  return useCallback(
    (from?: Element | null) => {
      const to: Os = os === "win98" ? "mac" : "win98";
      const rect = from?.getBoundingClientRect();
      const origin = rect
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      void runSwitch(to, origin, () => setPreferences((current) => ({ ...current, os: to })));
    },
    [os, setPreferences],
  );
}
