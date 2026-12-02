"use client";

import { useState } from "react";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import { WindowsFlag } from "@/components/desktop/win98/WindowsFlag";
import { sendWindowCommand } from "@/components/desktop/windowCommands";
import { useWindowTitle } from "@/components/desktop/windowTitles";
import { linkedinLink, profile } from "@/data/content";
import { Terminal } from "../Terminal";
import { WinApp, WinButton, WinStatus, WinStatusField, WinTool, WinToolbar, WinToolSep, useExitItem, useHelpMenu, type WinMenu } from "./kit";

const FONT_SIZES = { Auto: 14, "6 x 10": 11, "8 x 12": 13, "10 x 18": 16, "12 x 22": 19 } as const;
type FontSize = keyof typeof FONT_SIZES;

/** The shell as an MS-DOS Prompt window, with its little toolbar. */
export function DosPrompt() {
  const { dispatch } = useDesktopActions();
  const [size, setSize] = useState<FontSize>("Auto");
  return (
    <div className="win-app">
      <WinToolbar label="MS-DOS Prompt">
        <select aria-label="Font size" className="dos-font" value={size} onChange={(event) => setSize(event.target.value as FontSize)}>
          {Object.keys(FONT_SIZES).map((name) => <option key={name}>{name}</option>)}
        </select>
        <WinToolSep />
        <WinTool icon="copy" label="Copy selection" onClick={() => { const text = window.getSelection()?.toString(); if (text) void navigator.clipboard?.writeText(text); }} />
        <WinTool icon="delete" label="Clear screen" onClick={() => sendWindowCommand("terminal", "clear")} />
        <WinTool icon="fit" label="Full screen" onClick={() => dispatch({ type: "toggleMax", id: "terminal" })} />
        <WinTool icon="help" label="List commands" onClick={() => sendWindowCommand("terminal", "terminal-help")} />
        <WinTool icon="font" label="Next font size" onClick={() => { const names = Object.keys(FONT_SIZES) as FontSize[]; setSize(names[(names.indexOf(size) + 1) % names.length]); }} />
      </WinToolbar>
      <div className="min-h-0 flex-1" style={{ fontSize: FONT_SIZES[size] }}>
        <Terminal dos />
      </div>
    </div>
  );
}

const profileAddress = linkedinLink.href;

/** The LinkedIn shortcut, opened as a page in Internet Explorer. */
export function LinkedInPage() {
  const { openApp } = useDesktopActions();
  useWindowTitle("linkedin", `${profile.name} | LinkedIn - Microsoft Internet Explorer`);
  const exit = useExitItem("linkedin", "&Close");
  const help = useHelpMenu("Internet Explorer");
  const visit = () => window.open(linkedinLink.href, "_blank", "noopener");
  const menus: WinMenu[] = [
    { label: "&File", items: [{ label: "&Open in New Window", action: visit }, exit] },
    { label: "&Go", items: [{ label: "&Internet", action: () => openApp("safari") }, { label: "&Mail", action: () => openApp("mail") }] },
    help,
  ];
  return (
    <WinApp
      menus={menus}
      face
      className="pt-[2px]"
      toolbar={<>
        <WinToolbar label="Standard buttons">
          <WinTool text icon="back" label="Back" disabled />
          <WinTool text icon="forward" label="Forward" disabled />
          <WinToolSep />
          <WinTool text icon="home" label="Home" onClick={() => openApp("safari")} />
          <WinTool text icon="mail" label="Mail" onClick={() => openApp("mail")} />
          <WinTool text icon="globe" label="Visit" onClick={visit} />
        </WinToolbar>
        <WinToolbar label="Address bar">
          <label className="win-address">
            <span>A<u>d</u>dress</span>
            <span className="win-sunken"><input className="win-plain" readOnly value={profileAddress} aria-label="Address" /></span>
          </label>
          <WinTool side icon="forward" label="Go" onClick={visit} />
        </WinToolbar>
      </>}
      status={<WinStatus><WinStatusField grow>Done</WinStatusField><WinStatusField width={120}>Internet zone</WinStatusField></WinStatus>}
    >
      <div className="win-sunken flex min-w-0 flex-1">
        <article className="webpage">
          <header className="webpage-linkedin">Linked<b>in</b></header>
          <h1>{profile.name}</h1>
          <p>{profile.title} · {profile.location}</p>
          <hr />
          <p>{profile.tagline}</p>
          <p>This is a preview. The full profile, with experience and recommendations, lives on LinkedIn.</p>
          <p><a className="win-link" href={linkedinLink.href} target="_blank" rel="noopener noreferrer">View the full profile on LinkedIn</a></p>
          <p><button type="button" className="win-link" onClick={() => openApp("preview")}>Read the résumé</button> | <button type="button" className="win-link" onClick={() => openApp("mail")}>Send a message</button></p>
        </article>
      </div>
    </WinApp>
  );
}

/** About This Site as the About Windows box. */
export function AboutWindows() {
  const { openApp, closeApp } = useDesktopActions();
  return (
    <div className="win-app">
      <div className="winver">
        <div className="winver-banner">
          <WindowsFlag className="size-9" />
          <div><span>{profile.name.split(" ")[0]}</span><b>Windows</b><i>98</i></div>
        </div>
        <div className="winver-text">
          <p>{profile.name}: Personal Website<br />{profile.title}, {profile.location}</p>
          <p>Built with Next.js and Tailwind CSS.<br />Copyright © 1998-{new Date().getFullYear()} {profile.name}</p>
          <div className="win-etch" />
          <p>This site is licensed to:<br />You, the visitor</p>
          <div className="win-etch" />
          <p>Contact: <span className="select-text">{profile.email}</span></p>
        </div>
        <div className="flex justify-end gap-1.5">
          <WinButton onClick={() => openApp("notes", "about")}>More Info…</WinButton>
          <WinButton primary onClick={() => closeApp("about")}>OK</WinButton>
        </div>
      </div>
    </div>
  );
}
