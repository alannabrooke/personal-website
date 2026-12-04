"use client";

import { useCallback, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { useDesktopPreferences } from "@/components/apps/library/storage";
import type { Wipe } from "./osWipe";
import { loadWin98, useWin98Bundle } from "./win98/loader";
import { MENU_BAR_H, DOCK_SPACE } from "./types";

export type Os = "mac" | "win98";

export const TASKBAR_H = 30;

/** Space the desktop chrome takes at the top and bottom of the screen. Windows has no top bar: everything lives on the taskbar. */
export const osInsets = (os: Os) => (os === "win98" ? { top: 0, bottom: TASKBAR_H } : { top: MENU_BAR_H, bottom: DOCK_SPACE });

/**
 * A link can pin one tab to a desktop: /?os=win98 or /?os=mac. A pinned tab ignores
 * the saved choice (and does not change it), so links to either desktop can be shared.
 */
let pinned: Os | null | undefined;
const pinListeners = new Set<() => void>();
function readPinned() {
  if (pinned === undefined) {
    const value = new URLSearchParams(window.location.search).get("os");
    pinned = value === "win98" || value === "windows" ? "win98" : value === "mac" ? "mac" : null;
  }
  return pinned;
}
const subscribePinned = (listener: () => void) => {
  pinListeners.add(listener);
  return () => pinListeners.delete(listener);
};

/** The desktop this tab wants: the pinned one if the link named one, otherwise the saved choice. */
export function useOsChoice(): Os {
  const [preferences] = useDesktopPreferences();
  return useSyncExternalStore(subscribePinned, readPinned, () => null) ?? preferences.os;
}

/** Which desktop is showing. Phones follow it too, with a handheld layout for each. */
export function useOs(): Os {
  return useWin98() ? "win98" : "mac";
}

/** The Windows code and components while Windows mode is showing, otherwise null. */
export function useWin98() {
  const choice = useOsChoice();
  const { bundle } = useWin98Bundle();
  return choice === "win98" ? bundle : null;
}

/** True while Windows mode is saved but its code is still downloading. Mac shows meanwhile. */
export function useOsPending() {
  const choice = useOsChoice();
  const { bundle, failed } = useWin98Bundle();
  return choice === "win98" && !bundle && !failed;
}

/** Going to Windows is a quick pixel dissolve; going to Mac is a slower, soft wave. */
const EFFECT = {
  win98: { duration: 1150, band: 130 },
  mac: { duration: 1500, band: 240 },
};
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
  switching = true;
  if (to === "win98") {
    // The Windows desktop has to be downloaded before it can be shown.
    try {
      await loadWin98();
    } catch {
      switching = false;
      return;
    }
  }
  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || typeof document.startViewTransition !== "function") {
    apply();
    switching = false;
    return;
  }

  const smooth = to === "mac";
  const { duration, band } = EFFECT[to];
  let wipe: Wipe | null = null;
  try {
    const { createWipe } = await import("./osWipe");
    wipe = createWipe(origin, to, band);
  } catch {
    // The reveal still runs without the WebGL edge.
  }
  if (to === "mac") {
    const img = new Image();
    img.src = "/portraits/smile-1333-v2.webp";
    await Promise.race([img.decode().catch(() => {}), new Promise<void>((r) => setTimeout(r, 80))]);
  }
  root.classList.add("os-switching");
  root.style.setProperty("--os-x", `${origin.x}px`);
  root.style.setProperty("--os-y", `${origin.y}px`);
  if (smooth) {
    // The soft edge is a CSS mask that reads these (see globals.css).
    root.classList.add("os-smooth");
    root.style.setProperty("--os-feather", `${band * 0.6}px`);
  }
  const transition = document.startViewTransition(() => flushSync(apply));

  transition.ready
    .then(() => {
      const { x, y } = origin;
      const overshoot = smooth ? band * 1.45 : band * 1.15;
      const max = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + overshoot;
      const radii = Array.from({ length: STEPS + 1 }, (_, i) => ease(i / STEPS) * max);
      const animation = root.animate(
        { "--os-r": radii.map((r) => `${r}px`) },
        { duration, easing: "linear", fill: "both", pseudoElement: "::view-transition-new(root)" },
      );
      const started = performance.now();
      const tick = () => {
        if (!switching) return;
        const rawTime = animation.currentTime;
        const elapsed = typeof rawTime === "number" ? rawTime : performance.now() - started;
        const t = Math.min(Math.max(elapsed / duration, 0), 1);
        if (t < 1) {
          wipe?.draw(ease(t) * max, performance.now());
          requestAnimationFrame(tick);
        } else {
          wipe?.clear();
        }
      };
      tick();
    })
    .catch(() => {});

  transition.finished.catch(() => {}).finally(() => {
    switching = false;
    wipe?.destroy();
    root.classList.remove("os-switching", "os-smooth");
    root.style.removeProperty("--os-x");
    root.style.removeProperty("--os-y");
    root.style.removeProperty("--os-feather");
  });
}

/** Returns a function that flips between Mac and Windows 98, starting the effect at an element. */
export function useSwitchOs() {
  const [, setPreferences] = useDesktopPreferences();
  const os = useOs();
  return useCallback(
    (from?: Element | null) => {
      const to: Os = os === "win98" ? "mac" : "win98";
      // Tells the boot script in layout.tsx not to hold the lock screen blank next time.
      delete document.documentElement.dataset.osBoot;
      const rect = from?.getBoundingClientRect();
      const origin = rect
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      void runSwitch(to, origin, () => {
        if (readPinned()) {
          pinned = to;
          pinListeners.forEach((listener) => listener());
        } else setPreferences((current) => ({ ...current, os: to }));
      });
    },
    [os, setPreferences],
  );
}
