"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { portraitPhoto, profile } from "@/data/content";
import { formatClockTime, useMediaQuery, useNowSeconds } from "./hooks";
import { useOs } from "./os";
import { WindowsFlag } from "./win98/WindowsFlag";

const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });
const autoOpenSeconds = 3;
// Windows waits for you to pick the user, so it only lets itself in after a longer pause.
const win98AutoOpenSeconds = 12;
const LOG_ON_MS = 1600;
const navigationKeys = new Set(["Tab", "Shift", "Control", "Alt", "Meta", "CapsLock", "Dead", "Unidentified"]);

function LockClock() {
  const now = useNowSeconds();
  const date = now === null ? null : new Date(now * 1000);

  return (
    <time dateTime={date?.toISOString()} className="flex flex-col items-center gap-3 text-center">
      <span className="min-h-[1lh] text-sm font-medium text-white/85 sm:text-lg">
        {date && dateFormat.format(date)}
      </span>
      <span className="lock-clock-time min-h-[1lh] text-[clamp(3.75rem,min(17vw,18svh),10.25rem)] leading-none font-semibold tracking-[-0.065em] tabular-nums">
        {date && formatClockTime(date)}
      </span>
    </time>
  );
}

/**
 * The Windows lock screen: a 98-style log on box with a newer "click your user" welcome inside.
 * Choosing the user shows a short "loading your settings" step before the desktop opens.
 */
function Win98Logon({ touch, loggingIn, onLogOn }: { touch: boolean; loggingIn: boolean; onLogOn: () => void }) {
  const now = useNowSeconds();
  const date = now === null ? null : new Date(now * 1000);
  return (
    <div className="flex h-full flex-col items-center justify-center overflow-y-auto p-4">
      <div className="w98 window win-lock-dialog">
        <div className="title-bar">
          <div className="title-bar-text">Log On to Windows</div>
        </div>
        <div className="window-body win-lock-body">
          <div className="win-lock-brand">
            <WindowsFlag className="win-lock-flag" />
            <p className="win-lock-wordmark">{profile.name.split(" ")[0]} <b>98</b></p>
            <p>{loggingIn ? "Welcome" : `To begin, ${touch ? "tap" : "click"} your user name.`}</p>
          </div>
          <div className="win-lock-side">
            {loggingIn ? (
              <div role="status" className="win-lock-loading">
                <p><b>{profile.name}</b></p>
                <p>Loading your personal settings…</p>
                <div className="win-lock-progress"><span /></div>
              </div>
            ) : (
              <button type="button" className="win-lock-user" onClick={onLogOn}>
                <Image src={portraitPhoto.src} alt="" width={56} height={56} unoptimized draggable={false} />
                <span>
                  <b>{profile.name}</b>
                  <span>{profile.title}</span>
                  <span>{touch ? "Tap to log on" : "Click to log on"}</span>
                </span>
              </button>
            )}
          </div>
        </div>
        <div className="status-bar">
          <p className="status-bar-field">
            <time dateTime={date?.toISOString()}>{date && `${dateFormat.format(date)}, ${date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`}</time>
          </p>
          <p className="status-bar-field">{loggingIn ? "Logging on…" : touch ? "Tap your name" : "Or press any key"}</p>
        </div>
      </div>
    </div>
  );
}

export function LockScreen({ locked, onOpen }: { locked: boolean; onOpen: () => void }) {
  const touch = useMediaQuery("(pointer: coarse)");
  const win98 = useOs() === "win98";

  // The Windows log on step, reset whenever the screen locks or unlocks.
  const [loggingIn, setLoggingIn] = useState(false);
  const [wasLocked, setWasLocked] = useState(locked);
  if (wasLocked !== locked) {
    setWasLocked(locked);
    setLoggingIn(false);
  }
  useEffect(() => {
    if (!locked || !loggingIn) return;
    const timeout = window.setTimeout(onOpen, LOG_ON_MS);
    return () => window.clearTimeout(timeout);
  }, [locked, loggingIn, onOpen]);

  useEffect(() => {
    if (!locked) return;
    const enter = win98 ? () => setLoggingIn(true) : onOpen;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat ||
        event.metaKey || event.ctrlKey || event.altKey ||
        navigationKeys.has(event.key) || /^F\d+$/.test(event.key)) return;

      event.preventDefault();
      enter();
    };

    const timeout = window.setTimeout(enter, (win98 ? win98AutoOpenSeconds : autoOpenSeconds) * 1000);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [locked, onOpen, win98]);

  return (
    <section
      aria-label="Portfolio lock screen"
      aria-hidden={!locked || undefined}
      inert={!locked}
      data-locked={locked}
      onClick={win98 ? undefined : onOpen}
      className={`${win98 ? "win-lock" : "wallpaper cursor-pointer"} lock-screen fixed inset-0 z-[10000] isolate overflow-clip text-[#faf9f6]`}
    >
      {win98 ? <Win98Logon touch={touch} loggingIn={loggingIn} onLogOn={() => setLoggingIn(true)} /> : <div className="mx-auto flex h-full flex-col items-center justify-between gap-8 overflow-y-auto px-5 pt-[clamp(2rem,15svh,9rem)] pb-[max(2rem,env(safe-area-inset-bottom),9svh)]">
        <LockClock />

        <div className="flex max-w-full flex-col items-center gap-3">
          <button
            type="button"
            className="group flex max-w-full items-center gap-3.5 rounded-full border border-white/30 bg-black/25 py-2 pr-4 pl-2 text-left shadow-lg transition-colors hover:bg-black/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            <span className="size-12 shrink-0 overflow-hidden rounded-full ring-1 ring-white/35">
              <Image
                src={portraitPhoto.src}
                alt=""
                width={48}
                height={48}
                unoptimized
                draggable={false}
                className="size-full scale-150 object-cover"
              />
            </span>
            <span className="flex min-w-0 flex-col pr-2">
              <span className="text-[15px] font-semibold">{profile.name}</span>
              <span className="text-[13px] leading-5 text-white/85">Open desktop</span>
            </span>
            <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-white/85 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
          </button>
          <p className="text-center text-xs leading-5 text-white/90 [text-shadow:0_1px_4px_rgba(0,0,0,.7)]">
            {touch ? "Tap to enter" : "Click or press any key to enter"}
          </p>
        </div>
      </div>}
    </section>
  );
}
