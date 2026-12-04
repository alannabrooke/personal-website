"use client";

import { AppWindow, FileText, Globe, Search } from "lucide-react";
import { useCallback, useId, useState } from "react";
import { notes, projects } from "@/data/content";
import { cx } from "@/lib/cx";
import { appCatalog, libraryAppIds } from "./appCatalog";
import { useDesktopActions } from "./DesktopContext";
import { FolderIcon } from "./icons";
import { useOs } from "./os";
import type { AppId } from "./types";
import { WIN98_NAMES } from "./win98/names";

type Result = {
  title: string;
  kind: "App" | "Note" | "Project" | "Page";
  /** The app that opens the result. Pages have an `href` and open in a new tab. */
  app?: AppId;
  href?: string;
  payload?: string;
  keywords?: string;
  color?: string;
};

/** Fire this on `window` to toggle the desktop search dialog from anywhere. */
export const TOGGLE_SEARCH = "desktop:toggle-search";

/** The pages beside the desktop: the same content as plain, linkable web pages. */
export const SITE_PAGES = [
  { title: "Work", href: "/work", keywords: "case studies projects portfolio" },
  { title: "Writing", href: "/writing", keywords: "articles blog essays notes" },
  { title: "Lab", href: "/lab", keywords: "tools demos experiments webgl" },
  { title: "About", href: "/about", keywords: "bio story who" },
  { title: "Résumé", href: "/resume", keywords: "resume cv experience" },
];

const RESULTS: Result[] = [
  { title: "Apps", kind: "App", app: "launchpad", keywords: "launchpad launcher all applications" },
  { title: "Finder", kind: "App", app: "finder", keywords: "files folders projects" },
  { title: "Notes", kind: "App", app: "notes" },
  { title: "Mail", kind: "App", app: "mail", keywords: "email contact" },
  { title: "Résumé.pdf", kind: "App", app: "preview", keywords: "preview resume" },
  { title: "Photos", kind: "App", app: "photos", keywords: "images photo library wallpaper" },
  { title: "Terminal", kind: "App", app: "terminal", keywords: "shell commands" },
  { title: "Trash", kind: "App", app: "trash" },
  ...libraryAppIds.map((app): Result => ({ title: appCatalog[app].title, kind: "App", app, keywords: appCatalog[app].keywords })),
  ...projects.map((project): Result => ({
    title: project.name, kind: "Project", app: "finder", payload: project.id, color: project.color,
    keywords: `${project.role} ${project.tags.join(" ")}`,
  })),
  ...notes.map((note): Result => ({
    title: note.title, kind: "Note", app: "notes", payload: note.id, keywords: note.body.join(" "),
  })),
  ...SITE_PAGES.map((page): Result => ({ ...page, title: `${page.title} page`, kind: "Page", keywords: `${page.keywords} website` })),
];

export function DesktopSearch({ onDone }: { onDone: () => void }) {
  const { openApp } = useDesktopActions();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const focusField = useCallback((field: HTMLInputElement | null) => { field?.focus(); }, []);
  const win98 = useOs() === "win98";
  // Apps go by their Windows names in Windows mode (the résumé stays a file name).
  const titleOf = (result: Result) => (win98 && result.kind === "App" && result.app && result.app !== "preview" && WIN98_NAMES[result.app]) || result.title;
  const search = query.trim().toLowerCase();
  const results = (search
    ? RESULTS.filter((result) => `${titleOf(result)} ${result.title} ${result.keywords ?? ""}`.toLowerCase().includes(search))
    : RESULTS.filter((result) => result.kind === "App")).slice(0, 7);

  const open = (result: Result) => {
    if (result.app) openApp(result.app, result.payload);
    else if (result.href) window.open(result.href, "_blank", "noopener");
    onDone();
  };

  return (
    <div role="dialog" aria-label="Search" className="desktop-search fixed top-18 left-1/2 w-[min(520px,calc(100vw-24px))] -translate-x-1/2 rounded-2xl border border-white/70 bg-[#edf2fa]/95 text-[#233149] shadow-[0_22px_64px_rgba(5,13,25,.44)] backdrop-blur-2xl animate-menu-in">
      <label className="flex items-center gap-3 rounded-t-2xl px-4 py-3 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-[#2b61bb]">
        <Search aria-hidden="true" className="size-5 text-[#536886]" />
        <input
          ref={focusField}
          type="search"
          role="combobox"
          aria-label="Search this desktop"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-expanded="true"
          aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : -1;
              setActive(Math.min(Math.max(0, results.length - 1), Math.max(0, active + step)));
            } else if (e.key === "Enter" && results[active]) {
              e.preventDefault();
              open(results[active]);
            }
          }}
          placeholder="Search this desktop"
          className="min-w-0 flex-1 bg-transparent text-[18px] outline-none placeholder:text-[#536886]"
        />
      </label>
      <div id={listId} role="listbox" aria-label="Search results" className="border-t border-black/10 p-1.5">
        {results.map((result, index) => {
          const Icon = result.kind === "Note" ? FileText : result.kind === "Page" ? Globe : AppWindow;
          return (
            <button
              type="button"
              role="option"
              // The arrow keys choose a result from the field, so Tab does not have to walk the list.
              tabIndex={-1}
              aria-selected={index === active}
              id={`${listId}-${index}`}
              key={`${result.app ?? "page"}-${result.payload ?? result.title}`}
              onPointerEnter={() => setActive(index)}
              onClick={() => open(result)}
              className={cx(
                "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px]",
                index === active ? "bg-[#2b61bb] text-white" : "text-[#233149]",
              )}
            >
              {result.kind === "Project"
                ? <span className="block h-4 w-[17px] shrink-0"><FolderIcon color={result.color} /></span>
                : <Icon aria-hidden="true" className="size-4" />}
              <span className="min-w-0 flex-1 truncate">{titleOf(result)}</span>
              <span className="text-[11px] opacity-80">{result.kind === "Page" ? "Page ↗" : result.kind}</span>
            </button>
          );
        })}
        {results.length === 0 && <p className="px-3 py-2.5 text-[13px] text-[#536886]">No results</p>}
      </div>
      <p role="status" className="sr-only">{results.length === 1 ? "1 result" : `${results.length} results`}</p>
    </div>
  );
}
