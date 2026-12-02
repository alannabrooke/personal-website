"use client";

import { Folder, Layers, PanelLeft, Search, SquarePen, Trash2 } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import type { AppProps } from "@/components/desktop/apps";
import { createPersonalNote, updatePersonalNote, usePersonalNotes } from "@/components/desktop/personalNotes";
import { useWindowCommands } from "@/components/desktop/windowCommands";
import { notes } from "@/data/content";
import { cx } from "@/lib/cx";
import { SourceHeading, SourceItem, SourceRail } from "./library/ui";
import { ToolButton, Toolbar } from "./ui";

const folders = ["All Notes", "Portfolio", "On This Browser"] as const;

export function Notes({ payload }: AppProps) {
  const { isMobile } = useDesktopActions();
  const [selected, setSelected] = useState(payload ?? notes[0].id);
  const [desktopList, setDesktopList] = useState(true);
  const [mobileList, setMobileList] = useState(false);
  const [search, setSearch] = useState<string | null>(null);
  const [folder, setFolder] = useState<(typeof folders)[number]>("All Notes");
  const focusNewTitle = useRef(false);
  const focusSearch = useCallback((input: HTMLInputElement | null) => {
    input?.focus();
  }, []);

  const personalNotes = usePersonalNotes();
  const personal = personalNotes.find((n) => n.id === selected && !n.deleted);
  const note = notes.find((n) => n.id === selected) ?? notes[0];
  const listVisible = isMobile ? mobileList : desktopList;
  const setListVisible = isMobile ? setMobileList : setDesktopList;
  const query = search?.trim().toLowerCase();
  const matches = (text: string) => !query || text.toLowerCase().includes(query);
  const visibleNotes = folder === "On This Browser" ? [] : notes.filter((n) => matches(`${n.title} ${n.body.join(" ")}`));
  const visiblePersonal = folder === "Portfolio" ? [] : personalNotes
    .filter((n) => !n.deleted && matches(`${n.title || "Untitled Note"} ${n.body}`))
    .toSorted((a, b) => b.updated - a.updated);

  const toggleList = () => {
    setListVisible(!listVisible);
    if (listVisible) setSearch(null);
  };
  const showSearch = () => {
    setListVisible(true);
    setFolder("All Notes");
    setSearch("");
  };
  const openNote = (id: string) => {
    setSelected(id);
    if (isMobile) {
      setMobileList(false);
      setSearch(null);
    }
  };
  const newNote = () => {
    const id = createPersonalNote();
    focusNewTitle.current = true;
    if (folder === "Portfolio") setFolder("On This Browser");
    setSearch(null);
    openNote(id);
  };

  useWindowCommands("notes", (command) => {
    if (command === "new-note") newNote();
    if (command === "find") showSearch();
    if (command === "sidebar") toggleList();
  });

  const activeId = personal?.id ?? note.id;
  const noteRow = (id: string, title: string, date: string, snippet: string) => (
    <li key={id}>
      <button
        type="button"
        aria-current={id === activeId || undefined}
        onClick={() => openNote(id)}
        className={cx(
          "block w-full rounded-lg px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0a64dc]",
          id === activeId ? "bg-[#fbdf8c]" : "hover:bg-black/5",
        )}
      >
        <span className="block truncate text-[13px] leading-[18px] font-semibold text-[#1d1d1f]">{title}</span>
        <span className="flex gap-1.5 text-[12px] leading-[17px] text-[#6e6a63]">
          <span className="shrink-0 text-[#3a3733]">{date}</span>
          <span className="truncate">{snippet}</span>
        </span>
      </button>
    </li>
  );
  const shortDate = (time: number) => new Date(time).toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "2-digit" });

  return (
    <div className="app-ref @container flex h-full flex-col [--app-accent:#b8860b] [--app-rail:#f2f1ee]">
      <Toolbar inset className="border-b border-[#e3e1dc] bg-[#f6f5f2] pr-3.5">
        <ToolButton
          label={listVisible ? "Hide note list" : "Show note list"}
          pressed={listVisible}
          onClick={toggleList}
        >
          <PanelLeft aria-hidden="true" className="size-[17px]" strokeWidth={1.7} />
        </ToolButton>
        <span className={cx("ml-1 mr-auto min-w-0 truncate border-l border-black/15 pl-3 text-[14px] font-semibold text-[#242329] max-[365px]:hidden", isMobile && "invisible", search !== null && "max-sm:hidden")}>
          Notes
        </span>
        {search !== null && (
          <input
            ref={focusSearch}
            type="search"
            aria-label="Search notes"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setSearch(null);
            }}
            placeholder="Search notes"
            className="ml-auto h-7 w-36 min-w-0 rounded-md border border-black/10 bg-white/80 px-2 text-[13px] text-[#242329] focus-visible:outline-2 focus-visible:outline-[#0a64dc]"
          />
        )}
        {selected === "about" && search === null && (
          <a
            href="/about"
            target="_blank"
            rel="noopener"
            title="Open the About page in a new tab"
            className="flex h-7 shrink-0 items-center rounded-md px-2 text-[12px] font-medium text-black/65 hover:bg-black/[0.06] focus-visible:outline-2 focus-visible:outline-[#0a64dc] max-[420px]:hidden"
          >
            About page ↗
          </a>
        )}
        <ToolButton
          label={search === null ? "Search notes" : "Close search"}
          pressed={search !== null}
          onClick={() => {
            if (search === null) showSearch();
            else setSearch(null);
          }}
        >
          <Search aria-hidden="true" className="size-[17px]" strokeWidth={1.9} />
        </ToolButton>
        {!(isMobile && search !== null) && (
          <>
            <ToolButton label="New Note" onClick={newNote}>
              <SquarePen aria-hidden="true" className="size-[17px]" strokeWidth={1.75} />
            </ToolButton>
            {personal && (
              <ToolButton label="Move Note to Trash" onClick={() => {
                updatePersonalNote(personal.id, { deleted: true });
                setSelected(notes[0].id);
              }}>
                <Trash2 aria-hidden="true" className="size-[17px]" strokeWidth={1.75} />
              </ToolButton>
            )}
          </>
        )}
      </Toolbar>

      <div className="flex min-h-0 flex-1">
        {listVisible && !isMobile && (
          <SourceRail label="Notes folders" className="hidden @min-[720px]:flex @min-[720px]:w-43">
            <SourceHeading>Folders</SourceHeading>
            {folders.map((item) => <SourceItem key={item} icon={item === "All Notes" ? <Layers className="size-4" /> : <Folder className="size-4" />}
              selected={folder === item} onClick={() => setFolder(item)}>{item}</SourceItem>)}
          </SourceRail>
        )}
        {listVisible && (
          <aside
            aria-label="Note list"
            className={cx(
              "shrink-0 overflow-y-auto bg-[#fbfaf8] px-2 py-3",
              isMobile ? "w-full" : "w-[27%] min-w-[190px] max-w-[250px] border-r border-black/10",
            )}
          >
            <label className={cx("mb-3 flex items-center justify-between gap-2 px-2.5 text-xs font-semibold text-[#655542]", !isMobile && "@min-[720px]:hidden")}>
              Folder
              <select className="min-w-0 rounded-md border border-[#e4ded6] bg-white px-2 py-1.5" value={folder} onChange={(event) => setFolder(event.target.value as (typeof folders)[number])}>
                {folders.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            {visibleNotes.length > 0 && (
              <>
                <h2 className="px-2.5 pb-2 text-[11px] font-semibold text-[#8a857d]">Portfolio</h2>
                <ul className="space-y-0.5">{visibleNotes.map((n) => noteRow(n.id, n.title, n.date, n.body[0] ?? ""))}</ul>
              </>
            )}
            {visiblePersonal.length > 0 && (
              <>
                <h2 className="px-2.5 pt-4 pb-2 text-[11px] font-semibold text-[#8a857d]">On This Browser</h2>
                <ul className="space-y-0.5">{visiblePersonal.map((n) => noteRow(n.id, n.title || "New Note", shortDate(n.updated), n.body.trim().split("\n")[0] || "No additional text"))}</ul>
              </>
            )}
            {visibleNotes.length === 0 && visiblePersonal.length === 0 && (
              <p className="px-2.5 py-2 text-[13px] text-[#615854]">{query ? "No matching notes" : "No notes in this folder"}</p>
            )}
          </aside>
        )}

        {(!isMobile || !listVisible) && (personal ? (
          <div className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-[#fdfdfd] px-7 py-5 md:px-8">
            <time className="mb-3 text-[12px] text-[#706c70]" dateTime={new Date(personal.updated).toISOString()}>
              {new Date(personal.updated).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </time>
            <input
              ref={(input) => {
                if (input && focusNewTitle.current) {
                  focusNewTitle.current = false;
                  input.focus();
                }
              }}
              aria-label="Note title"
              value={personal.title}
              onChange={(e) => updatePersonalNote(personal.id, { title: e.target.value })}
              placeholder="Untitled Note"
              className="field-quiet mb-4 w-full bg-transparent text-[26px] leading-tight font-bold tracking-tight text-[#1e1e23]"
            />
            <textarea
              aria-label="Note text"
              value={personal.body}
              onChange={(e) => updatePersonalNote(personal.id, { body: e.target.value })}
              placeholder="Start writing"
              className="field-quiet min-h-24 w-full flex-1 resize-none bg-transparent text-[15px] leading-relaxed text-[#343239]"
            />
          </div>
        ) : (
          <article className="min-w-0 flex-1 select-text overflow-y-auto bg-[#fdfdfd] px-7 py-5 md:px-8 md:py-5">
            <p className="mb-4 text-[12px] text-[#706c70]">{note.date}</p>
            <h1 className="mb-4 text-[28px] leading-tight font-bold tracking-[-0.025em] text-[#1e1e23]">
              {note.title}
            </h1>
            <div className="max-w-[62ch] space-y-4 text-[15px] leading-relaxed text-[#343239]">
              {note.body.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
