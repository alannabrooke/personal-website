"use client";

/**
 * The Windows programs for the productivity apps: MSN Messenger, Address Book,
 * Outlook Calendar and Tasks, Paint and WordPad. State is shared with the Mac
 * versions through ../library/productivity-data.
 */

import "@/styles/win98/productivity.css";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import { useWindowTitle } from "@/components/desktop/windowTitles";
import { cx } from "@/lib/cx";
import {
  BOARD, addDays, blankAppointment, blankContact, calendarViews, clock, emoticons, fontFaces, fontSizes, fromKey, hostThread, layoutDay,
  listOf, matchContacts, monthGrid, ownerContact, ownerLinks, reminderLists, saveCalendarFile, saveTaskList, saveTranscript, saveVCard,
  textColors, timeLabel, timeOf, useBoard, useCalendar, useContacts, useMessages, useReminders, useRichDocument,
  type Appointment, type CalendarView, type Contact, type Reminder, type Stroke,
} from "../library/productivity-data";
import { dayKey } from "../library/shared";
import { useLibraryStorage } from "../library/storage";
import { downloadFile } from "../library/ui";
import { WIN_SEP, WinApp, WinButton, WinCheck, WinDetails, WinDialog, WinGlyph, WinStatus, WinStatusField, WinTabs, WinTool, WinToolbar, WinToolSep, useExitItem, useHelpMenu, type WinMenu } from "./kit";

/** A local 16x16 pixel picture, for the ones the kit does not have. */
function Pic({ children, size = 16 }: { children: ReactNode; size?: number }) {
  return <svg aria-hidden="true" viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" className="win-glyph">{children}</svg>;
}

const longDate = (date: Date) => date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "2-digit", year: "numeric" });
/** Buttons in toolbars must not take the caret out of a document. */
const keepFocus = (event: { preventDefault: () => void }) => event.preventDefault();

/* --- MSN Messenger ---------------------------------------------------------- */

const messengerPrefs = { status: "Online", list: true, times: true, size: 11, font: "", color: "#000000", statusBar: true };
const statuses = ["Online", "Busy", "Be Right Back", "Away", "Appear Offline"];
const chatFonts = ["Arial", "Comic Sans MS", "Courier New", "Times New Roman", "Verdana"];
const chatColors = ["#000000", "#000080", "#008000", "#800000", "#800080", "#ff0000", "#ff6600", "#008080"];
const textSizes: [string, number][] = [["&Smaller", 10], ["&Medium", 11], ["&Larger", 13], ["Lar&gest", 16]];

/** The little Messenger person: green when online, red when not. */
function Buddy({ online }: { online: boolean }) {
  const [fill, edge] = online ? ["#39c839", "#0b5c0b"] : ["#e2493d", "#7a1410"];
  return (
    <Pic>
      <rect x="5.5" y="1.5" width="5" height="5" fill={fill} stroke={edge} />
      <path d="M2.5 14.5v-4h2v-2h7v2h2v4z" fill={fill} stroke={edge} />
    </Pic>
  );
}

export function Messenger() {
  const { openApp } = useDesktopActions();
  const chat = useMessages();
  const [prefs, setPrefs] = useLibraryStorage("messenger", messengerPrefs);
  const [active, setActive] = useState(hostThread);
  const [pane, setPane] = useState<"list" | "chat">("list");
  const [draft, setDraft] = useState("");
  const [dialog, setDialog] = useState<"add" | "clear" | "remove" | null>(null);
  const [newName, setNewName] = useState("");
  const [closed, setClosed] = useState<string[]>([]);
  const [nudge, setNudge] = useState({ name: "", at: -1, shake: 0 });
  const [smileys, setSmileys] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const history = useRef<HTMLDivElement>(null);

  const name = chat.names.includes(active) ? active : hostThread;
  const messages = chat.thread(name);
  const online = chat.isOnline(name);
  const last = messages.at(-1);
  const nudged = nudge.name === name && nudge.at === messages.length;
  useWindowTitle("messages", `${name} - Messenger`);

  // Keep the newest line of the conversation in view.
  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight;
  }, [name, messages.length, chat.typing, nudged]);

  const openChat = (who: string) => {
    setActive(who);
    setPane("chat");
    requestAnimationFrame(() => input.current?.focus());
  };
  const send = () => {
    chat.send(name, draft);
    setDraft("");
    input.current?.focus();
  };
  const addContact = () => {
    const added = chat.add(newName);
    if (!added) return;
    setNewName("");
    setDialog(null);
    openChat(added);
  };
  const groups = [
    { label: "Online", names: chat.names.filter(chat.isOnline) },
    { label: "Not Online", names: chat.names.filter((who) => !chat.isOnline(who)) },
  ];

  const exit = useExitItem("messages", "&Close");
  const help = useHelpMenu("Messenger");
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        ...statuses.map((status, i) => ({ label: i ? status : "&Online", radio: true, checked: prefs.status === status, action: () => setPrefs({ ...prefs, status }) })),
        WIN_SEP,
        { label: "&Add a Contact…", action: () => setDialog("add") },
        { label: "&Delete Contact…", disabled: !chat.canRemove(name), action: () => setDialog("remove") },
        WIN_SEP,
        { label: "&Save Conversation As…", disabled: !messages.length, action: () => saveTranscript(name, messages) },
        { label: "C&lear Conversation…", disabled: !messages.length, action: () => setDialog("clear") },
        WIN_SEP,
        exit,
      ],
    },
    {
      label: "&View",
      items: [
        { label: "&Contact List", checked: prefs.list, action: () => setPrefs({ ...prefs, list: !prefs.list }) },
        { label: "&Timestamps", checked: prefs.times, action: () => setPrefs({ ...prefs, times: !prefs.times }) },
        { label: "Status &Bar", checked: prefs.statusBar, action: () => setPrefs({ ...prefs, statusBar: !prefs.statusBar }) },
        WIN_SEP,
        ...textSizes.map(([label, size]) => ({ label, radio: true, checked: prefs.size === size, action: () => setPrefs({ ...prefs, size }) })),
      ],
    },
    {
      label: "&Tools",
      items: [
        { label: "Send an &Instant Message", action: () => openChat(name) },
        { label: "Send a &Nudge", action: () => setNudge({ name, at: messages.length, shake: nudge.shake + 1 }) },
        WIN_SEP,
        { label: "Send &E-mail…", action: () => openApp("mail") },
        { label: "&Address Book", action: () => openApp("contacts") },
      ],
    },
    help,
  ];

  return (
    <WinApp
      menus={menus}
      face
      status={prefs.statusBar && (
        <WinStatus>
          <WinStatusField grow>
            {chat.typing && online ? `${name} is typing a message.`
              : last ? `Last message ${last.from ? "received" : "sent"} at ${clock(last.time)} on ${new Date(last.time).toLocaleDateString("en-US")}.`
              : "No messages yet."}
          </WinStatusField>
        </WinStatus>
      )}
    >
      <div className="msn" data-pane={prefs.list ? pane : "chat"}>
        {prefs.list && (
          <aside className="msn-list" aria-label="Contact list">
            <div className="msn-brand">
              <Pic size={24}>
                <rect x="3.5" y="1.5" width="4" height="4" fill="#39c839" stroke="#0b5c0b" />
                <path d="M1.500 12.500v-4h2v-2h4v2h2v4z" fill="#39c839" stroke="#0b5c0b" />
                <rect x="9.5" y="4.5" width="4" height="4" fill="#3d8bff" stroke="#0a2a7a" />
                <path d="M7.500 14.500v-3h2v-2h4v2h1v3z" fill="#3d8bff" stroke="#0a2a7a" />
              </Pic>
              <span>Messenger</span>
            </div>
            <label className="msn-me">
              <Buddy online={prefs.status !== "Appear Offline"} />
              <span>My Status:</span>
              <select value={prefs.status} onChange={(event) => setPrefs({ ...prefs, status: event.target.value })}>
                {statuses.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
            <div className="win-sunken msn-buddies">
              {groups.map((group) => {
                const open = !closed.includes(group.label);
                return (
                  <div key={group.label}>
                    <button
                      type="button"
                      className="msn-group"
                      aria-expanded={open}
                      onClick={() => setClosed(open ? [...closed, group.label] : closed.filter((label) => label !== group.label))}
                    >
                      <span aria-hidden="true" className="msn-twist">{open ? "-" : "+"}</span>
                      {group.label} ({group.names.length})
                    </button>
                    {open && group.names.map((who) => (
                      <button key={who} type="button" className="msn-buddy" aria-pressed={who === name} onClick={() => openChat(who)}>
                        <Buddy online={chat.isOnline(who)} />
                        <span>{who}</span>
                        {chat.isOnline(who) && <i>(Auto reply)</i>}
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
            <div className="msn-want">
              <b>I want to...</b>
              <button type="button" onClick={() => setDialog("add")}><WinGlyph name="plus" size={8} />Add a Contact</button>
              <button type="button" onClick={() => openChat(name)}><WinGlyph name="send" size={12} />Send an Instant Message</button>
              <button type="button" onClick={() => openApp("mail")}><WinGlyph name="mail" size={12} />Send E-mail</button>
            </div>
          </aside>
        )}

        <section key={nudge.shake} className={cx("msn-chat", nudged && "msn-shake")} aria-label={`Conversation with ${name}`}>
          <div className="msn-to">
            {prefs.list && <button type="button" className="msn-back" onClick={() => setPane("list")}><WinGlyph name="back" size={12} />Contacts</button>}
            <Buddy online={online} />
            <span>To: <b>{name}</b>{online ? "" : " (Not Online)"}</span>
          </div>
          <div ref={history} className="win-sunken msn-history" role="log" aria-live="polite" style={{ fontSize: prefs.size }}>
            <p className="msn-notice">
              {online
                ? `${name} answers with automatic replies. For a real answer, choose Tools, Send E-mail.`
                : `${name} is not online. What you write is kept here as your own notes, in this browser.`}
            </p>
            {messages.map((message) => (
              <div key={message.id} className="msn-line">
                <p className="msn-who">{message.from ? name : "You"}{prefs.times && ` (${clock(message.time)})`} {message.from ? "says" : "say"}:</p>
                <p className="msn-text" style={message.from ? undefined : { fontFamily: prefs.font || undefined, color: prefs.color }}>{message.text}</p>
              </div>
            ))}
            {nudged && <p className="msn-nudge">You have just sent a nudge.</p>}
            {chat.typing && online && <p className="msn-notice">{name} is typing a message.</p>}
          </div>
          <div className="msn-format" role="toolbar" aria-label="Message format">
            <select aria-label="Font" value={prefs.font} onChange={(event) => setPrefs({ ...prefs, font: event.target.value })}>
              <option value="">MS Sans Serif</option>
              {chatFonts.map((font) => <option key={font}>{font}</option>)}
            </select>
            <span className="msn-swatches" role="group" aria-label="Text colour">
              {chatColors.map((color) => (
                <button key={color} type="button" aria-label={`Text colour ${color}`} aria-pressed={prefs.color === color} style={{ background: color }} onClick={() => setPrefs({ ...prefs, color })} />
              ))}
            </span>
            <WinToolSep />
            <WinTool label="Emoticons" side pressed={smileys} icon={<span aria-hidden="true" className="msn-smiley">🙂</span>} onClick={() => setSmileys(!smileys)} />
            <WinTool label="Nudge" side icon={<WinGlyph name="phone" />} onClick={() => setNudge({ name, at: messages.length, shake: nudge.shake + 1 })} />
          </div>
          {smileys && (
            <div className="msn-emoticons" role="group" aria-label="Emoticons">
              {emoticons.map((face) => (
                <button key={face} type="button" aria-label={`Insert ${face}`} onClick={() => { setDraft(draft + face); input.current?.focus(); }}>{face}</button>
              ))}
            </div>
          )}
          <form className="msn-entry" onSubmit={(event) => { event.preventDefault(); send(); }}>
            <textarea
              ref={input}
              aria-label={`Message to ${name}`}
              value={draft}
              style={{ fontFamily: prefs.font || undefined, color: prefs.color }}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.shiftKey) return;
                event.preventDefault();
                send();
              }}
            />
            <WinButton primary type="submit" disabled={!draft.trim()}>Send</WinButton>
          </form>
        </section>
      </div>

      {dialog === "add" && (
        <WinDialog title="Add a Contact" width={300} onClose={() => setDialog(null)} buttons={<>
          <WinButton primary disabled={!newName.trim()} onClick={addContact}>OK</WinButton>
          <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
        </>}>
          <form className="grid gap-1" onSubmit={(event) => { event.preventDefault(); addContact(); }}>
            <label htmlFor="msn-new">Name for the new conversation:</label>
            <input id="msn-new" autoFocus className="px-1" maxLength={40} value={newName} onChange={(event) => setNewName(event.target.value)} />
            <p className="mt-2">New contacts are not online. Their conversations work as notes to yourself.</p>
          </form>
        </WinDialog>
      )}
      {dialog === "clear" && (
        <WinDialog title="Messenger" icon="question" width={320} onClose={() => setDialog(null)} buttons={<>
          <WinButton primary onClick={() => { chat.clear(name); setDialog(null); }}>Yes</WinButton>
          <WinButton onClick={() => setDialog(null)}>No</WinButton>
        </>}>
          Are you sure you want to clear the conversation with {name}?
        </WinDialog>
      )}
      {dialog === "remove" && (
        <WinDialog title="Messenger" icon="warning" width={320} onClose={() => setDialog(null)} buttons={<>
          <WinButton primary onClick={() => { chat.remove(name); setActive(hostThread); setPane("list"); setDialog(null); }}>Yes</WinButton>
          <WinButton onClick={() => setDialog(null)}>No</WinButton>
        </>}>
          Are you sure you want to delete {name} from your contact list? The conversation is deleted too.
        </WinDialog>
      )}
    </WinApp>
  );
}

/* --- Address Book ----------------------------------------------------------- */

const addressPrefs = { toolbar: true, statusBar: true, sort: "name" as "name" | "email" | "phone", descending: false };
const propertyTabs = [
  { id: "summary", label: "Summary" },
  { id: "name", label: "Name" },
  { id: "business", label: "Business" },
  { id: "notes", label: "Other" },
] as const;
type PropertyTab = (typeof propertyTabs)[number]["id"];

export function AddressBook() {
  const { openApp } = useDesktopActions();
  const book = useContacts();
  const [prefs, setPrefs] = useLibraryStorage("addressbook", addressPrefs);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(ownerContact.id);
  const [draft, setDraft] = useState<Contact | null>(null);
  const [tab, setTab] = useState<PropertyTab>("name");
  const [confirm, setConfirm] = useState(false);
  const search = useRef<HTMLInputElement>(null);

  const rows = matchContacts(book.contacts, query).toSorted((a, b) => a[prefs.sort].localeCompare(b[prefs.sort]) * (prefs.descending ? -1 : 1));
  const contact = book.contacts.find((entry) => entry.id === selected);
  const locked = !contact || contact.id === ownerContact.id;
  const readOnly = draft?.id === ownerContact.id;

  const newContact = () => { setTab("name"); setDraft(blankContact); };
  const properties = (id = selected) => {
    const entry = book.contacts.find((item) => item.id === id);
    if (!entry) return;
    setSelected(entry.id);
    setTab("summary");
    setDraft(entry);
  };
  const save = () => {
    if (!draft) return;
    if (!readOnly && draft.name.trim()) setSelected(book.save(draft));
    setDraft(null);
  };
  const set = (key: keyof Contact) => (event: { target: { value: string } }) => draft && setDraft({ ...draft, [key]: event.target.value });

  const exit = useExitItem("contacts");
  const help = useHelpMenu("Address Book");
  const sortItem = (label: string, sort: typeof prefs.sort) => ({ label, radio: true, checked: prefs.sort === sort, action: () => setPrefs({ ...prefs, sort }) });
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&New Contact…", action: newContact },
        { label: "P&roperties", disabled: !contact, action: () => properties() },
        { label: "&Delete", disabled: locked, action: () => setConfirm(true) },
        WIN_SEP,
        { label: "&Export Business Card (vCard)…", disabled: !contact, action: () => contact && saveVCard(contact) },
        WIN_SEP,
        exit,
      ],
    },
    {
      label: "&Edit",
      items: [
        { label: "&Copy", disabled: !contact, action: () => contact && navigator.clipboard?.writeText([contact.name, contact.email, contact.phone].filter(Boolean).join("\n")) },
        WIN_SEP,
        { label: "&Find People…", action: () => search.current?.focus() },
      ],
    },
    {
      label: "&View",
      items: [
        { label: "&Toolbar", checked: prefs.toolbar, action: () => setPrefs({ ...prefs, toolbar: !prefs.toolbar }) },
        { label: "Status &Bar", checked: prefs.statusBar, action: () => setPrefs({ ...prefs, statusBar: !prefs.statusBar }) },
        WIN_SEP,
        sortItem("Sort by &Name", "name"),
        sortItem("Sort by &E-Mail Address", "email"),
        sortItem("Sort by &Phone", "phone"),
        WIN_SEP,
        { label: "&Ascending", radio: true, checked: !prefs.descending, action: () => setPrefs({ ...prefs, descending: false }) },
        { label: "&Descending", radio: true, checked: prefs.descending, action: () => setPrefs({ ...prefs, descending: true }) },
      ],
    },
    {
      label: "&Tools",
      items: [
        { label: "Send &Mail", action: () => openApp("mail") },
        { label: "Send &Instant Message", action: () => openApp("messages") },
      ],
    },
    help,
  ];

  return (
    <WinApp
      menus={menus}
      face
      className="flex-col"
      toolbar={prefs.toolbar && (
        <WinToolbar label="Address Book">
          <WinTool text icon="person" label="New" onClick={newContact} />
          <WinTool text icon="properties" label="Properties" disabled={!contact} onClick={() => properties()} />
          <WinTool text icon="delete" label="Delete" disabled={locked} onClick={() => setConfirm(true)} />
          <WinToolSep />
          <WinTool text icon="search" label="Find People" onClick={() => search.current?.focus()} />
          <WinTool text icon="mail" label="Send Mail" onClick={() => openApp("mail")} />
        </WinToolbar>
      )}
      status={prefs.statusBar && <WinStatus><WinStatusField grow>{rows.length} {rows.length === 1 ? "item" : "items"}</WinStatusField></WinStatus>}
    >
      <label className="wab-find">
        <span>Type name or select from list:</span>
        <input ref={search} type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <div
        className="wab-list"
        onKeyDown={(event) => {
          if (event.key === "Delete" && !locked) setConfirm(true);
        }}
      >
        <WinDetails
          label="Contacts"
          rows={rows}
          rowKey={(row) => row.id}
          selected={selected}
          onSelect={setSelected}
          onOpen={properties}
          empty={query ? "No entries match what you typed." : "There are no entries in this Address Book."}
          columns={[
            { id: "name", label: "Name", cell: (row) => <span className="flex items-center gap-1"><WinGlyph name="person" />{row.name}</span> },
            { id: "email", label: "E-Mail Address", width: "32%", cell: (row) => row.email },
            { id: "phone", label: "Business Phone", width: "24%", cell: (row) => row.phone },
          ]}
        />
      </div>

      {draft && (
        <WinDialog
          title={draft.id ? `${draft.name} Properties` : "Properties"}
          width={380}
          onClose={() => setDraft(null)}
          buttons={<>
            <WinButton primary disabled={!readOnly && !draft.name.trim()} onClick={save}>OK</WinButton>
            <WinButton onClick={() => setDraft(null)}>Cancel</WinButton>
          </>}
        >
          <form onSubmit={(event) => { event.preventDefault(); save(); }}>
            <WinTabs tabs={draft.id ? propertyTabs : propertyTabs.slice(1)} value={tab} onChange={setTab} className="wab-tabs">
              {tab === "summary" && (
                <div className="wab-summary">
                  <p className="flex items-center gap-2"><WinGlyph name="person" size={32} />Summary of information about this contact</p>
                  <dl>
                    <dt>Name:</dt><dd>{draft.name}</dd>
                    <dt>E-Mail Address:</dt><dd>{draft.email}</dd>
                    <dt>Business Phone:</dt><dd>{draft.phone}</dd>
                    <dt>Company:</dt><dd>{draft.company}</dd>
                    {readOnly && <><dt>Web Pages:</dt><dd>{ownerLinks.map((link) => <a key={link.href} className="win-link mr-2" href={link.href} target="_blank" rel="noreferrer">{link.label}</a>)}</dd></>}
                  </dl>
                </div>
              )}
              {tab === "name" && (
                <div className="wab-form">
                  <p className="flex items-center gap-2"><WinGlyph name="person" size={32} />Enter name and e-mail information about this contact here.</p>
                  <label>Display:<input autoFocus={!draft.id} value={draft.name} readOnly={readOnly} onChange={set("name")} /></label>
                  <label>E-Mail Address:<input type="email" value={draft.email} readOnly={readOnly} onChange={set("email")} /></label>
                </div>
              )}
              {tab === "business" && (
                <div className="wab-form">
                  <p className="flex items-center gap-2"><WinGlyph name="computer" size={32} />Enter business-related information about this contact here.</p>
                  <label>Company:<input value={draft.company ?? ""} readOnly={readOnly} onChange={set("company")} /></label>
                  <label>Phone:<input type="tel" value={draft.phone} readOnly={readOnly} onChange={set("phone")} /></label>
                </div>
              )}
              {tab === "notes" && (
                <div className="wab-form">
                  <label className="wab-notes">Notes:<textarea rows={6} value={draft.notes ?? ""} readOnly={readOnly} onChange={set("notes")} /></label>
                </div>
              )}
              {readOnly && <p className="mt-2">This entry belongs to the site and cannot be changed.</p>}
            </WinTabs>
            <button type="submit" hidden />
          </form>
        </WinDialog>
      )}
      {confirm && contact && (
        <WinDialog title="Address Book" icon="warning" width={320} onClose={() => setConfirm(false)} buttons={<>
          <WinButton primary onClick={() => { book.remove(contact.id); setSelected(null); setConfirm(false); }}>Yes</WinButton>
          <WinButton onClick={() => setConfirm(false)}>No</WinButton>
        </>}>
          Are you sure you want to delete {contact.name}?
        </WinDialog>
      )}
    </WinApp>
  );
}

/* --- Outlook: Calendar and Tasks -------------------------------------------- */

type Cal = ReturnType<typeof useCalendar>;
type Tasks = ReturnType<typeof useReminders>;
type ApptActions = { picked: string | null; pick: (id: string) => void; edit: (event: Appointment) => void; remove: (id: string) => void; create: (date: Date, time?: string) => void };

/** Half an hour of the day view, in pixels. */
const ROW = 20;
const shortTime = (time: string) => timeLabel(time).replace(" ", "").toLowerCase();
const scrollToMorning = (node: HTMLDivElement | null) => {
  if (!node || node.dataset.ready) return;
  node.dataset.ready = "1";
  node.scrollTop = 7 * 2 * ROW;
};

const viewPics: Record<CalendarView, ReactNode> = {
  Day: <Pic><rect x="1.5" y="1.5" width="13" height="13" fill="#fff" stroke="#000" /><rect x="2" y="2" width="12" height="3" fill="#000080" /><rect x="7" y="7" width="2" height="6" /><rect x="6" y="8" width="1" height="1" /></Pic>,
  Week: <Pic><rect x="1.5" y="1.5" width="13" height="13" fill="#fff" stroke="#000" /><rect x="2" y="2" width="12" height="3" fill="#000080" /><path d="M8 5v9M2 8h12M2 11h12" stroke="#808080" fill="none" /></Pic>,
  Month: <Pic><rect x="1.5" y="1.5" width="13" height="13" fill="#fff" stroke="#000" /><rect x="2" y="2" width="12" height="3" fill="#000080" /><path d="M5 5v9M8 5v9M11 5v9M2 7h12M2 9h12M2 11h12M2 13h12" stroke="#808080" fill="none" /></Pic>,
};
const taskPic = <Pic><rect x="2.5" y="2.5" width="11" height="12" fill="#fff" stroke="#000" /><rect x="5" y="1" width="6" height="3" fill="#808080" /><path d="M5 9l2 2 4-5" fill="none" stroke="#d92626" strokeWidth="1.6" /></Pic>;

/** The dark banner Outlook shows above every folder. */
function OutlookBanner({ icon, title, detail }: { icon: ReactNode; title: string; detail?: string }) {
  return (
    <div className="olk-banner">
      {icon}
      <b>{title}</b>
      <span>{detail}</span>
    </div>
  );
}

/** One appointment. The first click selects it, the second opens it. */
function Appt({ event, acts, style, block }: { event: Appointment; acts: ApptActions; style?: CSSProperties; block?: boolean }) {
  const picked = acts.picked === event.id;
  return (
    <button
      type="button"
      className={block ? "olk-appt olk-appt-block" : "olk-appt"}
      style={style}
      aria-pressed={picked}
      title={[event.title, event.where, event.notes].filter(Boolean).join("\n")}
      onClick={(click) => {
        click.stopPropagation();
        if (picked) acts.edit(event);
        else acts.pick(event.id);
      }}
      onKeyDown={(key) => {
        if (key.key === "Delete") acts.remove(event.id);
      }}
    >
      {event.time && !block && <span className="olk-appt-time">{shortTime(event.time)}</span>}
      <span>{event.title}{event.where && ` (${event.where})`}</span>
    </button>
  );
}

function OutlookDay({ cal, acts }: { cal: Cal; acts: ApptActions }) {
  const [slot, setSlot] = useState<number | null>(null);
  const events = cal.on(cal.selected);
  return (
    <div className="olk-day">
      <div className="olk-head" data-today={cal.isToday(cal.selected)}>{cal.selected.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "2-digit" })}</div>
      <div className="olk-allday">
        {events.filter((event) => !event.time).map((event) => <Appt key={event.id} event={event} acts={acts} />)}
      </div>
      <div ref={scrollToMorning} className="olk-day-scroll">
        <div className="olk-day-grid" style={{ height: 48 * ROW }}>
          {Array.from({ length: 48 }, (_, i) => (
            <div key={i} className="olk-slot-row" data-half={i % 2 === 1}>
              <span className="olk-hour">{i % 2 === 0 && <>{(i / 2) % 12 || 12}<sup>{i === 0 ? "am" : i === 24 ? "pm" : "00"}</sup></>}</span>
              <button
                type="button"
                className="olk-slot"
                data-work={i >= 16 && i < 34}
                aria-pressed={slot === i}
                aria-label={`${timeLabel(timeOf(i / 2))}. Press twice for a new appointment.`}
                onClick={() => slot === i ? acts.create(cal.selected, timeOf(i / 2)) : setSlot(i)}
              />
            </div>
          ))}
          {layoutDay(events).map(({ event, start, end, lane, lanes }) => (
            <Appt
              key={event.id}
              block
              event={event}
              acts={acts}
              style={{ top: start * 2 * ROW, height: (end - start) * 2 * ROW, left: `calc(52px + (100% - 62px) * ${lane / lanes})`, width: `calc((100% - 62px) / ${lanes})` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Outlook's week: Monday to Friday in tall boxes, the weekend sharing the last one. */
function OutlookWeek({ cal, acts }: { cal: Cal; acts: ApptActions }) {
  const monday = addDays(cal.selected, -((cal.selected.getDay() + 6) % 7));
  return (
    <div className="olk-week">
      {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((date) => (
        <section key={dayKey(date)} className="olk-box" data-selected={cal.isSelected(date)} onClick={() => cal.select(date)}>
          <button
            type="button"
            className="olk-head"
            data-today={cal.isToday(date)}
            aria-pressed={cal.isSelected(date)}
            onClick={(click) => {
              click.stopPropagation();
              if (cal.isSelected(date)) acts.create(date);
              else cal.select(date);
            }}
          >
            {date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "2-digit" })}
          </button>
          <div className="olk-box-list">{cal.on(date).map((event) => <Appt key={event.id} event={event} acts={acts} />)}</div>
        </section>
      ))}
    </div>
  );
}

function OutlookMonth({ cal, acts }: { cal: Cal; acts: ApptActions }) {
  return (
    <div className="olk-month">
      <div className="olk-month-head">
        {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((day) => <span key={day}><i>{day.slice(0, 3)}</i><b>{day}</b></span>)}
      </div>
      <div className="olk-month-grid">
        {monthGrid(cal.month).map((date) => {
          const events = cal.on(date);
          return (
            <div key={dayKey(date)} className="olk-cell" data-shade={date.getMonth() % 2 !== cal.month.getMonth() % 2} data-selected={cal.isSelected(date)} onClick={() => cal.select(date)}>
              <button
                type="button"
                className="olk-cell-day"
                data-today={cal.isToday(date)}
                aria-pressed={cal.isSelected(date)}
                aria-label={longDate(date)}
                onClick={(click) => {
                  click.stopPropagation();
                  if (cal.isSelected(date)) acts.create(date);
                  else cal.select(date);
                }}
              >
                {date.getDate() === 1 && <><i>{date.toLocaleDateString("en-US", { month: "short" })}</i><b>{date.toLocaleDateString("en-US", { month: "long" })}</b> </>}{date.getDate()}
              </button>
              {events.slice(0, 2).map((event) => <Appt key={event.id} event={event} acts={acts} />)}
              {events.length > 2 && (
                <button type="button" className="olk-more" aria-label={`${events.length - 2} more on ${longDate(date)}`} onClick={() => { cal.select(date); cal.setView("Day"); }}>
                  <WinGlyph name="chevronDown" size={8} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The small month at the top right of the Outlook calendar. */
function DateNavigator({ cal }: { cal: Cal }) {
  const busy = new Set(cal.events.map((event) => event.date));
  const step = (offset: number) => cal.select(new Date(cal.month.getFullYear(), cal.month.getMonth() + offset, 1));
  return (
    <div className="olk-nav">
      <div className="olk-nav-head">
        <button type="button" aria-label="Previous month" onClick={() => step(-1)}><Pic size={8}><path d="M11 2v12L4 8z" /></Pic></button>
        <span>{cal.month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</span>
        <button type="button" aria-label="Next month" onClick={() => step(1)}><Pic size={8}><path d="M5 2v12l7-6z" /></Pic></button>
      </div>
      <div className="olk-nav-grid">
        {["S", "M", "T", "W", "T", "F", "S"].map((day, i) => <span key={i}>{day}</span>)}
        {monthGrid(cal.month).map((date) => (
          <button
            key={dayKey(date)}
            type="button"
            data-out={date.getMonth() !== cal.month.getMonth()}
            data-busy={busy.has(dayKey(date))}
            data-today={cal.isToday(date)}
            aria-pressed={cal.isSelected(date)}
            aria-label={longDate(date)}
            onClick={() => cal.select(date)}
          >
            {date.getDate()}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Outlook's TaskPad: the open tasks, beside the calendar. */
function TaskPad({ tasks, onOpen }: { tasks: Tasks; onOpen: () => void }) {
  const [draft, setDraft] = useState("");
  return (
    <div className="olk-taskpad win-sunken">
      <button type="button" className="olk-taskpad-head" title="Open Tasks" onClick={onOpen}>{taskPic}<span>TaskPad</span></button>
      <form onSubmit={(event) => { event.preventDefault(); tasks.add(draft); setDraft(""); }}>
        <input className="win-plain" aria-label="New task" placeholder="Click here to add a new Task" value={draft} onChange={(event) => setDraft(event.target.value)} />
      </form>
      <ul>
        {tasks.smart.All.map((item) => (
          <li key={item.id} data-overdue={tasks.isOverdue(item)}>
            <WinCheck label={item.title} checked={false} onChange={() => tasks.update(item.id, { done: true })} />
          </li>
        ))}
        {!tasks.smart.All.length && <li className="olk-taskpad-empty">There are no items to show in this view.</li>}
      </ul>
    </div>
  );
}

function AppointmentDialog({ draft, setDraft, onSave, onDelete, onClose }: {
  draft: Appointment;
  setDraft: (draft: Appointment) => void;
  onSave: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const set = (key: keyof Appointment) => (event: { target: { value: string } }) => setDraft({ ...draft, [key]: event.target.value });
  return (
    <WinDialog
      title={`${draft.title.trim() || "Untitled"} - Appointment`}
      width={400}
      onClose={onClose}
      buttons={<>
        <WinButton primary disabled={!draft.date} onClick={onSave}>Save and Close</WinButton>
        {draft.id && <WinButton onClick={onDelete}>Delete</WinButton>}
        <WinButton onClick={onClose}>Cancel</WinButton>
      </>}
    >
      <form className="olk-form" onSubmit={(event) => { event.preventDefault(); if (draft.date) onSave(); }}>
        <label>Subject:<input autoFocus value={draft.title} onChange={set("title")} /></label>
        <label>Location:<input value={draft.where ?? ""} onChange={set("where")} /></label>
        <hr className="win-etch" />
        <label>Start time:
          <span>
            <input type="date" aria-label="Date" required value={draft.date} onChange={set("date")} />
            {draft.time && <input type="time" aria-label="Start time" value={draft.time} onChange={set("time")} />}
          </span>
        </label>
        {draft.time && <label>End time:<span><input type="time" aria-label="End time" value={draft.end ?? ""} onChange={set("end")} /></span></label>}
        <WinCheck label="All day event" checked={!draft.time} onChange={(event) => setDraft({ ...draft, time: event.target.checked ? "" : "09:00", end: event.target.checked ? "" : "10:00" })} />
        <hr className="win-etch" />
        <textarea aria-label="Notes" rows={4} value={draft.notes ?? ""} onChange={set("notes")} />
        <button type="submit" hidden />
      </form>
    </WinDialog>
  );
}

const outlookPrefs = { pane: true, statusBar: true };

export function CalendarWin() {
  const { openApp } = useDesktopActions();
  const cal = useCalendar();
  const tasks = useReminders();
  const [prefs, setPrefs] = useLibraryStorage("outlook-calendar", outlookPrefs);
  const [draft, setDraft] = useState<Appointment | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  useWindowTitle("calendar", "Calendar - Microsoft Outlook");

  const pickedEvent = cal.events.find((event) => event.id === picked);
  const remove = (id: string) => {
    cal.remove(id);
    setPicked(null);
    setDraft(null);
  };
  const acts: ApptActions = {
    picked,
    pick: setPicked,
    edit: setDraft,
    remove,
    create: (date, time) => setDraft(blankAppointment(dayKey(date), time)),
  };
  const monday = addDays(cal.selected, -((cal.selected.getDay() + 6) % 7));
  const shown = cal.view === "Day" ? cal.on(cal.selected).length
    : cal.view === "Week" ? Array.from({ length: 7 }, (_, i) => cal.on(addDays(monday, i)).length).reduce((a, b) => a + b, 0)
    : cal.events.filter((event) => event.date.startsWith(dayKey(cal.month).slice(0, 7))).length;
  const range = cal.view === "Day" ? longDate(cal.selected)
    : cal.view === "Week" ? `${monday.toLocaleDateString("en-US", { month: "long", day: "2-digit" })} - ${addDays(monday, 6).toLocaleDateString("en-US", { month: "long", day: "2-digit" })}`
    : cal.month.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const exit = useExitItem("calendar");
  const help = useHelpMenu("Calendar");
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&New Appointment…", action: () => acts.create(cal.selected, "09:00") },
        { label: "&Open", disabled: !pickedEvent, action: () => pickedEvent && setDraft(pickedEvent) },
        { label: "&Delete", disabled: !pickedEvent, action: () => picked && remove(picked) },
        WIN_SEP,
        { label: "&Export to iCalendar File…", disabled: !cal.events.length, action: () => saveCalendarFile(cal.events) },
        WIN_SEP,
        exit,
      ],
    },
    {
      label: "&View",
      items: [
        ...calendarViews.map((view) => ({ label: `&${view}`, radio: true, checked: cal.view === view, action: () => cal.setView(view) })),
        WIN_SEP,
        { label: "Date &Navigator and TaskPad", checked: prefs.pane, action: () => setPrefs({ ...prefs, pane: !prefs.pane }) },
        { label: "&Status Bar", checked: prefs.statusBar, action: () => setPrefs({ ...prefs, statusBar: !prefs.statusBar }) },
      ],
    },
    {
      label: "&Go",
      items: [
        { label: "Go to &Today", action: () => cal.select(cal.today) },
        { label: "&Back", action: () => cal.shift(-1) },
        { label: "&Forward", action: () => cal.shift(1) },
        WIN_SEP,
        { label: "&Inbox", action: () => openApp("mail") },
        { label: "&Contacts", action: () => openApp("contacts") },
        { label: "T&asks", action: () => openApp("reminders") },
      ],
    },
    help,
  ];

  return (
    <WinApp
      menus={menus}
      face
      className="flex-col"
      toolbar={
        <WinToolbar label="Calendar">
          <WinTool side icon="calendar" label="New" onClick={() => acts.create(cal.selected, "09:00")} />
          <WinTool icon="delete" label="Delete" disabled={!pickedEvent} onClick={() => picked && remove(picked)} />
          <WinToolSep />
          <WinTool side icon="clock" label="Go to Today" onClick={() => cal.select(cal.today)} />
          <WinToolSep />
          {calendarViews.map((view) => <WinTool key={view} side icon={viewPics[view]} label={view} pressed={cal.view === view} onClick={() => cal.setView(view)} />)}
          <WinToolSep />
          <WinTool icon="back" label={`Previous ${cal.view.toLowerCase()}`} onClick={() => cal.shift(-1)} />
          <WinTool icon="forward" label={`Next ${cal.view.toLowerCase()}`} onClick={() => cal.shift(1)} />
        </WinToolbar>
      }
      status={prefs.statusBar && <WinStatus><WinStatusField grow>{shown} {shown === 1 ? "Item" : "Items"}</WinStatusField></WinStatus>}
    >
      <OutlookBanner icon={<WinGlyph name="calendar" />} title="Calendar" detail={range} />
      <div className="olk-body">
        <div className="olk-main win-sunken">
          {cal.view === "Day" && <OutlookDay key={dayKey(cal.selected)} cal={cal} acts={acts} />}
          {cal.view === "Week" && <OutlookWeek cal={cal} acts={acts} />}
          {cal.view === "Month" && <OutlookMonth cal={cal} acts={acts} />}
        </div>
        {prefs.pane && (
          <aside className="olk-side">
            <DateNavigator cal={cal} />
            <TaskPad tasks={tasks} onOpen={() => openApp("reminders")} />
          </aside>
        )}
      </div>
      {draft && (
        <AppointmentDialog
          draft={draft}
          setDraft={setDraft}
          onClose={() => setDraft(null)}
          onDelete={() => remove(draft.id)}
          onSave={() => {
            cal.save(draft);
            cal.select(fromKey(draft.date));
            setDraft(null);
          }}
        />
      )}
    </WinApp>
  );
}

const taskViews = ["Simple List", "Active Tasks", "Overdue Tasks", "Completed Tasks", "By Category"] as const;
type TaskView = (typeof taskViews)[number];
type TaskSort = "none" | "title" | "due" | "list";
const taskPrefs = { view: "Simple List" as TaskView, sort: "none" as TaskSort, descending: false, statusBar: true };
const taskColumns: [TaskSort, string][] = [["title", "Subject"], ["due", "Due Date"], ["list", "Category"]];
const sortValue = (item: Reminder, sort: TaskSort) => sort === "title" ? item.title.toLowerCase() : sort === "due" ? item.due || "9999" : listOf(item);

export function ToDoList() {
  const { openApp } = useDesktopActions();
  const tasks = useReminders();
  const [prefs, setPrefs] = useLibraryStorage("outlook-tasks", taskPrefs);
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: "", due: "" });
  const [confirm, setConfirm] = useState(false);
  const entry = useRef<HTMLInputElement>(null);
  useWindowTitle("reminders", "Tasks - Microsoft Outlook");

  const sort = prefs.view === "By Category" && prefs.sort === "none" ? "list" : prefs.sort;
  const rows = tasks.items
    .filter((item) => prefs.view === "Active Tasks" ? !item.done : prefs.view === "Completed Tasks" ? item.done : prefs.view === "Overdue Tasks" ? tasks.isOverdue(item) : true)
    .toSorted((a, b) => sort === "none" ? 0 : sortValue(a, sort).localeCompare(sortValue(b, sort)) * (prefs.descending ? -1 : 1));
  const current = tasks.items.find((item) => item.id === selected);
  const done = tasks.smart.Completed.length;

  const add = () => {
    tasks.add(draft.title, draft.due ? { due: draft.due } : {});
    setDraft({ title: "", due: "" });
  };
  const remove = () => {
    if (!current) return;
    tasks.remove(current.id);
    setSelected(null);
  };
  const sortBy = (column: TaskSort) => setPrefs({ ...prefs, sort: column, descending: prefs.sort === column && !prefs.descending });

  const exit = useExitItem("reminders");
  const help = useHelpMenu("Tasks");
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&New Task", action: () => entry.current?.focus() },
        { label: "&Delete", disabled: !current, action: remove },
        WIN_SEP,
        { label: "&Export Task List…", disabled: !tasks.items.length, action: () => saveTaskList(tasks.items) },
        WIN_SEP,
        exit,
      ],
    },
    {
      label: "&Edit",
      items: [
        { label: current?.done ? "&Mark Incomplete" : "&Mark Complete", disabled: !current, action: () => current && tasks.update(current.id, { done: !current.done }) },
        { label: "&High Importance", disabled: !current, checked: !!current?.flagged, action: () => current && tasks.update(current.id, { flagged: !current.flagged }) },
        WIN_SEP,
        { label: "Delete &Completed Tasks…", disabled: !done, action: () => setConfirm(true) },
      ],
    },
    {
      label: "&View",
      items: [
        ...taskViews.map((view) => ({ label: view, radio: true, checked: prefs.view === view, action: () => setPrefs({ ...prefs, view }) })),
        WIN_SEP,
        { label: "&Status Bar", checked: prefs.statusBar, action: () => setPrefs({ ...prefs, statusBar: !prefs.statusBar }) },
      ],
    },
    {
      label: "&Go",
      items: [
        { label: "&Inbox", action: () => openApp("mail") },
        { label: "&Calendar", action: () => openApp("calendar") },
        { label: "C&ontacts", action: () => openApp("contacts") },
      ],
    },
    help,
  ];

  return (
    <WinApp
      menus={menus}
      face
      className="flex-col"
      toolbar={
        <WinToolbar label="Tasks">
          <WinTool side icon={taskPic} label="New Task" onClick={() => entry.current?.focus()} />
          <WinTool icon="delete" label="Delete" disabled={!current} onClick={remove} />
          <WinTool icon="check" label={current?.done ? "Mark Incomplete" : "Mark Complete"} disabled={!current} onClick={() => current && tasks.update(current.id, { done: !current.done })} />
          <WinToolSep />
          <select aria-label="Current view" className="olk-view" value={prefs.view} onChange={(event) => setPrefs({ ...prefs, view: event.target.value as TaskView })}>
            {taskViews.map((view) => <option key={view}>{view}</option>)}
          </select>
        </WinToolbar>
      }
      status={prefs.statusBar && <WinStatus><WinStatusField grow>{tasks.items.length} {tasks.items.length === 1 ? "Item" : "Items"}, {done} completed</WinStatusField></WinStatus>}
    >
      <OutlookBanner icon={taskPic} title="Tasks" detail={prefs.view} />
      <div
        className="olk-tasks win-sunken"
        onKeyDown={(event) => {
          if (event.key === "Delete" && !(event.target instanceof HTMLInputElement)) remove();
        }}
      >
        <table aria-label="Tasks">
          <thead>
            <tr>
              <th className="olk-col-icon"><span>{taskPic}</span></th>
              <th className="olk-col-icon"><span title="Importance">!</span></th>
              <th className="olk-col-icon"><span title="Complete"><WinGlyph name="check" size={12} /></span></th>
              {taskColumns.map(([column, label]) => (
                <th key={column} className={`olk-col-${column}`} aria-sort={sort === column ? (prefs.descending ? "descending" : "ascending") : undefined}>
                  <button type="button" onClick={() => sortBy(column)}>
                    {label}
                    {sort === column && <Pic size={8}><path d={prefs.descending ? "M2 5h12l-6 7z" : "M2 11h12L8 4z"} fill="#808080" /></Pic>}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="olk-new">
              <td /><td /><td />
              <td>
                <input
                  ref={entry}
                  className="win-plain"
                  aria-label="New task subject"
                  placeholder="Click here to add a new Task"
                  value={draft.title}
                  onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") add();
                  }}
                />
              </td>
              <td className="olk-col-due"><input type="date" className="win-plain" aria-label="New task due date" data-empty={!draft.due} value={draft.due} onChange={(event) => setDraft({ ...draft, due: event.target.value })} /></td>
              <td className="olk-col-list" />
            </tr>
            {rows.map((item) => (
              <tr key={item.id} aria-selected={item.id === selected} data-done={item.done} data-overdue={tasks.isOverdue(item)} onClick={() => setSelected(item.id)} onFocus={() => setSelected(item.id)}>
                <td>{taskPic}</td>
                <td>
                  <button type="button" className="olk-flag" aria-label={`High importance: ${item.title}`} aria-pressed={!!item.flagged} onClick={() => tasks.update(item.id, { flagged: !item.flagged })}>
                    {item.flagged ? "!" : ""}
                  </button>
                </td>
                <td><WinCheck label={<span className="sr-only">Complete: {item.title}</span>} checked={item.done} onChange={() => tasks.update(item.id, { done: !item.done })} /></td>
                <td><input className="win-plain" aria-label="Subject" value={item.title} onChange={(event) => tasks.update(item.id, { title: event.target.value })} /></td>
                <td className="olk-col-due"><input type="date" className="win-plain" aria-label={`Due date: ${item.title}`} data-empty={!item.due} value={item.due ?? ""} onChange={(event) => tasks.update(item.id, { due: event.target.value || undefined })} /></td>
                <td className="olk-col-list">
                  <select className="win-plain" aria-label={`Category: ${item.title}`} value={listOf(item)} onChange={(event) => tasks.update(item.id, { list: event.target.value })}>
                    {reminderLists.map((list) => <option key={list.name}>{list.name}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="win-details-empty">There are no items to show in this view.</p>}
      </div>
      {confirm && (
        <WinDialog title="Microsoft Outlook" icon="warning" width={320} onClose={() => setConfirm(false)} buttons={<>
          <WinButton primary onClick={() => { tasks.clearCompleted(); setSelected(null); setConfirm(false); }}>Yes</WinButton>
          <WinButton onClick={() => setConfirm(false)}>No</WinButton>
        </>}>
          Are you sure you want to permanently delete {done === 1 ? "the completed task" : `all ${done} completed tasks`}?
        </WinDialog>
      )}
    </WinApp>
  );
}

/* --- Paint ------------------------------------------------------------------ */

type Tool = "eraser" | "fill" | "pick" | "zoom" | "pencil" | "brush" | "spray" | "text" | "line" | "rect" | "ellipse" | "round";
type ShapeTool = "rect" | "ellipse" | "round";
type Ctx = CanvasRenderingContext2D;
type Drag = { x0: number; y0: number; x: number; y: number; fg: string; bg: string; base: ImageData };

const tools: { id: Tool; label: string; help: string; pic: ReactNode }[] = [
  { id: "eraser", label: "Eraser", help: "Erases a portion of the picture, using the selected eraser shape.", pic: <WinGlyph name="eraser" /> },
  { id: "fill", label: "Fill With Color", help: "Fills an area with the current drawing color.", pic: <WinGlyph name="fill" /> },
  { id: "pick", label: "Pick Color", help: "Picks up a color from the picture for drawing.", pic: <Pic><path d="M10 1l5 5-2 1-4-4z" /><path d="M9.500 5.500l-6 6-1 3 3-1 6-6z" fill="#fff" stroke="#000" /></Pic> },
  { id: "zoom", label: "Magnifier", help: "Changes the magnification. Right click to zoom out.", pic: <WinGlyph name="zoomIn" /> },
  { id: "pencil", label: "Pencil", help: "Draws a free-form line one pixel wide.", pic: <WinGlyph name="pencil" /> },
  { id: "brush", label: "Brush", help: "Draws using a brush with the selected shape and size.", pic: <WinGlyph name="brush" /> },
  { id: "spray", label: "Airbrush", help: "Draws using an airbrush of the selected size.", pic: <Pic><rect x="7.5" y="6.5" width="5" height="8" fill="#1c5fd0" stroke="#000" /><rect x="8" y="4" width="3" height="2" fill="#808080" /><path d="M2 2h1v1H2zM5 3h1v1H5zM1 5h1v1H1zM4 6h1v1H4zM3 4h1v1H3zM2 8h1v1H2zM5 1h1v1H5z" /></Pic> },
  { id: "text", label: "Text", help: "Inserts text into the picture.", pic: <WinGlyph name="font" /> },
  { id: "line", label: "Line", help: "Draws a straight line with the selected line width.", pic: <Pic><path d="M2.500 2.500l11 11" stroke="#000" /></Pic> },
  { id: "rect", label: "Rectangle", help: "Draws a rectangle with the selected fill style.", pic: <Pic><rect x="1.5" y="3.5" width="13" height="9" fill="none" stroke="#000" /></Pic> },
  { id: "ellipse", label: "Ellipse", help: "Draws an ellipse with the selected fill style.", pic: <Pic><ellipse cx="8" cy="8" rx="6.5" ry="4.5" fill="none" stroke="#000" /></Pic> },
  { id: "round", label: "Rounded Rectangle", help: "Draws a rounded rectangle with the selected fill style.", pic: <Pic><rect x="1.5" y="3.5" width="13" height="9" rx="3" fill="none" stroke="#000" /></Pic> },
];

/** The 28 colours of the Windows 98 Paint colour box, top row then bottom row. */
const palette = [
  "#000000", "#808080", "#800000", "#808000", "#008000", "#008080", "#000080", "#800080", "#808040", "#004040", "#0080ff", "#004080", "#4000ff", "#804000",
  "#ffffff", "#c0c0c0", "#ff0000", "#ffff00", "#00ff00", "#00ffff", "#0000ff", "#ff00ff", "#ffff80", "#00ff80", "#80ffff", "#8080ff", "#ff0080", "#ff8040",
];
const paintView = { toolbox: true, colorbox: true, statusBar: true };
const paintOptions = { line: 1, shape: 0, eraser: 8, brush: 4, spray: 8 };
const optionSets: Partial<Record<Tool, { key: keyof typeof paintOptions; values: number[] }>> = {
  line: { key: "line", values: [1, 2, 3, 4, 5] },
  rect: { key: "shape", values: [0, 1, 2] },
  ellipse: { key: "shape", values: [0, 1, 2] },
  round: { key: "shape", values: [0, 1, 2] },
  eraser: { key: "eraser", values: [4, 6, 8, 10] },
  brush: { key: "brush", values: [2, 4, 7] },
  spray: { key: "spray", values: [5, 8, 12] },
};
const PAINT_HELP = "For Help, click Help Topics on the Help Menu.";

const context = (canvas: HTMLCanvasElement) => canvas.getContext("2d", { willReadFrequently: true }) as Ctx;
const toRgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const toHex = (r: number, g: number, b: number) => `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;

/** Sizes the canvas (which also wipes it) and paints it one colour. */
function blank(canvas: HTMLCanvasElement, width: number, height: number, color = "#ffffff") {
  canvas.width = width;
  canvas.height = height;
  const ctx = context(canvas);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
}

/** One dab of the pen: a square, or a rough circle for round brushes. */
function dab(ctx: Ctx, x: number, y: number, size: number, round: boolean) {
  const half = Math.floor(size / 2);
  if (!round || size < 3) return ctx.fillRect(x - half, y - half, size, size);
  for (let row = 0; row < size; row += 1) {
    const dy = row + 0.5 - size / 2;
    const reach = Math.round(Math.sqrt(size * size / 4 - dy * dy));
    ctx.fillRect(x - reach, y - half + row, reach * 2, 1);
  }
}

/** A hard-edged line, pixel by pixel, the way Paint draws. */
function plot(ctx: Ctx, fromX: number, fromY: number, toX: number, toY: number, size: number, round = false) {
  let x = fromX;
  let y = fromY;
  const dx = Math.abs(toX - x);
  const dy = -Math.abs(toY - y);
  const stepX = x < toX ? 1 : -1;
  const stepY = y < toY ? 1 : -1;
  let error = dx + dy;
  for (;;) {
    dab(ctx, x, y, size, round);
    if (x === toX && y === toY) return;
    const twice = 2 * error;
    if (twice >= dy) { error += dy; x += stepX; }
    if (twice <= dx) { error += dx; y += stepY; }
  }
}

/** For one pixel row of a shape, where it starts and ends. */
function spanOf(kind: ShapeTool, left: number, top: number, right: number, bottom: number): (y: number) => [number, number] | null {
  const width = right - left;
  const height = bottom - top;
  if (width <= 0 || height <= 0) return () => null;
  if (kind === "ellipse") {
    return (y) => {
      const d = (y + 0.5 - (top + bottom) / 2) / (height / 2);
      if (Math.abs(d) >= 1) return null;
      const half = (width / 2) * Math.sqrt(1 - d * d);
      return [Math.round((left + right) / 2 - half), Math.round((left + right) / 2 + half)];
    };
  }
  const radius = kind === "round" ? Math.min(8, width / 2, height / 2) : 0;
  return (y) => {
    if (y < top || y >= bottom) return null;
    const d = Math.min(y + 0.5 - top, bottom - y - 0.5);
    const inset = d >= radius ? 0 : radius - Math.sqrt(radius * radius - (radius - d) ** 2);
    return [Math.round(left + inset), Math.round(right - inset)];
  };
}

/** Rectangles, ellipses and rounded rectangles. Mode 0 is an outline, 1 adds a fill, 2 is solid. */
function drawShape(ctx: Ctx, kind: ShapeTool, x0: number, y0: number, x1: number, y1: number, line: number, mode: number, fg: string, bg: string) {
  const left = Math.min(x0, x1);
  const top = Math.min(y0, y1);
  const right = Math.max(x0, x1) + 1;
  const bottom = Math.max(y0, y1) + 1;
  const outer = spanOf(kind, left, top, right, bottom);
  const inner = spanOf(kind, left + line, top + line, right - line, bottom - line);
  for (let y = top; y < bottom; y += 1) {
    const out = outer(y);
    if (!out) continue;
    const hole = mode === 2 ? null : inner(y);
    ctx.fillStyle = fg;
    if (!hole) {
      ctx.fillRect(out[0], y, out[1] - out[0], 1);
      continue;
    }
    ctx.fillRect(out[0], y, hole[0] - out[0], 1);
    ctx.fillRect(hole[1], y, out[1] - hole[1], 1);
    if (mode === 1) {
      ctx.fillStyle = bg;
      ctx.fillRect(hole[0], y, hole[1] - hole[0], 1);
    }
  }
}

/** Flood fill: recolours the area of one colour around the point. */
function flood(ctx: Ctx, x: number, y: number, color: string) {
  const { width, height } = ctx.canvas;
  const image = ctx.getImageData(0, 0, width, height);
  const pixels = new Uint32Array(image.data.buffer);
  const [r, g, b] = toRgb(color);
  const paint = (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
  const target = pixels[y * width + x];
  if (target === paint) return;
  const todo = [x, y];
  while (todo.length) {
    const row = todo.pop() as number;
    let left = todo.pop() as number;
    if (pixels[row * width + left] !== target) continue;
    while (left > 0 && pixels[row * width + left - 1] === target) left -= 1;
    let above = false;
    let below = false;
    for (let at = left; at < width && pixels[row * width + at] === target; at += 1) {
      pixels[row * width + at] = paint;
      const up = row > 0 && pixels[(row - 1) * width + at] === target;
      const down = row < height - 1 && pixels[(row + 1) * width + at] === target;
      if (up && !above) todo.push(at, row - 1);
      if (down && !below) todo.push(at, row + 1);
      above = up;
      below = down;
    }
  }
  ctx.putImageData(image, 0, 0);
}

function spray(ctx: Ctx, x: number, y: number, radius: number) {
  for (let i = 0; i < radius * 2; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const reach = Math.random() * radius;
    ctx.fillRect(Math.round(x + Math.cos(angle) * reach), Math.round(y + Math.sin(angle) * reach), 1, 1);
  }
}

/** Draws text with hard edges, so Fill With Color works on it afterwards. */
function stampText(ctx: Ctx, x: number, y: number, value: string, color: string) {
  const scratch = document.createElement("canvas");
  const pen = context(scratch);
  pen.font = "16px Arial";
  scratch.width = Math.ceil(pen.measureText(value).width) + 2;
  scratch.height = 22;
  pen.font = "16px Arial";
  pen.textBaseline = "top";
  pen.fillText(value, 0, 2);
  const { data } = pen.getImageData(0, 0, scratch.width, scratch.height);
  ctx.fillStyle = color;
  for (let row = 0; row < scratch.height; row += 1) {
    for (let column = 0; column < scratch.width; column += 1) {
      if (data[(row * scratch.width + column) * 4 + 3] > 110) ctx.fillRect(x + column, y + row, 1, 1);
    }
  }
}

/** Draws the Freeform board (vector strokes in an 800x500 space) onto the canvas. */
function drawBoard(ctx: Ctx, strokes: Stroke[]) {
  ctx.save();
  ctx.scale(ctx.canvas.width / BOARD.width, ctx.canvas.height / BOARD.height);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    const path = new Path2D(stroke.path);
    ctx.globalAlpha = stroke.opacity ?? 1;
    if (stroke.fill) {
      ctx.fillStyle = stroke.fill;
      ctx.fill(path);
    }
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width ?? 3;
    ctx.stroke(path);
  }
  ctx.restore();
}

/**
 * Freeform as Microsoft Paint. Paint works in pixels (fill, eraser), which the Mac board's
 * vector strokes cannot hold, so the picture has its own storage key. A new picture starts
 * from the Freeform board, and Edit, Paste From Freeform brings the board in again.
 */
export function Paint() {
  const { isMobile } = useDesktopActions();
  const board = useBoard();
  const [saved, setSaved] = useLibraryStorage("paint", "");
  const [view, setView] = useLibraryStorage("paint-view", paintView);
  const [tool, setTool] = useState<Tool>("pencil");
  const [colors, setColors] = useState({ fg: "#000000", bg: "#ffffff" });
  const [option, setOption] = useState(paintOptions);
  const [zoom, setZoom] = useState(1);
  const [size, setSize] = useState(() => isMobile ? { width: 320, height: 360 } : { width: 640, height: 400 });
  const [where, setWhere] = useState<{ x: number; y: number } | null>(null);
  const [extent, setExtent] = useState("");
  const [hint, setHint] = useState("");
  const [dialog, setDialog] = useState<"new" | "attributes" | null>(null);
  const [attributes, setAttributes] = useState({ width: "", height: "" });
  const [steps, setSteps] = useState({ undo: 0, redo: 0 });
  const [typing, setTyping] = useState<{ x: number; y: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const written = useRef<string | null>(null);
  const undone = useRef<ImageData[]>([]);
  const redone = useRef<ImageData[]>([]);
  const drag = useRef<Drag | null>(null);
  const lastTool = useRef<Tool>("pencil");
  useWindowTitle("freeform", "untitled - Paint");

  // Show the stored picture, unless it is the one this canvas just saved.
  useEffect(() => {
    const node = canvas.current;
    if (!node || written.current === saved) return;
    written.current = saved;
    if (!saved) {
      blank(node, size.width, size.height);
      drawBoard(context(node), board.strokes);
      return;
    }
    const image = new Image();
    image.onload = () => {
      blank(node, image.width, image.height);
      context(node).drawImage(image, 0, 0);
      setSize({ width: image.width, height: image.height });
    };
    image.src = saved;
  }, [saved, board.strokes, size.width, size.height]);

  const commit = () => {
    const node = canvas.current;
    if (!node) return;
    written.current = node.toDataURL("image/png");
    setSaved(written.current);
  };
  /** Remembers the picture for Undo, and returns it. */
  const snapshot = () => {
    const node = canvas.current;
    if (!node) return null;
    const image = context(node).getImageData(0, 0, node.width, node.height);
    undone.current = [...undone.current.slice(-11), image];
    redone.current = [];
    setSteps({ undo: undone.current.length, redo: 0 });
    return image;
  };
  const stepBack = (from: typeof undone, to: typeof undone) => {
    const node = canvas.current;
    const image = from.current.pop();
    if (!node || !image) return;
    to.current.push(context(node).getImageData(0, 0, node.width, node.height));
    if (image.width !== node.width || image.height !== node.height) {
      blank(node, image.width, image.height);
      setSize({ width: image.width, height: image.height });
    }
    context(node).putImageData(image, 0, 0);
    setSteps({ undo: undone.current.length, redo: redone.current.length });
    commit();
  };
  const undo = () => stepBack(undone, redone);
  const redo = () => stepBack(redone, undone);
  /** Runs one whole-picture change as a single undo step. */
  const change = (draw: (ctx: Ctx, node: HTMLCanvasElement) => void) => {
    const node = canvas.current;
    if (!node || !snapshot()) return;
    draw(context(node), node);
    commit();
  };
  const flip = (x: number, y: number) => change((ctx, node) => {
    const copy = document.createElement("canvas");
    blank(copy, node.width, node.height);
    context(copy).drawImage(node, 0, 0);
    ctx.save();
    ctx.setTransform(x, 0, 0, y, x < 0 ? node.width : 0, y < 0 ? node.height : 0);
    ctx.drawImage(copy, 0, 0);
    ctx.restore();
  });
  const invert = () => change((ctx, node) => {
    const image = ctx.getImageData(0, 0, node.width, node.height);
    for (let at = 0; at < image.data.length; at += 4) {
      image.data[at] = 255 - image.data[at];
      image.data[at + 1] = 255 - image.data[at + 1];
      image.data[at + 2] = 255 - image.data[at + 2];
    }
    ctx.putImageData(image, 0, 0);
  });
  const resize = (width: number, height: number) => {
    change((ctx, node) => {
      const image = ctx.getImageData(0, 0, node.width, node.height);
      blank(node, width, height, colors.bg);
      ctx.putImageData(image, 0, 0);
    });
    setSize({ width, height });
  };
  const savePicture = () => canvas.current?.toBlob((file) => file && downloadFile(file, "untitled.png"), "image/png");
  const choose = (next: Tool) => {
    if (tool !== "pick" && tool !== "zoom") lastTool.current = tool;
    setTool(next);
  };

  const pointAt = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const node = event.currentTarget;
    const box = node.getBoundingClientRect();
    return { x: Math.floor((event.clientX - box.left) * node.width / box.width), y: Math.floor((event.clientY - box.top) * node.height / box.height) };
  };
  const stroke = (ctx: Ctx, held: Drag, x: number, y: number) => {
    ctx.fillStyle = tool === "eraser" ? colors.bg : held.fg;
    if (tool === "pencil") plot(ctx, held.x, held.y, x, y, 1);
    else if (tool === "brush") plot(ctx, held.x, held.y, x, y, option.brush, true);
    else if (tool === "eraser") plot(ctx, held.x, held.y, x, y, option.eraser);
    else if (tool === "spray") spray(ctx, x, y, option.spray);
    else {
      // Lines and shapes are redrawn over the picture as it was when the drag began.
      ctx.putImageData(held.base, 0, 0);
      if (tool === "line") plot(ctx, held.x0, held.y0, x, y, option.line, option.line > 2);
      else if (tool === "rect" || tool === "ellipse" || tool === "round") drawShape(ctx, tool, held.x0, held.y0, x, y, option.line, option.shape, held.fg, held.bg);
      setExtent(`${Math.abs(x - held.x0) + 1}x${Math.abs(y - held.y0) + 1}`);
    }
    held.x = x;
    held.y = y;
  };
  const onDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 && event.button !== 2) return;
    const node = event.currentTarget;
    const ctx = context(node);
    const { x, y } = pointAt(event);
    const right = event.button === 2;
    const fg = right ? colors.bg : colors.fg;
    const bg = right ? colors.fg : colors.bg;
    if (tool === "pick") {
      const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
      setColors({ ...colors, [right ? "bg" : "fg"]: toHex(r, g, b) });
      setTool(lastTool.current);
    } else if (tool === "zoom") {
      setZoom(right ? Math.max(1, zoom / 2) : zoom >= 8 ? 1 : zoom * 2);
    } else if (tool === "text") {
      event.preventDefault();
      setTyping({ x, y });
    } else {
      const base = snapshot();
      if (!base) return;
      if (tool === "fill") {
        flood(ctx, x, y, fg);
        commit();
        return;
      }
      node.setPointerCapture(event.pointerId);
      drag.current = { x0: x, y0: y, x, y, fg, bg, base };
      stroke(ctx, drag.current, x, y);
    }
  };
  const onMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const spot = pointAt(event);
    setWhere(spot);
    if (drag.current) stroke(context(event.currentTarget), drag.current, spot.x, spot.y);
  };
  const onUp = () => {
    if (!drag.current) return;
    drag.current = null;
    setExtent("");
    commit();
  };

  const set = optionSets[tool];
  const exit = useExitItem("freeform");
  const help = useHelpMenu("Paint");
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&New", action: () => setDialog("new") },
        { label: "&Save As PNG…", action: savePicture },
        WIN_SEP,
        exit,
      ],
    },
    {
      label: "&Edit",
      items: [
        { label: "&Undo", hint: "Ctrl+Z", disabled: !steps.undo, action: undo },
        { label: "&Repeat", hint: "Ctrl+Y", disabled: !steps.redo, action: redo },
        WIN_SEP,
        { label: "&Paste From Freeform", disabled: !board.strokes.length, action: () => change((ctx) => drawBoard(ctx, board.strokes)) },
      ],
    },
    {
      label: "&View",
      items: [
        { label: "&Tool Box", checked: view.toolbox, action: () => setView({ ...view, toolbox: !view.toolbox }) },
        { label: "&Color Box", checked: view.colorbox, action: () => setView({ ...view, colorbox: !view.colorbox }) },
        { label: "&Status Bar", checked: view.statusBar, action: () => setView({ ...view, statusBar: !view.statusBar }) },
        WIN_SEP,
        ...[1, 2, 4, 8].map((level) => ({ label: level === 1 ? "&Normal Size" : `Zoom ${level}00%`, radio: true, checked: zoom === level, action: () => setZoom(level) })),
      ],
    },
    {
      label: "&Image",
      items: [
        { label: "Flip &Horizontal", action: () => flip(-1, 1) },
        { label: "Flip &Vertical", action: () => flip(1, -1) },
        { label: "&Rotate 180°", action: () => flip(-1, -1) },
        WIN_SEP,
        { label: "&Invert Colors", action: invert },
        { label: "&Attributes…", action: () => { setAttributes({ width: String(size.width), height: String(size.height) }); setDialog("attributes"); } },
        { label: "&Clear Image", action: () => change((ctx, node) => { ctx.fillStyle = colors.bg; ctx.fillRect(0, 0, node.width, node.height); }) },
      ],
    },
    { label: "&Colors", items: [{ label: "&Edit Colors…", action: () => picker.current?.click() }] },
    help,
  ];
  const newWidth = Math.round(Number(attributes.width));
  const newHeight = Math.round(Number(attributes.height));
  const validSize = newWidth >= 16 && newWidth <= 1600 && newHeight >= 16 && newHeight <= 1200;

  return (
    <WinApp
      menus={menus}
      face
      className="flex-col"
      status={view.statusBar && (
        <WinStatus>
          <WinStatusField grow>{hint || PAINT_HELP}</WinStatusField>
          <WinStatusField width={78}>{where ? `${where.x},${where.y}` : ""}</WinStatusField>
          <WinStatusField width={78}>{extent}</WinStatusField>
        </WinStatus>
      )}
    >
      <div
        className="paint"
        onKeyDown={(event) => {
          if (!(event.ctrlKey || event.metaKey) || event.target instanceof HTMLInputElement) return;
          const key = event.key.toLowerCase();
          if (key !== "z" && key !== "y") return;
          event.preventDefault();
          if (key === "y" || event.shiftKey) redo();
          else undo();
        }}
      >
        <div className="paint-top">
          {view.toolbox && (
            <div className="paint-tools" role="toolbar" aria-label="Tool Box" aria-orientation="vertical">
              <div className="paint-tool-grid">
                {tools.map((item) => (
                  <button key={item.id} type="button" title={item.label} aria-label={item.label} aria-pressed={tool === item.id} onClick={() => choose(item.id)} onPointerEnter={() => setHint(item.help)} onPointerLeave={() => setHint("")}>
                    {item.pic}
                  </button>
                ))}
              </div>
              <div className="paint-options win-well" role="group" aria-label="Tool options">
                {set?.values.map((value) => (
                  <button key={value} type="button" aria-label={`${set.key} ${value}`} aria-pressed={option[set.key] === value} onClick={() => setOption({ ...option, [set.key]: value })}>
                    <span
                      data-kind={set.key}
                      data-mode={value}
                      style={set.key === "line" ? { height: value } : set.key === "shape" ? undefined : { width: set.key === "spray" ? value * 1.5 : value, height: set.key === "spray" ? value * 1.5 : value }}
                    />
                  </button>
                ))}
                {tool === "zoom" && [1, 2, 4, 8].map((level) => (
                  <button key={level} type="button" className="paint-zoom" aria-pressed={zoom === level} onClick={() => setZoom(level)}>{level}x</button>
                ))}
              </div>
            </div>
          )}
          <div className="paint-work">
            <div className="paint-sheet" style={{ width: size.width * zoom, height: size.height * zoom }}>
              <canvas
                ref={canvas}
                tabIndex={0}
                aria-label="Picture"
                data-tool={tool}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onLostPointerCapture={onUp}
                onPointerLeave={() => setWhere(null)}
                onContextMenu={(event) => event.preventDefault()}
              />
              {typing && (
                <input
                  key={`${typing.x},${typing.y}`}
                  autoFocus
                  className="win-plain paint-typing"
                  aria-label="Text to place. Press Enter to finish."
                  style={{ left: typing.x * zoom, top: typing.y * zoom, color: colors.fg, fontSize: 16 * zoom }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") event.currentTarget.value = "";
                    if (event.key === "Escape" || event.key === "Enter") event.currentTarget.blur();
                    event.stopPropagation();
                  }}
                  onBlur={(event) => {
                    const value = event.currentTarget.value;
                    if (value.trim()) change((ctx) => stampText(ctx, typing.x, typing.y, value, colors.fg));
                    setTyping((current) => current === typing ? null : current);
                  }}
                />
              )}
            </div>
          </div>
        </div>
        {view.colorbox && (
          <div className="paint-colors">
            <button type="button" className="paint-current" title="Swap the two colors" aria-label="Swap foreground and background colors" onClick={() => setColors({ fg: colors.bg, bg: colors.fg })}>
              <span style={{ background: colors.bg }} />
              <span style={{ background: colors.fg }} />
            </button>
            <div className="paint-palette" role="group" aria-label="Color Box">
              {palette.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Color ${color}`}
                  title="Click for the drawing color, right click for the background color"
                  style={{ background: color }}
                  onClick={() => setColors({ ...colors, fg: color })}
                  onContextMenu={(event) => { event.preventDefault(); setColors({ ...colors, bg: color }); }}
                />
              ))}
            </div>
            <input ref={picker} type="color" className="paint-picker" aria-label="Edit colors" tabIndex={-1} value={colors.fg} onChange={(event) => setColors({ ...colors, fg: event.target.value })} />
          </div>
        )}
      </div>

      {dialog === "new" && (
        <WinDialog title="Paint" icon="warning" width={330} onClose={() => setDialog(null)} buttons={<>
          <WinButton primary onClick={() => { savePicture(); change((ctx, node) => blank(node, node.width, node.height)); setDialog(null); }}>Yes</WinButton>
          <WinButton onClick={() => { change((ctx, node) => blank(node, node.width, node.height)); setDialog(null); }}>No</WinButton>
          <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
        </>}>
          Save changes to untitled?
        </WinDialog>
      )}
      {dialog === "attributes" && (
        <WinDialog title="Attributes" width={290} onClose={() => setDialog(null)} buttons={<>
          <WinButton primary disabled={!validSize} onClick={() => { resize(newWidth, newHeight); setDialog(null); }}>OK</WinButton>
          <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
          <WinButton onClick={() => setAttributes({ width: "640", height: "400" })}>Default</WinButton>
        </>}>
          <div className="paint-attributes">
            <label>Width:<input type="number" min={16} max={1600} value={attributes.width} onChange={(event) => setAttributes({ ...attributes, width: event.target.value })} /></label>
            <label>Height:<input type="number" min={16} max={1200} value={attributes.height} onChange={(event) => setAttributes({ ...attributes, height: event.target.value })} /></label>
            <p>Units: Pixels</p>
          </div>
        </WinDialog>
      )}
    </WinApp>
  );
}

/* --- WordPad ---------------------------------------------------------------- */

const wordpadPrefs = { toolbar: true, formatBar: true, ruler: true, statusBar: true };
const dateFormats: Intl.DateTimeFormatOptions[] = [
  { month: "numeric", day: "numeric", year: "2-digit" },
  { month: "numeric", day: "numeric", year: "numeric" },
  { month: "long", day: "numeric", year: "numeric" },
  { weekday: "long", month: "long", day: "2-digit", year: "numeric" },
  { hour: "numeric", minute: "2-digit", second: "2-digit" },
  { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false },
];

export function WordPad() {
  const { openApp } = useDesktopActions();
  const doc = useRichDocument();
  const [prefs, setPrefs] = useLibraryStorage("wordpad", wordpadPrefs);
  const [dialog, setDialog] = useState<"new" | "save" | "find" | "date" | "clipboard" | null>(null);
  const [saving, setSaving] = useState({ name: "", kind: "html" as "html" | "txt", thenNew: false });
  const [findText, setFindText] = useState("");
  const [missed, setMissed] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);
  const [dates, setDates] = useState<string[]>([]);
  const [date, setDate] = useState(0);
  const file = useRef<HTMLInputElement>(null);
  const colorMenu = useRef<HTMLSpanElement>(null);
  const title = doc.name || "Document";
  useWindowTitle("textedit", `${title} - WordPad`);

  useEffect(() => {
    if (!colorOpen) return;
    const close = (event: PointerEvent) => {
      if (!colorMenu.current?.contains(event.target as Node)) setColorOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setColorOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [colorOpen]);

  const toggle = (key: keyof typeof wordpadPrefs) => ({ checked: prefs[key], action: () => setPrefs({ ...prefs, [key]: !prefs[key] }) });
  const saveAs = (thenNew = false) => { setSaving({ ...saving, name: title, thenNew }); setDialog("save"); };
  const saveNow = () => doc.name ? doc.save(doc.name, saving.kind) : saveAs();
  const confirmSave = () => {
    doc.save(saving.name, saving.kind);
    if (saving.thenNew) doc.newDocument();
    setDialog(null);
  };
  const newDocument = () => doc.isEmpty ? doc.newDocument() : setDialog("new");
  const findNext = () => setMissed(!doc.find(findText));
  const paste = () => doc.paste().then((ok) => { if (!ok) setDialog("clipboard"); });
  const insertDate = () => {
    const now = new Date();
    setDates(dateFormats.map((format) => "hour" in format ? now.toLocaleTimeString("en-US", format) : now.toLocaleDateString("en-US", format)));
    setDate(0);
    setDialog("date");
  };
  const align = (label: string, command: string, value: typeof doc.format.align) => ({ label, radio: true, checked: doc.format.align === value, action: () => doc.exec(command) });

  const exit = useExitItem("textedit");
  const help = useHelpMenu("WordPad");
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&New", action: newDocument },
        { label: "&Open…", action: () => file.current?.click() },
        { label: "&Save", action: saveNow },
        { label: "Save &As…", action: () => saveAs() },
        WIN_SEP,
        { label: "&Print…", action: doc.print },
        WIN_SEP,
        exit,
      ],
    },
    {
      label: "&Edit",
      items: [
        { label: "&Undo", hint: "Ctrl+Z", action: () => doc.exec("undo") },
        { label: "&Redo", hint: "Ctrl+Y", action: () => doc.exec("redo") },
        WIN_SEP,
        { label: "Cu&t", hint: "Ctrl+X", action: () => doc.exec("cut") },
        { label: "&Copy", hint: "Ctrl+C", action: () => doc.exec("copy") },
        { label: "&Paste", hint: "Ctrl+V", action: paste },
        { label: "Select &All", hint: "Ctrl+A", action: () => doc.exec("selectAll") },
        WIN_SEP,
        { label: "&Find…", action: () => setDialog("find") },
        { label: "Find &Next", disabled: !findText, action: findNext },
      ],
    },
    {
      label: "&View",
      items: [
        { label: "&Toolbar", ...toggle("toolbar") },
        { label: "&Format Bar", ...toggle("formatBar") },
        { label: "&Ruler", ...toggle("ruler") },
        { label: "&Status Bar", ...toggle("statusBar") },
      ],
    },
    { label: "&Insert", items: [{ label: "&Date and Time…", action: insertDate }] },
    {
      label: "F&ormat",
      items: [
        { label: "&Bold", checked: doc.format.bold, action: () => doc.exec("bold") },
        { label: "&Italic", checked: doc.format.italic, action: () => doc.exec("italic") },
        { label: "&Underline", checked: doc.format.underline, action: () => doc.exec("underline") },
        WIN_SEP,
        { label: "Bullet &Style", checked: doc.format.bullets, action: () => doc.exec("insertUnorderedList") },
        WIN_SEP,
        align("Align &Left", "justifyLeft", "left"),
        align("&Center", "justifyCenter", "center"),
        align("Align &Right", "justifyRight", "right"),
      ],
    },
    help,
  ];

  return (
    <WinApp
      menus={menus}
      face
      className="flex-col"
      toolbar={<>
        {prefs.toolbar && (
          <WinToolbar label="Toolbar">
            <WinTool icon="new" label="New" onClick={newDocument} />
            <WinTool icon="open" label="Open" onClick={() => file.current?.click()} />
            <WinTool icon="save" label="Save" onClick={saveNow} />
            <WinToolSep />
            <WinTool icon="print" label="Print" onClick={doc.print} />
            <WinToolSep />
            <WinTool icon="find" label="Find" onClick={() => setDialog("find")} />
            <WinToolSep />
            <WinTool icon="cut" label="Cut" onMouseDown={keepFocus} onClick={() => doc.exec("cut")} />
            <WinTool icon="copy" label="Copy" onMouseDown={keepFocus} onClick={() => doc.exec("copy")} />
            <WinTool icon="paste" label="Paste" onMouseDown={keepFocus} onClick={paste} />
            <WinTool icon="undo" label="Undo" onMouseDown={keepFocus} onClick={() => doc.exec("undo")} />
            <WinToolSep />
            <WinTool icon="clock" label="Date/Time" onClick={insertDate} />
          </WinToolbar>
        )}
        {prefs.formatBar && (
          <WinToolbar label="Format Bar">
            <select aria-label="Font" className="wp-font" value={doc.format.font || "Times New Roman"} onChange={(event) => doc.exec("fontName", event.target.value)}>
              {fontFaces.map((face) => <option key={face}>{face}</option>)}
            </select>
            <select aria-label="Font size" className="wp-size" value={fontSizes.includes(doc.format.size) ? doc.format.size : ""} onChange={(event) => doc.setSize(Number(event.target.value))}>
              <option value="" hidden>{doc.format.size || ""}</option>
              {fontSizes.map((points) => <option key={points}>{points}</option>)}
            </select>
            <WinToolSep />
            <WinTool icon="bold" label="Bold" pressed={doc.format.bold} onMouseDown={keepFocus} onClick={() => doc.exec("bold")} />
            <WinTool icon="italic" label="Italic" pressed={doc.format.italic} onMouseDown={keepFocus} onClick={() => doc.exec("italic")} />
            <WinTool icon="underline" label="Underline" pressed={doc.format.underline} onMouseDown={keepFocus} onClick={() => doc.exec("underline")} />
            <span ref={colorMenu} className="wp-color">
              <WinTool icon="color" label="Color" pressed={colorOpen} aria-haspopup="menu" onMouseDown={keepFocus} onClick={() => setColorOpen(!colorOpen)} />
              {colorOpen && (
                <div role="menu" className="wp-color-list">
                  {textColors.map(([name, value]) => (
                    <button key={name} type="button" role="menuitem" onMouseDown={keepFocus} onClick={() => { doc.exec("foreColor", value); setColorOpen(false); }}>
                      <span style={{ background: value }} />{name}
                    </button>
                  ))}
                </div>
              )}
            </span>
            <WinToolSep />
            <WinTool icon="alignLeft" label="Align Left" pressed={doc.format.align === "left"} onMouseDown={keepFocus} onClick={() => doc.exec("justifyLeft")} />
            <WinTool icon="alignCenter" label="Center" pressed={doc.format.align === "center"} onMouseDown={keepFocus} onClick={() => doc.exec("justifyCenter")} />
            <WinTool icon="alignRight" label="Align Right" pressed={doc.format.align === "right"} onMouseDown={keepFocus} onClick={() => doc.exec("justifyRight")} />
            <WinToolSep />
            <WinTool icon="bullets" label="Bullets" pressed={doc.format.bullets} onMouseDown={keepFocus} onClick={() => doc.exec("insertUnorderedList")} />
          </WinToolbar>
        )}
      </>}
      status={prefs.statusBar && (
        <WinStatus>
          <WinStatusField grow>For Help, press F1</WinStatusField>
          <WinStatusField width={90}>{doc.words} {doc.words === 1 ? "word" : "words"}</WinStatusField>
        </WinStatus>
      )}
    >
      <div
        className="wp"
        onKeyDown={(event) => {
          if (event.key !== "F1") return;
          event.preventDefault();
          openApp("about");
        }}
      >
        {prefs.ruler && (
          <div className="wp-ruler" aria-hidden="true">
            <div>{Array.from({ length: 16 }, (_, i) => <span key={i} style={{ left: (i + 1) * 96 }}>{i + 1}</span>)}</div>
          </div>
        )}
        <div className="win-sunken wp-page" onClick={(event) => { if (event.target === event.currentTarget) doc.focus(); }}>
          <div {...doc.editorProps} className="wp-text" />
        </div>
      </div>
      <input
        ref={file}
        type="file"
        hidden
        accept=".txt,.htm,.html,text/plain,text/html"
        onChange={(event) => {
          const picked = event.target.files?.[0];
          if (picked) void doc.open(picked);
          event.target.value = "";
        }}
      />

      {dialog === "new" && (
        <WinDialog title="WordPad" icon="warning" width={330} onClose={() => setDialog(null)} buttons={<>
          <WinButton primary onClick={() => saveAs(true)}>Yes</WinButton>
          <WinButton onClick={() => { doc.newDocument(); setDialog(null); }}>No</WinButton>
          <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
        </>}>
          Save changes to {title}?
        </WinDialog>
      )}
      {dialog === "save" && (
        <WinDialog title="Save As" width={360} onClose={() => setDialog(null)} buttons={<>
          <WinButton primary disabled={!saving.name.trim()} onClick={confirmSave}>Save</WinButton>
          <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
        </>}>
          <form className="wp-save" onSubmit={(event) => { event.preventDefault(); if (saving.name.trim()) confirmSave(); }}>
            <p>Save in: <b>Downloads</b></p>
            <label>File name:<input autoFocus value={saving.name} onChange={(event) => setSaving({ ...saving, name: event.target.value })} /></label>
            <label>Save as type:
              <select value={saving.kind} onChange={(event) => setSaving({ ...saving, kind: event.target.value as "html" | "txt" })}>
                <option value="html">Web Page with formatting (*.html)</option>
                <option value="txt">Text Document (*.txt)</option>
              </select>
            </label>
          </form>
        </WinDialog>
      )}
      {dialog === "find" && (
        <WinDialog title="Find" width={330} onClose={() => setDialog(null)} buttons={<>
          <WinButton primary disabled={!findText} onClick={findNext}>Find Next</WinButton>
          <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
        </>}>
          <form className="flex items-center gap-2" onSubmit={(event) => { event.preventDefault(); findNext(); }}>
            <label htmlFor="wp-find">Find what:</label>
            <input id="wp-find" autoFocus className="min-w-0 flex-1 px-1" value={findText} onChange={(event) => { setFindText(event.target.value); setMissed(false); }} />
          </form>
          {missed && <p role="status" className="mt-2">WordPad has finished searching the document. Cannot find &quot;{findText}&quot;.</p>}
        </WinDialog>
      )}
      {dialog === "date" && (
        <WinDialog title="Date and Time" width={280} onClose={() => setDialog(null)} buttons={<>
          <WinButton primary onClick={() => { doc.insertText(dates[date]); setDialog(null); }}>OK</WinButton>
          <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
        </>}>
          <p className="mb-1">Available formats:</p>
          <div className="win-sunken wp-dates" role="listbox" aria-label="Available formats">
            {dates.map((text, i) => (
              <button key={text} type="button" role="option" aria-selected={date === i} onClick={() => setDate(i)} onDoubleClick={() => { doc.insertText(text); setDialog(null); }}>{text}</button>
            ))}
          </div>
        </WinDialog>
      )}
      {dialog === "clipboard" && (
        <WinDialog title="WordPad" icon="info" width={320} onClose={() => setDialog(null)} buttons={<WinButton primary onClick={() => setDialog(null)}>OK</WinButton>}>
          This browser did not let WordPad read the Clipboard. Click in the document and press Ctrl+V to paste.
        </WinDialog>
      )}
    </WinApp>
  );
}
