import type { ComponentType } from "react";
import { profile } from "@/data/content";
import {
  AboutIcon,
  FinderIcon,
  LinkedInIcon,
  MailIcon,
  NotesIcon,
  PhotosIcon,
  PreviewIcon,
  TerminalIcon,
  TrashIcon,
} from "./icons";
import { lazyView } from "./lazy";
import { libraryApps } from "./libraryApps";
import { LibraryIcon } from "./libraryIcons";
import type { AppId } from "./types";

export type AppProps = { payload?: string };

/** An app's window content. Views made with lazyView can also be fetched ahead of time. */
export type AppView = ComponentType<AppProps> & { preload?: () => void };

export type AppDef = {
  id: AppId;
  /** Name in the menu bar and dock tooltip. */
  name: string;
  /** Window title (only shown for "title" chrome). */
  title: string;
  Icon: ComponentType;
  Component: AppView;
  /** The Windows program shown instead of Component on the Windows desktop. Loaded on demand. */
  Win?: AppView;
  size: { w: number; h: number };
  minSize: { w: number; h: number };
  /**
   * "title": the window draws a 28px title bar.
   * "toolbar": the app draws its own taller toolbar and marks it with data-drag-region.
   */
  chrome: "title" | "toolbar";
  dark?: boolean;
  resizable?: boolean;
};

/** The full-screen app grid. It is drawn by the desktop (see Desktop.tsx), not in a window. */
export const Launchpad = lazyView(() => import("@/components/apps/library/Launchpad").then((module) => module.Launchpad));

/**
 * The Lab's own full-screen grid, opened from the Lab icon in the dock. It uses Launchpad's
 * window slot with the payload "lab", so it is modal and closes in all the same ways.
 */
export const LabLauncher = lazyView(() => import("@/components/apps/library/LabLauncher").then((module) => module.LabLauncher));
export const LAB_LAUNCHER = "lab";

export const APPS: Record<AppId, AppDef> = {
  ...libraryApps,
  launchpad: {
    id: "launchpad",
    name: "Apps",
    title: "Apps",
    Icon: () => <LibraryIcon id="launchpad" />,
    // Never shown in a window: the desktop draws Launchpad above.
    Component: () => null,
    size: { w: 850, h: 655 },
    minSize: { w: 330, h: 330 },
    chrome: "toolbar",
  },
  finder: {
    id: "finder",
    name: "Finder",
    title: "Projects",
    Icon: FinderIcon,
    Component: lazyView(() => import("@/components/apps/Finder").then((module) => module.Finder)),
    Win: lazyView(() => import("@/components/apps/win/Explorer").then((module) => module.Explorer)),
    size: { w: 860, h: 520 },
    minSize: { w: 520, h: 320 },
    chrome: "toolbar",
  },
  notes: {
    id: "notes",
    name: "Notes",
    title: "Notes",
    Icon: NotesIcon,
    Component: lazyView(() => import("@/components/apps/Notes").then((module) => module.Notes)),
    Win: lazyView(() => import("@/components/apps/win/Notepad").then((module) => module.Notepad)),
    size: { w: 960, h: 560 },
    minSize: { w: 480, h: 300 },
    chrome: "toolbar",
  },
  mail: {
    id: "mail",
    name: "Mail",
    title: "Inbox",
    Icon: MailIcon,
    Component: lazyView(() => import("@/components/apps/Mail").then((module) => module.MailApp)),
    Win: lazyView(() => import("@/components/apps/win/OutlookExpress").then((module) => module.OutlookExpress)),
    size: { w: 820, h: 520 },
    minSize: { w: 420, h: 340 },
    chrome: "toolbar",
  },
  preview: {
    id: "preview",
    name: "Preview",
    title: "Résumé.pdf",
    Icon: PreviewIcon,
    Component: lazyView(() => import("@/components/apps/Preview").then((module) => module.Preview)),
    Win: lazyView(() => import("@/components/apps/win/DocViewer").then((module) => module.DocViewer)),
    size: { w: 680, h: 760 },
    minSize: { w: 420, h: 360 },
    chrome: "toolbar",
  },
  photos: {
    id: "photos",
    name: "Photos",
    title: "Photos",
    Icon: PhotosIcon,
    Component: lazyView(() => import("@/components/apps/Photos").then((module) => module.Photos)),
    Win: lazyView(() => import("@/components/apps/win/Pictures").then((module) => module.Pictures)),
    size: { w: 810, h: 560 },
    minSize: { w: 460, h: 300 },
    chrome: "toolbar",
  },
  terminal: {
    id: "terminal",
    name: "Terminal",
    title: `${profile.handle} · zsh · Portfolio Shell`,
    Icon: TerminalIcon,
    Component: lazyView(() => import("@/components/apps/Terminal").then((module) => module.Terminal)),
    Win: lazyView(() => import("@/components/apps/win/Extras").then((module) => module.DosPrompt)),
    size: { w: 700, h: 440 },
    minSize: { w: 380, h: 220 },
    chrome: "title",
    dark: true,
  },
  linkedin: {
    id: "linkedin",
    name: "Browser",
    title: "LinkedIn Profile",
    Icon: LinkedInIcon,
    Component: lazyView(() => import("@/components/apps/LinkedInBrowser").then((module) => module.LinkedInBrowser)),
    Win: lazyView(() => import("@/components/apps/win/Extras").then((module) => module.LinkedInPage)),
    size: { w: 720, h: 480 },
    minSize: { w: 380, h: 330 },
    chrome: "title",
  },
  trash: {
    id: "trash",
    name: "Finder",
    title: "Trash",
    Icon: TrashIcon,
    Component: lazyView(() => import("@/components/apps/Trash").then((module) => module.Trash)),
    Win: lazyView(() => import("@/components/apps/win/Explorer").then((module) => module.RecycleBin)),
    size: { w: 640, h: 400 },
    minSize: { w: 420, h: 260 },
    chrome: "toolbar",
  },
  about: {
    id: "about",
    name: "Finder",
    title: "About This Site",
    Icon: AboutIcon,
    Component: lazyView(() => import("@/components/apps/About").then((module) => module.About)),
    Win: lazyView(() => import("@/components/apps/win/Extras").then((module) => module.AboutWindows)),
    size: { w: 300, h: 380 },
    minSize: { w: 300, h: 380 },
    chrome: "title",
    resizable: false,
  },
};

/**
 * Downloads an app's code before its window opens: when its icon is hovered or focused,
 * or while the browser is idle. Opening it then feels instant. Safe to call repeatedly.
 */
export function preloadApp(id: AppId, win98 = false) {
  if (id === "launchpad") Launchpad.preload();
  else ((win98 && APPS[id].Win) || APPS[id].Component).preload?.();
}
