"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { memo, useEffect, useState } from "react";
import { preload } from "react-dom";
import { portraitPhoto, profile } from "@/data/content";
import { prefersReducedMotion, usingKeyboard } from "./a11y";
import { formatClockTime, useMediaQuery, useNowMinutes } from "./hooks";
import { useOsPending, useWin98 } from "./os";

const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });
const autoOpenSeconds = 3;
// Windows waits for you to pick the user, so it only lets itself in after a longer pause.
const win98AutoOpenSeconds = 12;
const LOG_ON_MS = 1600;

/**
 * The biggest thing on the first screen. The server cannot know the visitor's time, so a short
 * script in the desktop layout fills the two marked spans before the first paint (the clock is
 * there without waiting for JavaScript), and React takes over once it has loaded. Until then
 * each span renders an empty string, never nothing: React only keeps text it expected to find.
 * The clock stops ticking while the screen is unlocked and out of sight.
 */
function LockClock({ live }: { live: boolean }) {
  const now = useNowMinutes(live);
  const date = now === null ? null : new Date(now * 60_000);

  return (
    <time dateTime={date?.toISOString()} className="flex flex-col items-center gap-3 text-center">
      <span data-lock-date suppressHydrationWarning className="min-h-[1lh] text-sm font-medium text-white/85 sm:text-lg">
        {date ? dateFormat.format(date) : ""}
      </span>
      <span data-lock-time suppressHydrationWarning className="lock-clock-time min-h-[1lh] text-[clamp(3.75rem,min(17vw,18svh),10.25rem)] leading-none font-semibold tracking-[-0.065em] tabular-nums">
        {date ? formatClockTime(date) : ""}
      </span>
    </time>
  );
}

export const LockScreen = memo(function LockScreen({ locked, onOpen }: { locked: boolean; onOpen: () => void }) {
  // The lock background is set in CSS, where the browser finds it late. It is the first image anyone sees.
  preload("/portraits/calm-800.avif", { as: "image", type: "image/avif", fetchPriority: "high" });
  const touch = useMediaQuery("(pointer: coarse)");
  const w98 = useWin98();
  const win98 = w98 !== null;
  // A saved Windows mode whose code is still downloading: wait, so it is not skipped.
  const pending = useOsPending();

  // The Windows log on step, reset whenever the screen locks or unlocks.
  const [loggingIn, setLoggingIn] = useState(false);
  const [paused, setPaused] = useState(false);
  const [wasLocked, setWasLocked] = useState(locked);
  if (wasLocked !== locked) {
    setWasLocked(locked);
    setLoggingIn(false);
    setPaused(false);
  }
  useEffect(() => {
    if (!locked || !loggingIn) return;
    const timeout = window.setTimeout(onOpen, LOG_ON_MS);
    return () => window.clearTimeout(timeout);
  }, [locked, loggingIn, onOpen]);

  useEffect(() => {
    if (!locked || pending) return;
    const enter = win98 ? () => setLoggingIn(true) : onOpen;

    // The screen lets itself in after a pause, but never under someone who is finding their way
    // by keyboard, while hovering the button, or with reduced motion.
    const timeout = paused || prefersReducedMotion() ? 0 : window.setTimeout(() => {
      if (!usingKeyboard()) enter();
    }, (win98 ? win98AutoOpenSeconds : autoOpenSeconds) * 1000);

    const handleKeyDown = (event: KeyboardEvent) => {
      // "Any key" means Enter, Space and the typing keys. Tab, Escape, the arrows and shortcuts keep
      // their usual jobs, and a key pressed on a button or link is left to that control.
      if (event.defaultPrevented || event.isComposing || event.repeat ||
        event.metaKey || event.ctrlKey || event.altKey ||
        (event.key !== "Enter" && event.key.length !== 1) ||
        (event.target instanceof Element && event.target.closest("a, button, input, textarea, select"))) return;

      event.preventDefault();
      enter();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [locked, onOpen, win98, pending, paused]);

  return (
    <section
      aria-label="Portfolio lock screen"
      aria-hidden={!locked || undefined}
      inert={!locked}
      data-locked={locked}
      onClick={win98 ? undefined : onOpen}
      className={`${win98 ? "win-lock" : "wallpaper cursor-pointer"} lock-screen fixed inset-0 z-[10000] isolate overflow-clip text-[#faf9f6]`}
    >
      {w98 ? <w98.Win98Logon touch={touch} loggingIn={loggingIn} onLogOn={() => setLoggingIn(true)} /> : <div className="mx-auto flex h-full flex-col items-center justify-between gap-8 overflow-y-auto px-5 pt-[clamp(2rem,15svh,9rem)] pb-[max(2rem,env(safe-area-inset-bottom),9svh)]">
        <LockClock live={locked} />

        <div className="flex max-w-full flex-col items-center gap-3">
          <button
            type="button"
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={() => setPaused(false)}
            onClick={(event) => {
              event.stopPropagation();
              onOpen();
            }}
            className="group relative overflow-hidden flex max-w-full items-center gap-3.5 rounded-full border border-white/30 bg-black/25 py-2 pr-4 pl-2 text-left shadow-lg transition-colors hover:bg-black/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            <span className="size-12 shrink-0 overflow-hidden rounded-full ring-1 ring-white/35">
              {/* Resized by the image optimizer: a 48px avatar does not need the full portrait. */}
              <Image
                src={portraitPhoto.src}
                alt=""
                width={72}
                height={108}
                draggable={false}
                className="size-full scale-150 object-cover"
              />
            </span>
            <span className="flex min-w-0 flex-col pr-2">
              <span className="text-[15px] font-semibold">{profile.name}</span>
              <span className="text-[13px] leading-5 text-white/85">Open desktop</span>
            </span>
            <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-white/85 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
            {locked && !paused && !win98 && <span aria-hidden="true" className="lock-pill-progress" />}
          </button>
          <p className="text-center text-xs leading-5 text-white/90 [text-shadow:0_1px_4px_rgba(0,0,0,.7)]">
            {touch ? "Tap to enter" : "Click or press any key to enter"}
          </p>
        </div>
      </div>}
    </section>
  );
});
