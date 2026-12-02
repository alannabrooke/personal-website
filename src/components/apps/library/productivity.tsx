"use client";

/**
 * The Mac versions of the productivity apps: Messages, Contacts, Calendar,
 * Reminders, Freeform and TextEdit. State is shared with the Windows versions
 * through ./productivity-data; styles are in src/styles/apps/productivity.css.
 */

import "@/styles/apps/productivity.css";
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, ArrowUp, Bold, Calendar as CalendarIcon, CalendarDays, Check, ChevronLeft, ChevronRight,
  Circle, Download, Eraser, FilePlus, Flag, FolderOpen, Highlighter, Inbox, Italic, List, Mail, MessageCircle, Minus, PenLine, Phone, Plus,
  Printer, Redo2, Search, Share, Smile, Square, SquarePen, Trash2, Underline, Undo2, User, Users, Video,
} from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import { ToolButton } from "../ui";
import {
  BOARD, blankAppointment, blankContact, calendarViews, clock, dueLabel, emoticons, fontFaces, fontSizes, fromKey, hostThread, initials, layoutDay,
  listOf, matchContacts, monthGrid, ownerContact, ownerLinks, reminderLists, saveCalendarFile, saveTranscript, saveVCard, timeLabel, timeOf,
  useBoard, useCalendar, useContacts, useMessages, useReminders, useRichDocument, weekOf, weekdayNames,
  type Appointment, type Contact, type Reminder, type Stroke,
} from "./productivity-data";
import { dayKey } from "./shared";
import { downloadFile } from "./ui";

/* --- Shared pieces ---------------------------------------------------------- */

type Pane = "side" | "main";
const keepFocus = (event: { preventDefault: () => void }) => event.preventDefault();

function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="pm-seg">
      {options.map((option) => <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>{option}</button>)}
    </div>
  );
}

function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="pm-search">
      <Search aria-hidden="true" className="size-3.5 shrink-0" />
      <input type="search" aria-label={label} placeholder="Search" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

/** A macOS alert: a question with Cancel and one action. */
function Alert({ title, message, action, onAction, onCancel }: { title: string; message: string; action: string; onAction: () => void; onCancel: () => void }) {
  return (
    <div className="pm-layer" onPointerDown={(event) => event.target === event.currentTarget && onCancel()}>
      <section
        role="alertdialog"
        aria-label={title}
        className="pm-sheet pm-alert"
        onKeyDown={(event) => {
          if (event.key === "Escape") onCancel();
        }}
      >
        <h3>{title}</h3>
        <p>{message}</p>
        <div className="pm-sheet-buttons">
          <button type="button" className="pm-button" onClick={onCancel}>Cancel</button>
          <button type="button" autoFocus className="pm-button" data-kind="danger" onClick={onAction}>{action}</button>
        </div>
      </section>
    </div>
  );
}

function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return <span aria-hidden="true" className="pm-avatar" style={{ width: size, height: size, fontSize: size * 0.4 }}>{initials(name)}</span>;
}

/* --- Messages --------------------------------------------------------------- */

/** The time for today's messages, the date for older ones. */
const stamp = (time: number) => {
  const date = new Date(time);
  return dayKey(date) === dayKey(new Date()) ? clock(date) : date.toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "2-digit" });
};

export function Messages() {
  const { openApp } = useDesktopActions();
  const chat = useMessages();
  const [active, setActive] = useState(hostThread);
  const [pane, setPane] = useState<Pane>("side");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [emoji, setEmoji] = useState(false);
  const thread = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const name = chat.names.includes(active) ? active : hostThread;
  const messages = chat.thread(name);
  const online = chat.isOnline(name);
  const needle = query.trim().toLowerCase();
  const shown = chat.names.filter((who) => !needle || who.toLowerCase().includes(needle) || chat.thread(who).some((message) => message.text.toLowerCase().includes(needle)));

  // Keep the newest message in view.
  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [name, messages.length, chat.typing]);

  const open = (who: string) => {
    setActive(who);
    setNewName(null);
    setPane("main");
  };
  const send = () => {
    chat.send(name, draft);
    setDraft("");
    input.current?.focus();
  };

  return (
    <div className="app-ref pm pm-split pm-messages @container" data-pane={pane}>
      <aside className="pm-side" aria-label="Conversations">
        <div data-drag-region className="pm-side-top">
          <ToolButton label="New message" onClick={() => { setNewName(""); setPane("main"); }}><SquarePen className="size-4" /></ToolButton>
        </div>
        <SearchField label="Search messages" value={query} onChange={setQuery} />
        <div className="pm-scroll pb-2">
          {shown.map((who) => {
            const last = chat.thread(who).at(-1);
            return (
              <button key={who} type="button" className="pm-chat-row" aria-current={who === name && newName === null ? "true" : undefined} onClick={() => open(who)}>
                <Avatar name={who} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <b className="truncate font-semibold">{who}</b>
                    {last && <time className="ml-auto shrink-0" dateTime={new Date(last.time).toISOString()}>{stamp(last.time)}</time>}
                  </span>
                  <span className="pm-chat-preview">{last ? `${last.from ? "" : "You: "}${last.text}` : chat.isOnline(who) ? "Automatic replies about this site" : "Notes to yourself"}</span>
                </span>
              </button>
            );
          })}
          {!shown.length && <p className="px-4 py-6 text-center text-[#8e8e93]">No Results</p>}
        </div>
      </aside>

      <section className="pm-main" aria-label={newName === null ? `Conversation with ${name}` : "New message"}>
        <header data-drag-region className="pm-bar pm-bar-line">
          <button type="button" className="pm-back" aria-label="Conversations" onClick={() => setPane("side")}><ChevronLeft className="size-5" /></button>
          <span className="text-[#8e8e93]">To:</span>
          {newName === null ? <>
            <b className="truncate font-semibold">{name}</b>
            <div className="ml-auto flex items-center gap-0.5">
              <ToolButton label="FaceTime" onClick={() => openApp("facetime")}><Video className="size-[18px]" /></ToolButton>
              <ToolButton label="Save conversation as text" disabled={!messages.length} onClick={() => saveTranscript(name, messages)}><Download className="size-4" /></ToolButton>
              <ToolButton label={chat.canRemove(name) ? "Delete conversation" : "Clear conversation"} disabled={!messages.length && !chat.canRemove(name)} onClick={() => setConfirm(true)}><Trash2 className="size-4" /></ToolButton>
            </div>
          </> : (
            <form
              className="flex min-w-0 flex-1"
              onSubmit={(event) => {
                event.preventDefault();
                const added = chat.add(newName);
                if (added) open(added);
              }}
            >
              <input autoFocus aria-label="Name of the new conversation" placeholder="Name, then Return" maxLength={40} className="min-w-0 flex-1 bg-transparent outline-none" value={newName} onChange={(event) => setNewName(event.target.value)} />
            </form>
          )}
        </header>
        {newName === null ? <>
          <div ref={thread} className="pm-thread" role="log" aria-live="polite">
            <p className="pm-thread-note">
              {online ? <>Automatic replies. For a real answer, <button type="button" className="text-[#007aff]" onClick={() => openApp("mail")}>write in Mail</button>.</> : "Notes to yourself, kept in this browser."}
            </p>
            {messages.map((message, index) => (
              <div key={message.id} className="contents">
                {(index === 0 || message.time - messages[index - 1].time > 15 * 60000) && (
                  <time className="pm-thread-note" dateTime={new Date(message.time).toISOString()}>
                    {new Date(message.time).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} at {clock(message.time)}
                  </time>
                )}
                <p className="pm-bubble" data-mine={!message.from}>{message.text}</p>
              </div>
            ))}
            {chat.typing && online && <p className="pm-bubble pm-typing" aria-label={`${name} is typing`}><i /><i /><i /></p>}
          </div>
          {emoji && (
            <div className="pm-emoji" role="group" aria-label="Emoji">
              {emoticons.map((face) => <button key={face} type="button" aria-label={`Insert ${face}`} onClick={() => { setDraft(draft + face); input.current?.focus(); }}>{face}</button>)}
            </div>
          )}
          <form className="pm-composer" onSubmit={(event) => { event.preventDefault(); send(); }}>
            <ToolButton label="Emoji" pressed={emoji} onClick={() => setEmoji(!emoji)}><Smile className="size-[18px]" /></ToolButton>
            <div>
              <input ref={input} aria-label={`Message to ${name}`} placeholder={online ? "Message" : "Note to yourself"} value={draft} onChange={(event) => setDraft(event.target.value)} />
              <button type="submit" className="pm-send" aria-label="Send" disabled={!draft.trim()}><ArrowUp className="size-3.5" strokeWidth={3} /></button>
            </div>
          </form>
        </> : <p className="pm-empty">New Message<small>Name the conversation. It works as notes to yourself.</small></p>}
        {confirm && (
          <Alert
            title={chat.canRemove(name) ? `Delete the conversation "${name}"?` : `Clear the conversation with ${name}?`}
            message="The messages are removed from this browser. This cannot be undone."
            action={chat.canRemove(name) ? "Delete" : "Clear"}
            onCancel={() => setConfirm(false)}
            onAction={() => {
              if (chat.canRemove(name)) {
                chat.remove(name);
                setActive(hostThread);
                setPane("side");
              } else chat.clear(name);
              setConfirm(false);
            }}
          />
        )}
      </section>
    </div>
  );
}

/* --- Contacts --------------------------------------------------------------- */

const contactGroups = [
  { name: "All Contacts", Icon: Users },
  { name: "Portfolio", Icon: User },
  { name: "Added by You", Icon: User },
] as const;
type ContactGroup = (typeof contactGroups)[number]["name"];
const contactFields: [keyof Contact, string, string][] = [["company", "company", "text"], ["phone", "mobile", "tel"], ["email", "email", "email"]];

export function Contacts() {
  const { openApp } = useDesktopActions();
  const book = useContacts();
  const [group, setGroup] = useState<ContactGroup>("All Contacts");
  const [selected, setSelected] = useState(ownerContact.id);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Contact | null>(null);
  const [pane, setPane] = useState<Pane>("side");
  const [confirm, setConfirm] = useState(false);

  const inGroup = (name: ContactGroup) => book.contacts.filter((entry) => name === "All Contacts" || (entry.id === ownerContact.id) === (name === "Portfolio"));
  const shown = matchContacts(inGroup(group), query);
  const contact = book.contacts.find((entry) => entry.id === selected);
  const isOwner = contact?.id === ownerContact.id;
  const letters = [...new Set(shown.map((entry) => entry.name[0]?.toUpperCase() ?? "#"))];

  const open = (id: string) => {
    setSelected(id);
    setDraft(null);
    setPane("main");
  };
  const save = () => {
    if (!draft?.name.trim()) return;
    setSelected(book.save(draft));
    setDraft(null);
  };

  return (
    <div className="app-ref pm pm-split pm-contacts @container" data-pane={pane}>
      <aside className="pm-side" aria-label="Groups">
        <div data-drag-region className="pm-side-top" />
        <p className="pm-side-heading">On This Browser</p>
        {contactGroups.map(({ name, Icon }) => (
          <button key={name} type="button" className="pm-source" aria-current={group === name ? "true" : undefined} onClick={() => setGroup(name)}>
            <Icon aria-hidden="true" className="size-4 text-[#007aff]" />
            <span className="truncate">{name}</span>
            <span>{inGroup(name).length}</span>
          </button>
        ))}
      </aside>

      <div className="pm-list">
        <div data-drag-region className="pm-list-top"><SearchField label="Search contacts" value={query} onChange={setQuery} /></div>
        <nav className="pm-scroll pb-2" aria-label="Contacts">
          {letters.map((letter) => (
            <section key={letter}>
              <h3 className="pm-letter">{letter}</h3>
              {shown.filter((entry) => (entry.name[0]?.toUpperCase() ?? "#") === letter).map((entry) => {
                const [first, ...rest] = entry.name.split(" ");
                return (
                  <button key={entry.id} type="button" className="pm-name" aria-current={entry.id === selected ? "true" : undefined} onClick={() => open(entry.id)}>
                    {rest.length ? <>{first} <b className="font-semibold">{rest.join(" ")}</b></> : <b className="font-semibold">{first}</b>}
                  </button>
                );
              })}
            </section>
          ))}
          {!shown.length && <p className="px-4 py-6 text-center text-[#8e8e93]">{query ? "No Results" : "No Contacts"}</p>}
        </nav>
        <div className="pm-footer">
          <ToolButton label="New contact" onClick={() => { setDraft(blankContact); setPane("main"); }}><Plus className="size-4" /></ToolButton>
          <span className="ml-auto text-[11px] text-[#8e8e93]">{shown.length} {shown.length === 1 ? "card" : "cards"}</span>
        </div>
      </div>

      <section className="pm-main" aria-label="Contact card">
        <header data-drag-region className="pm-bar">
          <button type="button" className="pm-back" onClick={() => setPane("side")}><ChevronLeft className="size-5" />Contacts</button>
        </header>
        {draft ? (
          <form className="pm-scroll" onSubmit={(event) => { event.preventDefault(); save(); }}>
            <div className="pm-card">
              <Avatar name={draft.name || "?"} size={96} />
              <input autoFocus aria-label="Name" placeholder="Name" className="pm-input mt-4 max-w-64 text-center" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
              <div className="pm-card-rows">
                {contactFields.map(([key, label, type]) => (
                  <label key={key}>
                    <span>{label}</span>
                    <input type={type} className="pm-input" value={draft[key] ?? ""} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} />
                  </label>
                ))}
                <label><span>note</span><textarea rows={3} className="pm-input" value={draft.notes ?? ""} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} /></label>
              </div>
            </div>
            <button type="submit" hidden />
          </form>
        ) : contact ? (
          <div className="pm-scroll">
            <div className="pm-card">
              <Avatar name={contact.name} size={96} />
              <h2>{contact.name}</h2>
              {contact.company && <p className="pm-card-sub">{contact.company}</p>}
              <div className="pm-card-actions">
                <button type="button" onClick={() => openApp("messages")}><i><MessageCircle className="size-4" /></i>message</button>
                {contact.phone && <a href={`tel:${contact.phone}`}><i><Phone className="size-4" /></i>call</a>}
                {isOwner
                  ? <button type="button" onClick={() => openApp("mail")}><i><Mail className="size-4" /></i>mail</button>
                  : contact.email && <a href={`mailto:${contact.email}`}><i><Mail className="size-4" /></i>mail</a>}
              </div>
              <dl className="pm-card-rows">
                {contact.phone && <div><dt>mobile</dt><dd><a href={`tel:${contact.phone}`}>{contact.phone}</a></dd></div>}
                {contact.email && <div><dt>email</dt><dd><a href={`mailto:${contact.email}`}>{contact.email}</a></dd></div>}
                {isOwner && ownerLinks.map((link) => <div key={link.href}><dt>{link.label}</dt><dd><a href={link.href} target="_blank" rel="noreferrer">{link.href.replace(/^https:\/\/(www\.)?/, "")}</a></dd></div>)}
                {contact.notes && <div><dt>note</dt><dd>{contact.notes}</dd></div>}
              </dl>
            </div>
          </div>
        ) : <p className="pm-empty">No Contact Selected</p>}
        <footer className="pm-footer">
          {draft ? <>
            {draft.id && <button type="button" className="pm-button" data-kind="danger" onClick={() => setConfirm(true)}>Delete</button>}
            <button type="button" className="pm-button ml-auto" onClick={() => setDraft(null)}>Cancel</button>
            <button type="button" className="pm-button" data-kind="primary" disabled={!draft.name.trim()} onClick={save}>Done</button>
          </> : <>
            <button type="button" className="pm-button ml-auto" disabled={!contact} onClick={() => contact && saveVCard(contact)}><Share className="size-3.5" />Share</button>
            <button type="button" className="pm-button" disabled={!contact || isOwner} title={isOwner ? "This card belongs to the site" : undefined} onClick={() => contact && setDraft(contact)}>Edit</button>
          </>}
        </footer>
        {confirm && draft && (
          <Alert
            title={`Delete the card for "${draft.name}"?`}
            message="This cannot be undone."
            action="Delete"
            onCancel={() => setConfirm(false)}
            onAction={() => {
              book.remove(draft.id);
              setSelected(ownerContact.id);
              setDraft(null);
              setConfirm(false);
            }}
          />
        )}
      </section>
    </div>
  );
}

/* --- Calendar --------------------------------------------------------------- */

type Cal = ReturnType<typeof useCalendar>;
/** One hour of the day and week views, in pixels. */
const HOUR = 44;
const scrollToMorning = (node: HTMLDivElement | null) => {
  if (!node || node.dataset.ready) return;
  node.dataset.ready = "1";
  node.scrollTop = 7 * HOUR;
};
const isWeekend = (date: Date) => date.getDay() === 0 || date.getDay() === 6;
const fullDate = (date: Date) => date.toLocaleDateString("en-US", { dateStyle: "full" });

function MonthView({ cal, onCreate, onEdit }: { cal: Cal; onCreate: (date: Date) => void; onEdit: (event: Appointment) => void }) {
  return (
    <div className="pm-month">
      <div className="pm-weekdays" aria-hidden="true">{weekdayNames.map((day) => <span key={day}>{day.slice(0, 3)}</span>)}</div>
      <div className="pm-month-grid">
        {monthGrid(cal.month).map((date) => {
          const events = cal.on(date);
          const selected = cal.isSelected(date);
          return (
            <div key={dayKey(date)} className="pm-day" data-out={date.getMonth() !== cal.month.getMonth()} data-weekend={isWeekend(date)} data-selected={selected} onClick={() => cal.select(date)} onDoubleClick={() => onCreate(date)}>
              <button
                type="button"
                className="pm-day-number"
                data-today={cal.isToday(date)}
                aria-pressed={selected}
                aria-label={`${fullDate(date)}, ${events.length} ${events.length === 1 ? "event" : "events"}`}
                onClick={(event) => {
                  event.stopPropagation();
                  if (selected) onCreate(date);
                  else cal.select(date);
                }}
              >
                {date.getDate() === 1 ? date.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : date.getDate()}
              </button>
              {events.slice(0, 3).map((entry) => (
                <button key={entry.id} type="button" className="pm-event" data-allday={!entry.time} onClick={(event) => { event.stopPropagation(); onEdit(entry); }} onDoubleClick={(event) => event.stopPropagation()}>
                  <i />
                  <span>{entry.title}</span>
                  {entry.time && <time>{timeLabel(entry.time)}</time>}
                </button>
              ))}
              {events.length > 3 && <span className="pm-more">{events.length - 3} more</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The day and week views: one column of hours per day, with events placed by time. */
function HourGrid({ cal, days, onCreate, onEdit }: { cal: Cal; days: Date[]; onCreate: (date: Date, time?: string) => void; onEdit: (event: Appointment) => void }) {
  const now = cal.today.getHours() + cal.today.getMinutes() / 60;
  const columns = { "--days": days.length, "--hour": `${HOUR}px` } as CSSProperties;
  return (
    <div className="pm-hours" style={columns}>
      <div className="pm-hours-head">
        <span />
        {days.map((date) => (
          <button key={dayKey(date)} type="button" data-today={cal.isToday(date)} aria-label={fullDate(date)} onClick={() => cal.select(date)}>
            {date.toLocaleDateString("en-US", { weekday: "short" })} <b>{date.getDate()}</b>
          </button>
        ))}
      </div>
      <div className="pm-hours-allday">
        <span>all-day</span>
        {days.map((date) => (
          <div key={dayKey(date)} onDoubleClick={() => onCreate(date)}>
            {cal.on(date).filter((entry) => !entry.time).map((entry) => (
              <button key={entry.id} type="button" className="pm-event" data-allday="true" onClick={() => onEdit(entry)} onDoubleClick={(event) => event.stopPropagation()}><span>{entry.title}</span></button>
            ))}
          </div>
        ))}
      </div>
      <div ref={scrollToMorning} className="pm-scroll">
        <div className="pm-hours-grid" style={{ height: 24 * HOUR }}>
          <div className="pm-hours-labels" aria-hidden="true">
            {Array.from({ length: 23 }, (_, index) => <span key={index} style={{ top: (index + 1) * HOUR }}>{timeLabel(timeOf(index + 1)).replace(":00", "")}</span>)}
          </div>
          {days.map((date) => (
            <div
              key={dayKey(date)}
              className="pm-hours-day"
              data-weekend={isWeekend(date)}
              onDoubleClick={(event) => {
                if (event.target !== event.currentTarget) return;
                const top = event.clientY - event.currentTarget.getBoundingClientRect().top;
                onCreate(date, timeOf(Math.min(23, Math.floor(top / HOUR * 2) / 2)));
              }}
            >
              {layoutDay(cal.on(date)).map(({ event: entry, start, end, lane, lanes }) => (
                <button
                  key={entry.id}
                  type="button"
                  className="pm-block"
                  style={{ top: start * HOUR, height: (end - start) * HOUR - 1, left: `${lane / lanes * 100}%`, width: `calc(${100 / lanes}% - 2px)` }}
                  onClick={() => onEdit(entry)}
                >
                  <b>{entry.title}</b>
                  {timeLabel(entry.time)}{entry.where && `, ${entry.where}`}
                </button>
              ))}
              {cal.isToday(date) && <i className="pm-now" style={{ top: now * HOUR }} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function EventSheet({ draft, setDraft, onSave, onDelete, onClose }: { draft: Appointment; setDraft: (draft: Appointment) => void; onSave: () => void; onDelete: () => void; onClose: () => void }) {
  const set = (key: keyof Appointment) => (event: { target: { value: string } }) => setDraft({ ...draft, [key]: event.target.value });
  return (
    <div className="pm-layer" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <form
        className="pm-sheet"
        aria-label={draft.id ? "Edit event" : "New event"}
        onSubmit={(event) => { event.preventDefault(); if (draft.date) onSave(); }}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <input autoFocus className="pm-event-title" aria-label="Title" placeholder="New Event" value={draft.title} onChange={set("title")} />
        <input className="pm-input" aria-label="Location" placeholder="Add Location" value={draft.where ?? ""} onChange={set("where")} />
        <label className="pm-field">all-day
          <input type="checkbox" className="size-4 justify-self-start accent-[#ff3b30]" checked={!draft.time} onChange={(event) => setDraft({ ...draft, time: event.target.checked ? "" : "09:00", end: event.target.checked ? "" : "10:00" })} />
        </label>
        <label className="pm-field">date<input type="date" required className="pm-input" value={draft.date} onChange={set("date")} /></label>
        {draft.time && <>
          <label className="pm-field">starts<input type="time" className="pm-input" value={draft.time} onChange={set("time")} /></label>
          <label className="pm-field">ends<input type="time" className="pm-input" value={draft.end ?? ""} onChange={set("end")} /></label>
        </>}
        <textarea className="pm-input" rows={3} aria-label="Notes" placeholder="Add Notes" value={draft.notes ?? ""} onChange={set("notes")} />
        <div className="pm-sheet-buttons">
          {draft.id && <button type="button" className="pm-button mr-auto" data-kind="danger" onClick={onDelete}>Delete</button>}
          <button type="button" className="pm-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="pm-button" data-kind="primary">{draft.id ? "Done" : "Add"}</button>
        </div>
      </form>
    </div>
  );
}

export function Calendar() {
  const cal = useCalendar();
  const [draft, setDraft] = useState<Appointment | null>(null);
  const create = (date: Date, time = "") => setDraft(blankAppointment(dayKey(date), time));
  const todays = cal.on(cal.selected);

  return (
    <div className="app-ref pm pm-calendar @container">
      <header data-drag-region className="pm-bar pm-bar-inset">
        <ToolButton label="New event" onClick={() => create(cal.selected, cal.view === "Month" ? "" : "09:00")}><Plus className="size-[18px]" /></ToolButton>
        <div className="mx-auto"><Segmented label="Calendar view" options={calendarViews} value={cal.view} onChange={cal.setView} /></div>
        <ToolButton label="Export calendar file" disabled={!cal.events.length} onClick={() => saveCalendarFile(cal.events)}><Share className="size-4" /></ToolButton>
      </header>
      <div className="pm-cal-title">
        <h2>
          <b>{cal.selected.toLocaleDateString("en-US", cal.view === "Day" ? { month: "long", day: "numeric" } : { month: "long" })}{cal.view === "Day" && ","}</b>{" "}
          <span>{cal.selected.getFullYear()}</span>
        </h2>
        <small className="pm-today">
          <ToolButton label={`Previous ${cal.view.toLowerCase()}`} onClick={() => cal.shift(-1)}><ChevronLeft className="size-4" /></ToolButton>
          <button type="button" className="pm-button" onClick={() => cal.select(cal.today)}>Today</button>
          <ToolButton label={`Next ${cal.view.toLowerCase()}`} onClick={() => cal.shift(1)}><ChevronRight className="size-4" /></ToolButton>
        </small>
      </div>
      <div className="flex min-h-0 flex-1">
        {cal.view === "Month"
          ? <MonthView cal={cal} onCreate={create} onEdit={setDraft} />
          : <HourGrid key={cal.view} cal={cal} days={cal.view === "Week" ? weekOf(cal.selected) : [cal.selected]} onCreate={create} onEdit={setDraft} />}
        {cal.view === "Day" && (
          <aside className="pm-inspector" aria-label="Month and events">
            <div className="pm-mini">
              {weekdayNames.map((day) => <span key={day}>{day[0]}</span>)}
              {monthGrid(cal.month).map((date) => (
                <button key={dayKey(date)} type="button" data-out={date.getMonth() !== cal.month.getMonth()} data-today={cal.isToday(date)} aria-pressed={cal.isSelected(date)} aria-label={fullDate(date)} onClick={() => cal.select(date)}>
                  {date.getDate()}
                </button>
              ))}
            </div>
            <div className="pm-agenda">
              <h3 className="font-semibold">{cal.selected.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</h3>
              {todays.map((entry) => (
                <button key={entry.id} type="button" onClick={() => setDraft(entry)}>
                  <b className="font-semibold">{entry.title}</b>
                  <small>{entry.time ? timeLabel(entry.time) : "all-day"}{entry.where && `, ${entry.where}`}</small>
                </button>
              ))}
              {!todays.length && <p>No Events</p>}
            </div>
          </aside>
        )}
      </div>
      {draft && (
        <EventSheet
          draft={draft}
          setDraft={setDraft}
          onClose={() => setDraft(null)}
          onDelete={() => { cal.remove(draft.id); setDraft(null); }}
          onSave={() => {
            cal.save(draft);
            cal.select(fromKey(draft.date));
            setDraft(null);
          }}
        />
      )}
    </div>
  );
}

/* --- Reminders -------------------------------------------------------------- */

const smartTiles = [
  { name: "Today", color: "#007aff", Icon: CalendarDays },
  { name: "Scheduled", color: "#ff3b30", Icon: CalendarIcon },
  { name: "All", color: "#5b626a", Icon: Inbox },
  { name: "Flagged", color: "#ff9500", Icon: Flag },
  { name: "Completed", color: "#8e8e93", Icon: Check },
] as const;
type RemindersView = (typeof smartTiles)[number]["name"] | (typeof reminderLists)[number]["name"];
const tile = (color: string) => ({ "--tile": color }) as CSSProperties;
const listColor = (item: Reminder) => reminderLists.find((list) => list.name === listOf(item))?.color ?? "#ff9500";

export function Reminders() {
  const tasks = useReminders();
  const [view, setView] = useState<RemindersView>("All");
  const [pane, setPane] = useState<Pane>("side");
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [showDone, setShowDone] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const entry = useRef<HTMLInputElement>(null);

  const smart = smartTiles.find((item) => item.name === view);
  const list = reminderLists.find((item) => item.name === view);
  const inList = list ? tasks.items.filter((item) => listOf(item) === list.name) : [];
  const needle = query.trim().toLowerCase();
  const rows = needle ? tasks.items.filter((item) => item.title.toLowerCase().includes(needle))
    : smart ? tasks.smart[smart.name]
    : inList.filter((item) => showDone || !item.done);
  const doneInList = inList.filter((item) => item.done).length;
  const color = needle ? "#5b626a" : smart?.color ?? list?.color ?? "#ff9500";
  const title = needle ? `Results for "${query.trim()}"` : view;
  const canAdd = !needle && view !== "Completed";

  const show = (next: RemindersView) => {
    setView(next);
    setQuery("");
    setSelected(null);
    setPane("main");
  };
  const add = () => {
    tasks.add(draft, {
      ...(view === "Today" || view === "Scheduled" ? { due: tasks.todayKey } : {}),
      ...(view === "Flagged" ? { flagged: true } : {}),
      ...(list && list.name !== "Reminders" ? { list: list.name } : {}),
    });
    setDraft("");
  };

  return (
    <div className="app-ref pm pm-split pm-reminders @container" data-pane={needle ? "main" : pane} style={tile(color)}>
      <aside className="pm-side" aria-label="Lists">
        <div data-drag-region className="pm-side-top" />
        <SearchField label="Search reminders" value={query} onChange={setQuery} />
        <div className="pm-scroll">
          <div className="pm-tiles">
            {smartTiles.map(({ name, color: tint, Icon }) => (
              <button key={name} type="button" className="pm-tile" style={tile(tint)} aria-current={view === name && !needle ? "true" : undefined} onClick={() => show(name)}>
                <i><Icon aria-hidden="true" className="size-3.5" strokeWidth={2.5} /></i>
                <b>{tasks.smart[name].length}</b>
                <span>{name}</span>
              </button>
            ))}
          </div>
          <p className="pm-side-heading">My Lists</p>
          {reminderLists.map((item) => (
            <button key={item.name} type="button" className="pm-source" aria-current={view === item.name && !needle ? "true" : undefined} onClick={() => show(item.name)}>
              <span className="pm-list-dot" style={tile(item.color)}><List aria-hidden="true" className="size-3" strokeWidth={3} /></span>
              <span className="truncate">{item.name}</span>
              <span>{tasks.items.filter((task) => listOf(task) === item.name && !task.done).length}</span>
            </button>
          ))}
        </div>
      </aside>

      <section className="pm-main" aria-label={title}>
        <header data-drag-region className="pm-bar">
          <button type="button" className="pm-back" onClick={() => { setQuery(""); setPane("side"); }}><ChevronLeft className="size-5" />Lists</button>
          <div className="ml-auto flex items-center gap-0.5">
            {view === "Completed" && !needle && <button type="button" className="pm-button" disabled={!rows.length} onClick={() => setConfirm(true)}>Clear</button>}
            {canAdd && <ToolButton label="New reminder" onClick={() => entry.current?.focus()}><Plus className="size-[18px]" /></ToolButton>}
          </div>
        </header>
        <h2 className="pm-rem-title"><b className="min-w-0 truncate">{title}</b><span>{rows.length}</span></h2>
        {list && !needle && doneInList > 0 && (
          <p className="flex gap-2 px-5 pb-1 text-xs text-[#8e8e93]">
            {doneInList} Completed
            <button type="button" className="text-[var(--tile)]" onClick={() => setShowDone(!showDone)}>{showDone ? "Hide" : "Show"}</button>
          </p>
        )}
        <ul className="pm-scroll pb-4">
          {rows.map((item) => (
            <li key={item.id} className="pm-rem" data-done={item.done} style={tile(listColor(item))}>
              <button type="button" role="checkbox" aria-checked={item.done} aria-label={`Completed: ${item.title}`} className="pm-rem-check" onClick={() => tasks.update(item.id, { done: !item.done })} />
              <div onFocus={() => setSelected(item.id)}>
                <input
                  className="pm-rem-text"
                  aria-label="Reminder"
                  value={item.title}
                  onChange={(event) => tasks.update(item.id, { title: event.target.value })}
                  onBlur={() => !item.title.trim() && tasks.remove(item.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") entry.current?.focus();
                  }}
                />
                {(item.due || item.flagged || !list) && (
                  <p className="pm-rem-meta">
                    {!list && <span>{listOf(item)}</span>}
                    {item.due && <span data-overdue={tasks.isOverdue(item)}>{dueLabel(item.due)}</span>}
                    {item.flagged && <Flag aria-label="Flagged" className="size-3.5 fill-[#ff9500] text-[#ff9500]" />}
                  </p>
                )}
                {selected === item.id && (
                  <div className="pm-rem-tools">
                    <input type="date" className="pm-chip" aria-label="Due date" value={item.due ?? ""} onChange={(event) => tasks.update(item.id, { due: event.target.value || undefined })} />
                    <select className="pm-chip" aria-label="List" value={listOf(item)} onChange={(event) => tasks.update(item.id, { list: event.target.value })}>
                      {reminderLists.map((option) => <option key={option.name}>{option.name}</option>)}
                    </select>
                    <button type="button" className="pm-chip" aria-pressed={!!item.flagged} onClick={() => tasks.update(item.id, { flagged: !item.flagged })}><Flag className="size-3" />Flag</button>
                    <button type="button" className="pm-chip" onClick={() => tasks.remove(item.id)}><Trash2 className="size-3" />Delete</button>
                  </div>
                )}
              </div>
            </li>
          ))}
          {canAdd && (
            <li className="pm-rem">
              <span aria-hidden="true" className="pm-rem-check border-dashed" />
              <div>
                <input
                  ref={entry}
                  className="pm-rem-text"
                  aria-label="New reminder"
                  placeholder="New Reminder"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={add}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") add();
                  }}
                />
              </div>
            </li>
          )}
          {!rows.length && !canAdd && <li className="pm-empty py-16">{needle ? "No Results" : "No Reminders"}</li>}
        </ul>
        {confirm && (
          <Alert
            title="Clear all completed reminders?"
            message="They are removed from every list. This cannot be undone."
            action="Clear"
            onCancel={() => setConfirm(false)}
            onAction={() => { tasks.clearCompleted(); setConfirm(false); }}
          />
        )}
      </section>
    </div>
  );
}

/* --- Freeform --------------------------------------------------------------- */

type BoardTool = "pen" | "marker" | "eraser" | "line" | "rect" | "ellipse";
type Point = { x: number; y: number };
const boardTools: { id: BoardTool; label: string; icon: ReactNode }[] = [
  { id: "pen", label: "Pen", icon: <PenLine className="size-4" /> },
  { id: "marker", label: "Marker", icon: <Highlighter className="size-4" /> },
  { id: "eraser", label: "Eraser: removes a whole mark", icon: <Eraser className="size-4" /> },
  { id: "line", label: "Line", icon: <Minus className="size-4 -rotate-45" /> },
  { id: "rect", label: "Rectangle", icon: <Square className="size-4" /> },
  { id: "ellipse", label: "Oval", icon: <Circle className="size-4" /> },
];
const inks = ["#1d1d1f", "#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#007aff", "#af52de"];
const inkNames = ["Black", "Red", "Orange", "Yellow", "Green", "Blue", "Purple"];
const penWidths = [2, 4, 8];
const round = (value: number) => Math.round(value * 10) / 10;

/** A line, rectangle or oval between two corners, as an SVG path. */
function shapePath(tool: BoardTool, a: Point, b: Point) {
  if (tool === "line") return `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
  if (tool === "rect") return `M ${a.x} ${a.y} H ${b.x} V ${b.y} H ${a.x} Z`;
  const rx = round(Math.abs(b.x - a.x) / 2);
  const ry = round(Math.abs(b.y - a.y) / 2);
  return `M ${Math.min(a.x, b.x)} ${round((a.y + b.y) / 2)} a ${rx} ${ry} 0 1 0 ${rx * 2} 0 a ${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`;
}

export function Freeform() {
  const board = useBoard();
  const [tool, setTool] = useState<BoardTool>("pen");
  const [color, setColor] = useState(inks[5]);
  const [width, setWidth] = useState(4);
  const [filled, setFilled] = useState(false);
  const [draft, setDraft] = useState<Stroke | null>(null);
  const [confirm, setConfirm] = useState(false);
  const progress = useRef<{ stroke: Stroke; start: Point } | null>(null);
  const pointer = useRef<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const isShape = tool === "rect" || tool === "ellipse";

  const pointAt = (event: PointerEvent<SVGSVGElement>): Point | null => {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return null;
    const spot = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return { x: round(spot.x), y: round(spot.y) };
  };
  const eraseAt = (event: PointerEvent<SVGSVGElement>) => {
    const index = document.elementFromPoint(event.clientX, event.clientY)?.getAttribute("data-index");
    if (index) board.removeAt(Number(index));
  };
  const finish = (event: PointerEvent<SVGSVGElement>) => {
    if (pointer.current !== event.pointerId) return;
    const done = progress.current?.stroke;
    pointer.current = null;
    progress.current = null;
    setDraft(null);
    if (done) board.add(done);
  };

  return (
    <div
      className="app-ref pm pm-freeform @container"
      onKeyDown={(event) => {
        if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z") return;
        event.preventDefault();
        if (event.shiftKey) board.redo();
        else if (board.canUndo) board.undo();
      }}
    >
      <div data-drag-region className="pm-board-bar">
        <div className="pm-pill" role="toolbar" aria-label="Drawing tools">
          {boardTools.map((item) => (
            <button key={item.id} type="button" className="pm-pill-tool" title={item.label} aria-label={item.label} aria-pressed={tool === item.id} onClick={() => setTool(item.id)}>{item.icon}</button>
          ))}
          <hr />
          <button type="button" className="pm-pill-tool" title="Undo" aria-label="Undo" disabled={!board.canUndo} onClick={board.undo}><Undo2 className="size-4" /></button>
          <button type="button" className="pm-pill-tool" title="Redo" aria-label="Redo" disabled={!board.canRedo} onClick={board.redo}><Redo2 className="size-4" /></button>
          <button type="button" className="pm-pill-tool" title="Clear the board" aria-label="Clear the board" disabled={!board.strokes.length} onClick={() => setConfirm(true)}><Trash2 className="size-4" /></button>
          <button
            type="button"
            className="pm-pill-tool"
            title="Export as SVG"
            aria-label="Export as SVG"
            disabled={!board.strokes.length}
            onClick={() => svg.current && downloadFile(new Blob([new XMLSerializer().serializeToString(svg.current)], { type: "image/svg+xml" }), "Board.svg")}
          >
            <Share className="size-4" />
          </button>
        </div>
        {tool !== "eraser" && (
          <div className="pm-pill" role="toolbar" aria-label="Colour and size">
            {inks.map((ink, index) => <button key={ink} type="button" className="pm-ink" style={{ background: ink }} title={inkNames[index]} aria-label={inkNames[index]} aria-pressed={color === ink} onClick={() => setColor(ink)} />)}
            <hr />
            {penWidths.map((size) => (
              <button key={size} type="button" className="pm-pill-tool" title={`Line width ${size}`} aria-label={`Line width ${size}`} aria-pressed={width === size} onClick={() => setWidth(size)}>
                <span className="rounded-full bg-current" style={{ width: size + 3, height: size + 3 }} />
              </button>
            ))}
            {isShape && <>
              <hr />
              <button type="button" className="pm-pill-tool w-auto px-2 text-xs font-medium" aria-pressed={filled} onClick={() => setFilled(!filled)}>Fill</button>
            </>}
          </div>
        )}
      </div>
      <div className="pm-board">
        {!board.strokes.length && !draft && <p className="pm-board-hint">Draw anything<small>Your board is kept in this browser.</small></p>}
        <svg
          ref={svg}
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Drawing board"
          viewBox={`0 0 ${BOARD.width} ${BOARD.height}`}
          data-tool={tool}
          tabIndex={-1}
          onPointerDown={(event) => {
            if (event.button !== 0 || pointer.current !== null) return;
            const start = pointAt(event);
            if (!start) return;
            pointer.current = event.pointerId;
            if (tool === "eraser") return eraseAt(event);
            event.currentTarget.setPointerCapture(event.pointerId);
            const stroke: Stroke = tool === "marker" ? { color, width: width * 4, opacity: 0.4, path: "" } : { color, width, path: "" };
            if (isShape && filled) stroke.fill = `${color}33`;
            stroke.path = tool === "pen" || tool === "marker" ? `M ${start.x} ${start.y} l .01 .01` : shapePath(tool, start, start);
            progress.current = { stroke, start };
            setDraft(stroke);
          }}
          onPointerMove={(event) => {
            if (pointer.current !== event.pointerId) return;
            if (tool === "eraser") return eraseAt(event);
            const next = pointAt(event);
            const current = progress.current;
            if (!next || !current) return;
            const path = tool === "pen" || tool === "marker" ? `${current.stroke.path} L ${next.x} ${next.y}` : shapePath(tool, current.start, next);
            progress.current = { start: current.start, stroke: { ...current.stroke, path } };
            setDraft(progress.current.stroke);
          }}
          onPointerUp={finish}
          onPointerCancel={finish}
          onLostPointerCapture={finish}
        >
          {[...board.strokes, ...(draft ? [draft] : [])].map((stroke, index) => (
            <g key={index}>
              <path d={stroke.path} stroke={stroke.color} strokeWidth={stroke.width ?? 3} opacity={stroke.opacity} fill={stroke.fill ?? "none"} strokeLinecap="round" strokeLinejoin="round" />
              {tool === "eraser" && <path d={stroke.path} data-index={index} stroke="transparent" strokeWidth={Math.max(18, stroke.width ?? 3)} fill={stroke.fill ? "transparent" : "none"} />}
            </g>
          ))}
        </svg>
      </div>
      {confirm && (
        <Alert title="Clear the whole board?" message="You can bring it back with Undo while the app stays open." action="Clear" onCancel={() => setConfirm(false)} onAction={() => { board.clear(); setConfirm(false); }} />
      )}
    </div>
  );
}

/* --- TextEdit --------------------------------------------------------------- */

const blockStyles: [string, string][] = [["div", "Body"], ["h1", "Title"], ["h2", "Heading"], ["h3", "Subheading"]];
const alignments = [
  { value: "left", command: "justifyLeft", label: "Align left", icon: <AlignLeft className="size-3.5" /> },
  { value: "center", command: "justifyCenter", label: "Centre", icon: <AlignCenter className="size-3.5" /> },
  { value: "right", command: "justifyRight", label: "Align right", icon: <AlignRight className="size-3.5" /> },
  { value: "justify", command: "justifyFull", label: "Justify", icon: <AlignJustify className="size-3.5" /> },
];

export function TextEdit() {
  const doc = useRichDocument();
  const [color, setColor] = useState("#000000");
  const [confirm, setConfirm] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const { format } = doc;
  const listKind = format.bullets ? "ul" : format.numbers ? "ol" : "";
  const marks = [
    { command: "bold", label: "Bold", on: format.bold, icon: <Bold className="size-3.5" strokeWidth={3} /> },
    { command: "italic", label: "Italic", on: format.italic, icon: <Italic className="size-3.5" /> },
    { command: "underline", label: "Underline", on: format.underline, icon: <Underline className="size-3.5" /> },
  ];

  return (
    <div className="app-ref pm pm-textedit @container">
      <header data-drag-region className="pm-bar pm-bar-inset">
        <div className="pm-doc-title">
          <input aria-label="Document name" placeholder="Untitled" value={doc.name} onChange={(event) => doc.rename(event.target.value)} />
          {!doc.isEmpty && <small>Saved in this browser</small>}
        </div>
        <div className="ml-auto flex items-center gap-0.5">
          <ToolButton label="New document" onClick={() => doc.isEmpty ? doc.newDocument() : setConfirm(true)}><FilePlus className="size-4" /></ToolButton>
          <ToolButton label="Open a text or HTML file" onClick={() => file.current?.click()}><FolderOpen className="size-4" /></ToolButton>
          <ToolButton label="Print" disabled={doc.isEmpty} onClick={doc.print}><Printer className="size-4" /></ToolButton>
          <ToolButton label="Save as a web page, with formatting" disabled={doc.isEmpty} onClick={() => doc.save(doc.name || "Untitled", "html")}><Download className="size-4" /><span className="text-[11px]">HTML</span></ToolButton>
          <ToolButton label="Save as plain text" disabled={doc.isEmpty} onClick={() => doc.save(doc.name || "Untitled", "txt")}><Download className="size-4" /><span className="text-[11px]">TXT</span></ToolButton>
        </div>
      </header>
      <div className="pm-format" role="toolbar" aria-label="Format">
        <select aria-label="Paragraph style" value={format.block} onChange={(event) => doc.exec("formatBlock", event.target.value)}>
          {blockStyles.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select aria-label="Font" value={format.font || "Helvetica"} onChange={(event) => doc.exec("fontName", event.target.value)}>
          {fontFaces.map((face) => <option key={face}>{face}</option>)}
        </select>
        <select aria-label="Font size" value={fontSizes.includes(format.size) ? format.size : ""} onChange={(event) => doc.setSize(Number(event.target.value))}>
          <option value="" hidden>{format.size || ""}</option>
          {fontSizes.map((points) => <option key={points}>{points}</option>)}
        </select>
        <input type="color" className="pm-swatch" aria-label="Text colour" title="Text colour" value={color} onChange={(event) => { setColor(event.target.value); doc.exec("foreColor", event.target.value); }} />
        <div role="group" aria-label="Style" className="pm-seg">
          {marks.map((mark) => <button key={mark.command} type="button" title={mark.label} aria-label={mark.label} aria-pressed={mark.on} onMouseDown={keepFocus} onClick={() => doc.exec(mark.command)}>{mark.icon}</button>)}
        </div>
        <div role="group" aria-label="Alignment" className="pm-seg">
          {alignments.map((item) => <button key={item.value} type="button" title={item.label} aria-label={item.label} aria-pressed={format.align === item.value} onMouseDown={keepFocus} onClick={() => doc.exec(item.command)}>{item.icon}</button>)}
        </div>
        <select
          aria-label="List style"
          value={listKind}
          onChange={(event) => {
            const next = event.target.value;
            // Each list command toggles: run the new one, or the current one again to turn lists off.
            if (next !== listKind) doc.exec((next || listKind) === "ul" ? "insertUnorderedList" : "insertOrderedList");
          }}
        >
          <option value="">No list</option>
          <option value="ul">• Bullets</option>
          <option value="ol">1. Numbers</option>
        </select>
      </div>
      <div className="pm-ruler" aria-hidden="true">
        {Array.from({ length: 16 }, (_, index) => <span key={index} style={{ left: 23 + (index + 1) * 96 }}>{index + 1}</span>)}
      </div>
      <div className="pm-scroll cursor-text" onClick={(event) => { if (event.target === event.currentTarget) doc.focus(); }}>
        <div {...doc.editorProps} className="pm-page" />
      </div>
      <p className="pm-count">{doc.words} {doc.words === 1 ? "word" : "words"}</p>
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
      {confirm && (
        <Alert title="Start a new document?" message="The text in this document will be cleared. Save a copy first if you want to keep it." action="New" onCancel={() => setConfirm(false)} onAction={() => { doc.newDocument(); setConfirm(false); }} />
      )}
    </div>
  );
}
