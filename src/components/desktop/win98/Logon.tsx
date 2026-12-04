"use client";

import Image from "next/image";
import { portraitPhoto, profile } from "@/data/content";
import { useNowMinutes } from "../hooks";
import { useSwitchOs } from "../os";
import { WindowsFlag } from "./WindowsFlag";

const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

/**
 * The Windows lock screen: a 98-style log on box with a newer "click your user" welcome inside.
 * Choosing the user shows a short "loading your settings" step before the desktop opens.
 */
export function Win98Logon({ touch, loggingIn, onLogOn }: { touch: boolean; loggingIn: boolean; onLogOn: () => void }) {
  const now = useNowMinutes();
  const date = now === null ? null : new Date(now * 60_000);
  const switchOs = useSwitchOs();
  return (
    <div className="flex h-full flex-col items-center overflow-y-auto p-4">
      <div className="w98 window win-lock-dialog my-auto">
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
                <Image src={portraitPhoto.src} alt="" width={72} height={108} draggable={false} />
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
          {!loggingIn && (
            <button type="button" data-os-toggle className="win-lock-switch" onClick={(e) => switchOs(e.currentTarget)}>
              Switch to Mac
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
