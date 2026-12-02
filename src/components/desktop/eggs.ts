"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { profile } from "@/data/content";

/** Small surprises for curious visitors. None of them is needed to use the site. */

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

/** Calls `onCode` when the Konami code is typed anywhere on the page. */
export function useKonami(onCode: () => void) {
  const fire = useEffectEvent(onCode);
  useEffect(() => {
    let at = 0;
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      // A third Up in a row still leaves two Ups typed.
      at = key === KONAMI[at] ? at + 1 : key === "ArrowUp" ? (at === 2 ? 2 : 1) : 0;
      if (at < KONAMI.length) return;
      at = 0;
      fire();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** The whole desktop does a barrel roll, then the dock icons do a wave. */
export function barrelRoll(desktop: HTMLElement) {
  desktop.animate({ rotate: ["0deg", "360deg"], scale: [1, 0.78, 1] }, { duration: 1500, easing: "cubic-bezier(0.65, 0, 0.35, 1)" });
  desktop.querySelectorAll("[data-dock-key] > :is(button, a) > div").forEach((icon, index) => {
    icon.animate({ translate: ["0 0", "0 -46%", "0 0"] }, { duration: 520, delay: 1350 + index * 60, easing: "ease-in-out" });
  });
}

let signed = false;

/** A note in the browser console for people who open DevTools. */
export function signConsole() {
  if (signed) return;
  signed = true;
  console.log(
    `%c A. %c ${profile.name} `,
    "background:#0e0f10;color:#f3f1ec;font:700 18px Georgia,serif;padding:6px 6px;border-radius:6px 0 0 6px",
    "background:#c8443c;color:#fff;font:600 13px system-ui,sans-serif;padding:10px 8px;border-radius:0 6px 6px 0",
  );
  console.log(
    "%cHello, curious person. This desktop is built by hand: no UI library, raw WebGL and canvas.\n" +
    "A few things are hidden in it. Try the Konami code, shake a window, click the clock,\n" +
    "leave the desktop alone for three minutes, or open Terminal and type neofetch.",
    "font:13px/1.5 system-ui,sans-serif",
  );
}

/** Whether something on the page looks like it is playing: a video, a sound, or an app's own player. */
function mediaPlaying() {
  return [...document.querySelectorAll<HTMLMediaElement>("video, audio")].some((media) => !media.paused && !media.ended)
    || navigator.mediaSession?.playbackState === "playing"
    // The apps' own players show a Pause button while they play, and a framed page may hold a video.
    || document.querySelector('[data-window]:not([inert]) :is(iframe, button[aria-label^="Pause"])') !== null;
}

const INPUTS = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"] as const;

/**
 * True once the visitor has left the page alone for `ms` (and nothing is playing).
 * Set it back to false to start counting again. Costs one timestamp per input and one check every quarter minute.
 */
export function useIdle(ms: number, enabled: boolean) {
  const [idle, setIdle] = useState(false);
  if (idle && !enabled) setIdle(false);
  useEffect(() => {
    if (!enabled) return;
    let last = Date.now();
    const touch = () => {
      last = Date.now();
    };
    INPUTS.forEach((name) => window.addEventListener(name, touch, { capture: true, passive: true }));
    const check = window.setInterval(() => {
      if (document.hidden || mediaPlaying()) touch();
      else if (Date.now() - last >= ms) setIdle(true);
    }, 15_000);
    return () => {
      INPUTS.forEach((name) => window.removeEventListener(name, touch, { capture: true }));
      window.clearInterval(check);
    };
  }, [ms, enabled]);
  return [idle, setIdle] as const;
}
