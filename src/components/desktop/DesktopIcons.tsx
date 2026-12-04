"use client";

import Image from "next/image";
import { memo, useRef, type ReactNode } from "react";
import { desktopPhotos } from "@/data/content";
import { cx } from "@/lib/cx";
import { usingKeyboard } from "./a11y";
import { preloadApp } from "./apps";
import { useDesktopActions } from "./DesktopContext";
import { DocumentIcon, FolderIcon, TrashIcon } from "./icons";
import { osInsets, useOs } from "./os";
import type { AppId } from "./types";

/** An entry opens an app on the desktop, or with `href` it is a link to one of the plain pages. */
export type DesktopEntry = { key: string; label: string; app?: AppId; payload?: string; href?: string };
type Entry = DesktopEntry & { icon: ReactNode };

const ENTRIES: Entry[] = [
  { key: "projects", label: "Projects", icon: <span className="block h-[56px] w-[60px]"><FolderIcon /></span>, app: "finder" },
  { key: "resume", label: "Résumé.pdf", icon: <DocumentIcon label="PDF" />, app: "preview" },
  { key: "about", label: "About Me.txt", icon: <DocumentIcon label="TXT" accent="#71717a" />, app: "notes", payload: "about" },
  { key: "website", label: "Website", icon: <DocumentIcon label="URL" accent="#2f6ee6" />, href: "/home" },
  ...desktopPhotos.map((photo): Entry => ({
    key: photo.id,
    label: photo.title,
    app: "photos",
    payload: photo.id,
    icon: (
      <span className="block h-[54px] w-[42px] overflow-hidden rounded-[3px] border-2 border-white bg-white shadow-[0_2px_6px_rgba(0,0,0,.42)]">
        <Image src={photo.src} alt="" width={38} height={50} draggable={false} className="size-full object-cover" />
      </span>
    ),
  })),
];

export const DesktopIcons = memo(function DesktopIcons({
  selected,
  onSelect,
  onContextMenu,
}: {
  selected: string | null;
  onSelect: (key: string | null) => void;
  onContextMenu?: (entry: DesktopEntry, at: { x: number; y: number; keys: boolean }) => void;
}) {
  const { openApp, isMobile } = useDesktopActions();
  const os = useOs();
  const win98 = os === "win98";
  const inset = osInsets(os);
  /** How the press under way began: with a mouse or not, and on the icon that was already selected or not. */
  const press = useRef({ mouse: false, selected: false });
  const entries: Entry[] = win98
    ? [...ENTRIES, { key: "trash", label: "Recycle Bin", icon: <TrashIcon />, app: "trash" }]
    : ENTRIES;

  return (
    <div
      style={{ top: inset.top + 12, bottom: inset.bottom + (win98 ? 8 : 0) }}
      className={cx(
        "pointer-events-none absolute flex flex-col content-start items-center gap-x-2 gap-y-3",
        win98 ? "left-2 flex-wrap" : "right-2 flex-wrap-reverse",
      )}
    >
      {entries.map((e, index) => {
        const isSel = selected === e.key;
        const open = () => {
          onSelect(null);
          if (e.href) window.open(e.href, "_blank", "noopener");
          else if (e.app) openApp(e.app, e.payload);
        };
        const preload = () => {
          if (e.app) preloadApp(e.app, win98);
        };
        return (
          <button
            key={e.key}
            type="button"
            style={{ animationDelay: `${100 + index * 46}ms` }}
            onPointerEnter={preload}
            onFocus={preload}
            onPointerDown={(ev) => {
              ev.stopPropagation();
              press.current = { mouse: ev.pointerType === "mouse", selected: isSel };
              onSelect(e.key);
            }}
            // A mouse selects with one click and opens with the next, so a double click still opens.
            // Everything else opens at once: touch, pen, the keyboard, and the clicks that screen
            // readers, voice control and switches send (those arrive with a detail of 0).
            onClick={(ev) => {
              if (isMobile || ev.detail === 0 || !press.current.mouse || press.current.selected) open();
            }}
            onContextMenu={(ev) => {
              if (isMobile || !onContextMenu) return;
              ev.preventDefault();
              ev.stopPropagation();
              onSelect(e.key);
              const keys = usingKeyboard();
              const rect = ev.currentTarget.getBoundingClientRect();
              const x = keys ? rect.left + rect.width / 2 : ev.clientX;
              const y = keys ? rect.top + rect.height / 2 : ev.clientY;
              onContextMenu(
                { key: e.key, label: e.label, app: e.app, payload: e.payload, href: e.href },
                { x: Math.max(8, Math.min(x, window.innerWidth - 232)), y: Math.max(win98 ? 8 : 30, Math.min(y, window.innerHeight - 160)), keys },
              );
            }}
            className="desktop-file pointer-events-auto flex w-[96px] shrink-0 flex-col items-center gap-1 rounded-md focus-visible:outline-2 focus-visible:outline-white"
          >
            <span className={cx("flex size-[66px] items-center justify-center rounded-[6px] p-1.5", isSel && !win98 && "bg-black/25 ring-1 ring-white/20")}>
              {e.icon}
            </span>
            <span
              className={cx(
                "max-w-full px-1 text-white",
                win98
                  ? "text-center text-[11px] leading-[14px] [font-family:'Pixelated_MS_Sans_Serif',Arial] [-webkit-font-smoothing:none] [text-shadow:1px_1px_0_#000]"
                  : "truncate rounded-[3px] text-[12px] font-medium leading-4 [text-shadow:0_1px_2px_rgba(0,0,0,0.9),0_0_5px_rgba(0,0,0,0.5)]",
                isSel && (win98 ? "bg-[#000080] outline-1 outline-dotted outline-[#ffff7f]" : "bg-[#2f6ee6] [text-shadow:none] forced-colors:outline-2 forced-colors:outline-[Highlight]"),
              )}
            >
              {e.label}
            </span>
          </button>
        );
      })}
    </div>
  );
});
