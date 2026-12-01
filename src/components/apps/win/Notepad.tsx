"use client";

import { useRef, useState } from "react";
import type { AppProps } from "@/components/desktop/apps";
import { createPersonalNote, updatePersonalNote, usePersonalNotes } from "@/components/desktop/personalNotes";
import { useWindowCommands } from "@/components/desktop/windowCommands";
import { useWindowTitle } from "@/components/desktop/windowTitles";
import { notes } from "@/data/content";
import { useLibraryStorage } from "../library/storage";
import { WIN_SEP, WinApp, WinButton, WinDetails, WinDialog, WinGlyph, WinStatus, WinStatusField, useExitItem, useHelpMenu, type WinMenu } from "./kit";

type Doc = { id: string; name: string; text: string; readOnly: boolean; modified: string };

const settings = { wrap: true, statusBar: true, font: "console" as "console" | "courier" };

/** Notes as Notepad: one plain text file per note, in a row of document tabs. */
export function Notepad({ payload }: AppProps) {
  const personal = usePersonalNotes().filter((note) => !note.deleted).toSorted((a, b) => b.updated - a.updated);
  const [selected, setSelected] = useState(payload ?? notes[0].id);
  const [prefs, setPrefs] = useLibraryStorage("notepad", settings);
  const [dialog, setDialog] = useState<"open" | "find" | "rename" | "delete" | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [findText, setFindText] = useState("");
  const [findMissed, setFindMissed] = useState(false);
  const [caret, setCaret] = useState({ line: 1, column: 1 });
  const area = useRef<HTMLTextAreaElement>(null);

  const docs: Doc[] = [
    ...notes.map((note) => ({
      id: note.id,
      name: `${note.title}.txt`,
      text: `${note.title}\n${"=".repeat(note.title.length)}\n\n${note.body.join("\n\n")}\n`,
      readOnly: true,
      modified: note.date,
    })),
    ...personal.map((note) => ({
      id: note.id,
      name: `${note.title || "Untitled"}.txt`,
      text: note.body,
      readOnly: false,
      modified: new Date(note.updated).toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "2-digit" }),
    })),
  ];
  const doc = docs.find((item) => item.id === selected) ?? docs[0];
  useWindowTitle("notes", `${doc.name.replace(/\.txt$/, "")} - Notepad`);

  const open = (id: string) => {
    setSelected(id);
    setDialog(null);
    setCaret({ line: 1, column: 1 });
  };
  const newFile = () => open(createPersonalNote());
  const trackCaret = () => {
    const element = area.current;
    if (!element) return;
    const before = element.value.slice(0, element.selectionStart).split("\n");
    setCaret({ line: before.length, column: before[before.length - 1].length + 1 });
  };
  const insertDate = () => {
    const element = area.current;
    if (!element || doc.readOnly) return;
    const stamp = new Date().toLocaleString("en-US", { hour: "numeric", minute: "2-digit", month: "numeric", day: "numeric", year: "numeric" });
    const at = element.selectionStart;
    updatePersonalNote(doc.id, { body: doc.text.slice(0, at) + stamp + doc.text.slice(element.selectionEnd) });
  };
  const findNext = () => {
    const element = area.current;
    const query = findText.toLowerCase();
    if (!element || !query) return;
    const text = element.value.toLowerCase();
    let at = text.indexOf(query, element.selectionEnd);
    if (at < 0) at = text.indexOf(query);
    setFindMissed(at < 0);
    if (at < 0) return;
    element.focus();
    element.setSelectionRange(at, at + query.length);
    trackCaret();
  };

  useWindowCommands("notes", (command) => {
    if (command === "new-note") newFile();
    if (command === "find") setDialog("find");
  });

  const exit = useExitItem("notes");
  const help = useHelpMenu("Notepad");
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&New", action: newFile },
        { label: "&Open…", action: () => { setPicked(doc.id); setDialog("open"); } },
        { label: "&Rename…", disabled: doc.readOnly, action: () => setDialog("rename") },
        { label: "&Delete", disabled: doc.readOnly, action: () => setDialog("delete") },
        WIN_SEP,
        ...docs.slice(0, 9).map((item, i) => ({ label: `&${i + 1} ${item.name}`, checked: item.id === doc.id, action: () => open(item.id) })),
        WIN_SEP,
        exit,
      ],
    },
    {
      label: "&Edit",
      items: [
        { label: "Select &All", action: () => { area.current?.focus(); area.current?.select(); } },
        { label: "Time/&Date", disabled: doc.readOnly, action: insertDate },
        WIN_SEP,
        { label: "&Find…", action: () => setDialog("find") },
        { label: "Find &Next", disabled: !findText, action: findNext },
      ],
    },
    {
      label: "F&ormat",
      items: [
        { label: "&Word Wrap", checked: prefs.wrap, action: () => setPrefs({ ...prefs, wrap: !prefs.wrap }) },
        WIN_SEP,
        { label: "&Lucida Console", checked: prefs.font === "console", radio: true, action: () => setPrefs({ ...prefs, font: "console" }) },
        { label: "&Courier New", checked: prefs.font === "courier", radio: true, action: () => setPrefs({ ...prefs, font: "courier" }) },
      ],
    },
    { label: "&View", items: [{ label: "&Status Bar", checked: prefs.statusBar, action: () => setPrefs({ ...prefs, statusBar: !prefs.statusBar }) }] },
    help,
  ];

  return (
    <WinApp
      menus={menus}
      className="flex-col"
      status={prefs.statusBar && (
        <WinStatus>
          <WinStatusField grow>{doc.readOnly ? "Read-only. Choose File, New to write your own note." : "Saved in this browser as you type."}</WinStatusField>
          <WinStatusField width={110}>Ln {caret.line}, Col {caret.column}</WinStatusField>
        </WinStatus>
      )}
    >
      <div role="tablist" aria-label="Open documents" className="notepad-tabs">
        {docs.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={item.id === doc.id} title={item.name} onClick={() => open(item.id)}>
            <WinGlyph name="document" />
            <span>{item.name}</span>
          </button>
        ))}
        <button type="button" className="notepad-tab-new" aria-label="New document" title="New" onClick={newFile}><WinGlyph name="plus" size={8} /></button>
      </div>
      <div className="win-sunken flex min-h-0 flex-1">
        <textarea
          key={doc.id}
          ref={area}
          aria-label={doc.name}
          value={doc.text}
          readOnly={doc.readOnly}
          wrap={prefs.wrap ? "soft" : "off"}
          spellCheck={false}
          onChange={(event) => updatePersonalNote(doc.id, { body: event.target.value })}
          onSelect={trackCaret}
          onKeyUp={trackCaret}
          onClick={trackCaret}
          className="win-plain notepad-text"
          data-font={prefs.font}
        />
      </div>

      {dialog === "open" && (
        <WinDialog
          title="Open"
          width={380}
          onClose={() => setDialog(null)}
          buttons={<>
            <WinButton primary disabled={!picked} onClick={() => picked && open(picked)}>Open</WinButton>
            <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
          </>}
        >
          <p className="mb-2">Look in: <b>My Documents</b></p>
          <div className="flex h-44">
            <WinDetails
              label="Text documents"
              rows={docs}
              rowKey={(row) => row.id}
              selected={picked}
              onSelect={setPicked}
              onOpen={open}
              columns={[
                { id: "name", label: "Name", cell: (row) => <span className="flex items-center gap-1"><WinGlyph name="document" />{row.name}</span> },
                { id: "type", label: "Type", width: 96, cell: () => "Text Document" },
                { id: "modified", label: "Modified", width: 70, cell: (row) => row.modified },
              ]}
            />
          </div>
        </WinDialog>
      )}
      {dialog === "find" && (
        <WinDialog
          title="Find"
          width={330}
          onClose={() => setDialog(null)}
          buttons={<>
            <WinButton primary disabled={!findText} onClick={findNext}>Find Next</WinButton>
            <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
          </>}
        >
          <form className="flex items-center gap-2" onSubmit={(event) => { event.preventDefault(); findNext(); }}>
            <label htmlFor="notepad-find">Find what:</label>
            <input id="notepad-find" ref={(input) => input?.focus()} className="min-w-0 flex-1 px-1" value={findText} onChange={(event) => { setFindText(event.target.value); setFindMissed(false); }} />
          </form>
          {findMissed && <p role="status" className="mt-2">Cannot find &quot;{findText}&quot;</p>}
        </WinDialog>
      )}
      {dialog === "rename" && !doc.readOnly && (
        <WinDialog title="Rename" width={300} onClose={() => setDialog(null)} buttons={<WinButton primary onClick={() => setDialog(null)}>OK</WinButton>}>
          <label className="grid gap-1">
            File name:
            <input
              ref={(input) => input?.focus()}
              className="px-1"
              value={personal.find((note) => note.id === doc.id)?.title ?? ""}
              placeholder="Untitled"
              onChange={(event) => updatePersonalNote(doc.id, { title: event.target.value })}
              onKeyDown={(event) => { if (event.key === "Enter") setDialog(null); }}
            />
          </label>
        </WinDialog>
      )}
      {dialog === "delete" && !doc.readOnly && (
        <WinDialog
          title="Confirm File Delete"
          icon="question"
          width={340}
          onClose={() => setDialog(null)}
          buttons={<>
            <WinButton primary onClick={() => { updatePersonalNote(doc.id, { deleted: true }); open(notes[0].id); }}>Yes</WinButton>
            <WinButton onClick={() => setDialog(null)}>No</WinButton>
          </>}
        >
          Are you sure you want to send &apos;{doc.name}&apos; to the Recycle Bin?
        </WinDialog>
      )}
    </WinApp>
  );
}
