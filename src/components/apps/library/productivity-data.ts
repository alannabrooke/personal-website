"use client";

/**
 * State and helpers shared by the Mac and Windows versions of Messages, Contacts,
 * Calendar, Reminders, Freeform and TextEdit. Both desktops read and write the
 * same storage keys here, so a visitor's data follows them across.
 */

import { useEffect, useRef, useState, type ClipboardEvent } from "react";
import { githubLink, linkedinLink, profile } from "@/data/content";
import { dayKey, noEvents, readEvents, type CalendarEvent } from "./shared";
import { useLibraryStorage, listOf as readList } from "./storage";
import { downloadFile } from "./ui";

const newId = () => crypto.randomUUID();
const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);
export const fromKey = (key: string) => {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
};
export const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
export const clock = (time: number | Date) => new Date(time).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/* --- Messages -------------------------------------------------------------- */

export type Message = { id: string; text: string; time: number; from?: "them" };
type Threads = Record<string, Message[]>;
const emptyThreads: Threads = { Personal: [], Studio: [] };
const builtIn = ["Personal", "Studio"];

/** The one conversation that answers back, with canned replies. */
export const hostThread = profile.name.split(" ")[0];
export const emoticons = ["🙂", "😉", "😄", "😛", "🙁", "😮", "❤️", "👍"];

const replies: [RegExp, string][] = [
  [/\b(project|work|portfolio|case stud)/i, "The Projects folder on the desktop has the work. Open it and pick anything that looks interesting."],
  [/\b(resume|résumé|cv|experience|hire|hiring|job)/i, "Résumé.pdf is on the desktop. Double-click it to read it or download a copy."],
  [/\b(contact|email|e-mail|mail|reach|talk|call)/i, `The Mail app is the fastest way to reach ${hostThread} for real. This chat only answers automatically.`],
  [/\b(linkedin|github|social|links?)\b/i, `LinkedIn: ${linkedinLink.href} and GitHub: ${githubLink.href}`],
  [/\b(who|about|yourself|you)\b/i, `${profile.name} is a ${profile.title} based in ${profile.location}. ${profile.tagline}`],
  [/\b(hi|hello|hey|oi|ola|olá|yo)\b/i, `Hi! This is an automatic reply from ${hostThread}'s desktop. Ask about projects, the résumé, or how to get in touch.`],
  [/\b(thanks|thank you|cheers|obrigad)/i, "You're welcome! Enjoy looking around."],
];

function autoReply(text: string) {
  return replies.find(([pattern]) => pattern.test(text))?.[1]
    ?? "This is an automatic reply, so I only know a few topics. Try: projects, résumé, contact or about.";
}

export function useMessages() {
  const [threads, setThreads] = useLibraryStorage("messages", emptyThreads);
  const [typing, setTyping] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const names = [hostThread, ...Object.keys(threads).filter((name) => name !== hostThread)];
  const push = (name: string, message: Omit<Message, "id" | "time">) =>
    setThreads((current) => ({ ...current, [name]: [...(current[name] ?? []), { id: newId(), time: Date.now(), ...message }] }));

  return {
    names,
    typing,
    /** Only the host conversation replies; the rest are notes to yourself. */
    isOnline: (name: string) => name === hostThread,
    canRemove: (name: string) => name !== hostThread && !builtIn.includes(name),
    thread: (name: string): Message[] => threads[name] ?? [],
    send(name: string, raw: string) {
      const text = raw.trim();
      if (!text) return;
      push(name, { text });
      if (name !== hostThread) return;
      setTyping(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        push(hostThread, { text: autoReply(text), from: "them" });
        setTyping(false);
      }, 1100);
    },
    /** Adds a conversation and returns the name it was stored under. */
    add(raw: string) {
      const name = raw.trim().slice(0, 40);
      if (name) setThreads((current) => ({ ...current, [name]: current[name] ?? [] }));
      return name;
    },
    clear: (name: string) => setThreads((current) => ({ ...current, [name]: [] })),
    remove: (name: string) => setThreads((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== name))),
  };
}

/** A plain text copy of a conversation, for saving. */
export function saveTranscript(name: string, messages: Message[]) {
  const lines = messages.map((message) => `[${new Date(message.time).toLocaleString("en-US")}] ${message.from ? name : "You"}: ${message.text}`);
  downloadFile(new Blob([`Conversation with ${name}\n\n${lines.join("\n")}\n`], { type: "text/plain;charset=utf-8" }), `${name}.txt`);
}

/* --- Contacts -------------------------------------------------------------- */

export type Contact = { id: string; name: string; email: string; phone: string; company?: string; notes?: string };
/** The site owner's card. It is always shown from here, never from storage, and cannot be edited. */
export const ownerContact: Contact = { id: "portfolio", name: profile.name, email: "", phone: "", company: profile.title, notes: `${profile.location}. ${profile.tagline}` };
export const ownerLinks = [linkedinLink, githubLink];
export const blankContact: Contact = { id: "", name: "", email: "", phone: "", company: "", notes: "" };
const defaultContacts: Contact[] = [ownerContact];
const isText = (value: unknown) => typeof value === "string";
/** Saved cards with the fields the list sorts, searches and shows. Anything else is dropped. */
const readContacts = readList<Contact>((item) => isText(item.id) && isText(item.name) && isText(item.email) && isText(item.phone));

export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";

export function useContacts() {
  const [stored, setStored] = useLibraryStorage("contacts", defaultContacts, readContacts);
  const contacts = stored
    .map((entry) => entry.id === ownerContact.id ? ownerContact : entry)
    .toSorted((a, b) => a.name.localeCompare(b.name));

  return {
    contacts,
    /** Saves a new or edited contact and returns its id. */
    save(draft: Contact) {
      const entry = { ...draft, id: draft.id || newId(), name: draft.name.trim() };
      setStored((current) => draft.id ? current.map((item) => item.id === draft.id ? entry : item) : [...current, entry]);
      return entry.id;
    },
    remove: (id: string) => setStored((current) => current.filter((entry) => entry.id !== id || id === ownerContact.id)),
  };
}

export const matchContacts = (contacts: Contact[], query: string) => {
  const needle = query.trim().toLowerCase();
  return needle ? contacts.filter((entry) => `${entry.name} ${entry.email} ${entry.phone} ${entry.company ?? ""}`.toLowerCase().includes(needle)) : contacts;
};

/** Escapes text for vCard and iCalendar files. */
const escape = (value: string) => value.replace(/([\\,;])/g, "\\$1").replace(/\n/g, "\\n");

/** Downloads a contact as a vCard, which any address book can import. */
export function saveVCard(contact: Contact) {
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${escape(contact.name)}`,
    contact.company && `ORG:${escape(contact.company)}`,
    contact.email && `EMAIL:${escape(contact.email)}`,
    contact.phone && `TEL:${escape(contact.phone)}`,
    contact.notes && `NOTE:${escape(contact.notes)}`,
    ...(contact.id === ownerContact.id ? ownerLinks.map((link) => `URL:${link.href}`) : []),
    "END:VCARD",
  ].filter(Boolean);
  downloadFile(new Blob([`${lines.join("\r\n")}\r\n`], { type: "text/vcard;charset=utf-8" }), `${contact.name || "Contact"}.vcf`);
}

/* --- Calendar -------------------------------------------------------------- */

/** A calendar event. The desktop widget reads the first four fields; the rest are optional extras. */
export type Appointment = CalendarEvent & { end?: string; where?: string; notes?: string };
export type CalendarView = "Day" | "Week" | "Month";
export const calendarViews: CalendarView[] = ["Day", "Week", "Month"];
export const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const noAppointments: Appointment[] = noEvents;

/** "14:30" as hours past midnight (14.5). */
export const hoursOf = (time: string) => Number(time.slice(0, 2)) + Number(time.slice(3, 5)) / 60;
export const timeOf = (hours: number) => `${String(Math.floor(hours) % 24).padStart(2, "0")}:${String(Math.round((hours % 1) * 60)).padStart(2, "0")}`;
/** "14:30" as "2:30 PM". */
export const timeLabel = (time: string) => {
  if (!time) return "";
  const hour = Number(time.slice(0, 2));
  return `${hour % 12 || 12}:${time.slice(3, 5)} ${hour < 12 ? "AM" : "PM"}`;
};
/** When an event ends: its own end time, or an hour after it starts. */
export const endOf = (event: Appointment) => event.end && event.end > event.time ? event.end : timeOf(Math.min(hoursOf(event.time) + 1, 23.75));
export const monthGrid = (month: Date) => Array.from({ length: 42 }, (_, index) => new Date(month.getFullYear(), month.getMonth(), index + 1 - month.getDay()));
export const weekOf = (date: Date) => Array.from({ length: 7 }, (_, index) => addDays(date, index - date.getDay()));
export const blankAppointment = (date: string, time = ""): Appointment => ({ id: "", date, title: "", time, end: time ? timeOf(Math.min(hoursOf(time) + 1, 23.75)) : "", where: "", notes: "" });

export function useCalendar() {
  const [events, setEvents] = useLibraryStorage<Appointment[]>("calendar", noAppointments, readEvents);
  const [today] = useState(() => new Date());
  const [selected, setSelected] = useState(today);
  const [view, setView] = useState<CalendarView>("Month");
  const byTime = (a: Appointment, b: Appointment) => a.time.localeCompare(b.time);

  return {
    events,
    today,
    selected,
    view,
    setView,
    select: setSelected,
    /** The first day of the month on show. */
    month: new Date(selected.getFullYear(), selected.getMonth(), 1),
    isToday: (date: Date) => sameDay(date, today),
    isSelected: (date: Date) => sameDay(date, selected),
    /** Steps one day, week or month, whichever the view shows. */
    shift(offset: number) {
      setSelected(view === "Month"
        ? new Date(selected.getFullYear(), selected.getMonth() + offset, Math.min(selected.getDate(), new Date(selected.getFullYear(), selected.getMonth() + offset + 1, 0).getDate()))
        : addDays(selected, offset * (view === "Week" ? 7 : 1)));
    },
    on: (date: Date) => events.filter((event) => event.date === dayKey(date)).sort(byTime),
    save(draft: Appointment) {
      const entry = { ...draft, id: draft.id || newId(), title: draft.title.trim() || "New Event" };
      setEvents((current) => draft.id ? current.map((item) => item.id === draft.id ? entry : item) : [...current, entry]);
    },
    remove: (id: string) => setEvents((current) => current.filter((event) => event.id !== id)),
  };
}

/** Places timed events side by side where they overlap: each gets a lane, and the lane count of its group. */
export function layoutDay(events: Appointment[]) {
  const timed = events.filter((event) => event.time).map((event) => {
    const start = hoursOf(event.time);
    return { event, start, end: Math.max(hoursOf(endOf(event)), start + 0.5), lane: 0, lanes: 1 };
  });
  let group: typeof timed = [];
  let groupEnd = 0;
  const close = () => {
    const lanes = Math.max(0, ...group.map((item) => item.lane)) + 1;
    for (const item of group) item.lanes = lanes;
    group = [];
    groupEnd = 0;
  };
  for (const item of timed) {
    if (group.length && item.start >= groupEnd) close();
    const taken = new Set(group.filter((other) => other.end > item.start).map((other) => other.lane));
    while (taken.has(item.lane)) item.lane += 1;
    group.push(item);
    groupEnd = Math.max(groupEnd, item.end);
  }
  close();
  return timed;
}

/** Downloads every event as an iCalendar file, which other calendars can import. */
export function saveCalendarFile(events: Appointment[]) {
  const stamp = (date: string, time: string) => `${date.replace(/-/g, "")}T${time.replace(":", "")}00`;
  const now = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
  const lines = events.flatMap((event) => [
    "BEGIN:VEVENT",
    `UID:${event.id}@desktop-calendar`,
    `DTSTAMP:${now}`,
    `SUMMARY:${escape(event.title)}`,
    event.time ? `DTSTART:${stamp(event.date, event.time)}` : `DTSTART;VALUE=DATE:${event.date.replace(/-/g, "")}`,
    event.time && `DTEND:${stamp(event.date, endOf(event))}`,
    event.where && `LOCATION:${escape(event.where)}`,
    event.notes && `DESCRIPTION:${escape(event.notes)}`,
    "END:VEVENT",
  ].filter(Boolean));
  const file = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Desktop Calendar//EN", ...lines, "END:VCALENDAR", ""].join("\r\n");
  downloadFile(new Blob([file], { type: "text/calendar;charset=utf-8" }), "Calendar.ics");
}

/* --- Reminders ------------------------------------------------------------- */

export type Reminder = { id: string; title: string; done: boolean; due?: string; list?: string; flagged?: boolean };
export const reminderLists = [
  { name: "Reminders", color: "#ff9500" },
  { name: "Personal", color: "#34c759" },
  { name: "Work", color: "#007aff" },
] as const;
export type ReminderList = (typeof reminderLists)[number]["name"];
export const listOf = (item: Reminder): ReminderList => reminderLists.find((list) => list.name === item.list)?.name ?? "Reminders";
const noReminders: Reminder[] = [];
const readReminders = readList<Reminder>((item) => isText(item.id) && isText(item.title) && typeof item.done === "boolean");

/** "Today", "Tomorrow", "Yesterday" or a short date. */
export function dueLabel(due: string, today = new Date()) {
  const days = Math.round((fromKey(due).getTime() - fromKey(dayKey(today)).getTime()) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return fromKey(due).toLocaleDateString("en-US", { month: "short", day: "numeric", year: fromKey(due).getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

export function useReminders() {
  const [items, setItems] = useLibraryStorage("reminders", noReminders, readReminders);
  const [todayKey] = useState(() => dayKey(new Date()));
  const open = items.filter((item) => !item.done);

  return {
    items,
    todayKey,
    isOverdue: (item: Reminder) => !item.done && !!item.due && item.due < todayKey,
    /** The smart lists: what is due today or overdue, everything dated, everything open, and what is done. */
    smart: {
      Today: open.filter((item) => item.due && item.due <= todayKey),
      Scheduled: open.filter((item) => item.due).toSorted((a, b) => (a.due ?? "").localeCompare(b.due ?? "")),
      All: open,
      Flagged: open.filter((item) => item.flagged),
      Completed: items.filter((item) => item.done),
    },
    add(raw: string, extra: Partial<Reminder> = {}) {
      const title = raw.trim();
      if (title) setItems((current) => [...current, { id: newId(), title, done: false, ...extra }]);
    },
    update: (id: string, patch: Partial<Reminder>) => setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item)),
    remove: (id: string) => setItems((current) => current.filter((item) => item.id !== id)),
    clearCompleted: () => setItems((current) => current.filter((item) => !item.done)),
  };
}

/** Downloads the task list as plain text. */
export function saveTaskList(items: Reminder[]) {
  const lines = items.map((item) => `[${item.done ? "x" : " "}] ${item.title}${item.due ? ` (due ${item.due})` : ""}${item.flagged ? " !" : ""}`);
  downloadFile(new Blob([`${lines.join("\n")}\n`], { type: "text/plain;charset=utf-8" }), "Tasks.txt");
}

/* --- Freeform -------------------------------------------------------------- */

/** One mark on the board, as an SVG path in a 800x500 space. Pens, lines and shapes are all paths. */
export type Stroke = { color: string; path: string; width?: number; opacity?: number; fill?: string };
export const BOARD = { width: 800, height: 500 };
const noStrokes: Stroke[] = [];
const readStrokes = readList<Stroke>((item) => isText(item.color) && isText(item.path));

export function useBoard() {
  const [strokes, setStrokes] = useLibraryStorage("freeform", noStrokes, readStrokes);
  // Earlier and later versions of the board, for Undo and Redo while the app is open.
  const [past, setPast] = useState<Stroke[][]>([]);
  const [future, setFuture] = useState<Stroke[][]>([]);
  const change = (next: Stroke[]) => {
    setPast([...past.slice(-40), strokes]);
    setFuture([]);
    setStrokes(next);
  };

  return {
    strokes,
    canUndo: past.length > 0 || strokes.length > 0,
    canRedo: future.length > 0,
    add: (stroke: Stroke) => change([...strokes, stroke]),
    removeAt: (index: number) => change(strokes.filter((_, at) => at !== index)),
    clear: () => change(noStrokes),
    /** Steps back. On a board from an earlier visit, it takes off the last mark. */
    undo() {
      setFuture([...future, strokes]);
      setStrokes(past.at(-1) ?? strokes.slice(0, -1));
      setPast(past.slice(0, -1));
    },
    redo() {
      const next = future.at(-1);
      if (!next) return;
      setPast([...past, strokes]);
      setStrokes(next);
      setFuture(future.slice(0, -1));
    },
  };
}

/* --- TextEdit -------------------------------------------------------------- */

export type RichDoc = { name: string; html: string };
export type TextFormat = { bold: boolean; italic: boolean; underline: boolean; bullets: boolean; numbers: boolean; align: "left" | "center" | "right" | "justify"; font: string; size: number; block: string };
export const fontFaces = ["Arial", "Comic Sans MS", "Courier New", "Georgia", "Helvetica", "Tahoma", "Times New Roman", "Verdana"];
export const fontSizes = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72];
/** The sixteen colours of the WordPad colour list. */
export const textColors: [string, string][] = [
  ["Black", "#000000"], ["Maroon", "#800000"], ["Green", "#008000"], ["Olive", "#808000"],
  ["Navy", "#000080"], ["Purple", "#800080"], ["Teal", "#008080"], ["Gray", "#808080"],
  ["Silver", "#c0c0c0"], ["Red", "#ff0000"], ["Lime", "#00ff00"], ["Yellow", "#ffff00"],
  ["Blue", "#0000ff"], ["Fuchsia", "#ff00ff"], ["Aqua", "#00ffff"], ["White", "#ffffff"],
];

const escapeHtml = (text: string) => text.replace(/[&<>]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char] ?? char);
const textToHtml = (text: string) => text.split("\n").map((line) => `<div>${escapeHtml(line) || "<br>"}</div>`).join("");
const allowedTags = new Set(["A", "B", "BLOCKQUOTE", "BR", "DIV", "EM", "FONT", "H1", "H2", "H3", "I", "LI", "OL", "P", "S", "SPAN", "STRIKE", "STRONG", "SUB", "SUP", "U", "UL"]);
const allowedAttributes = new Set(["align", "color", "face", "size", "style"]);
// Text formatting only. Nothing here can position an element or load a file.
const allowedStyle = /^(?:color|background-color|font-[a-z-]+|line-height|text-(?:align|indent|decoration(?:-[a-z]+)?)|vertical-align|white-space|list-style-type|(?:margin|padding)-(?:top|right|bottom|left))$/;
// No backslash escapes, and no functions other than plain colours: that rules out url(), image-set() and the like.
const safeStyleValue = /^(?:[^()\\]|(?:rgba?|hsla?)\([^()\\]*\))*$/i;

/** Rewrites a style attribute from the properties above, as the browser parsed them, and drops the rest. */
function cleanStyle(element: HTMLElement) {
  const kept = Array.from(element.style)
    .map((name) => [name, element.style.getPropertyValue(name)])
    .filter(([name, value]) => allowedStyle.test(name) && safeStyleValue.test(value))
    .map(([name, value]) => `${name}: ${value}`);
  if (kept.length) element.setAttribute("style", kept.join("; "));
  else element.removeAttribute("style");
}

/** Keeps only plain formatting tags, so a stored or opened document can never run code. */
function cleanHtml(html: string) {
  const template = document.createElement("template");
  template.innerHTML = html;
  for (const element of [...template.content.querySelectorAll("*")]) {
    if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "LINK", "META", "TITLE", "HEAD"].includes(element.tagName)) {
      element.remove();
    } else if (!allowedTags.has(element.tagName)) {
      element.replaceWith(...element.childNodes);
    } else {
      for (const attribute of [...element.attributes]) {
        if (!allowedAttributes.has(attribute.name) || /url\(|expression/i.test(attribute.value)) element.removeAttribute(attribute.name);
      }
      if (element instanceof HTMLElement && element.hasAttribute("style")) cleanStyle(element);
    }
  }
  return template.innerHTML;
}

const plainFormat: TextFormat = { bold: false, italic: false, underline: false, bullets: false, numbers: false, align: "left", font: "", size: 0, block: "div" };
const noDoc: RichDoc | null = null;
const wordsIn = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").trim().split(/\s+/).filter(Boolean).length;

/**
 * The rich text document behind TextEdit and WordPad: one editable region, kept in storage as HTML.
 * Spread `editorProps` on a div; the rest are commands for menus and toolbars.
 */
export function useRichDocument() {
  // Documents written before rich text was added live under the old plain text key.
  const [legacy] = useLibraryStorage("textedit", "");
  const [stored, setStored] = useLibraryStorage("textedit-doc", noDoc);
  const [format, setFormat] = useState(plainFormat);
  const editor = useRef<HTMLDivElement>(null);
  const shown = useRef<string | null>(null);
  const range = useRef<Range | null>(null);
  const pendingSize = useRef(0);
  const lastFind = useRef("");
  const doc = stored ?? { name: "", html: textToHtml(legacy) };
  const html = stored || legacy ? doc.html : "";

  // Put the stored document on screen, unless it is what the editor itself just wrote.
  useEffect(() => {
    const node = editor.current;
    if (!node || shown.current === html) return;
    node.innerHTML = cleanHtml(html);
    shown.current = html;
  }, [html]);

  // Follow the caret so toolbars can show the formatting under it.
  useEffect(() => {
    const read = () => {
      const node = editor.current;
      const selection = document.getSelection();
      if (!node || !selection?.anchorNode || !node.contains(selection.anchorNode)) return;
      range.current = selection.getRangeAt(0).cloneRange();
      const at = selection.anchorNode instanceof Element ? selection.anchorNode : selection.anchorNode.parentElement;
      const style = at ? getComputedStyle(at) : null;
      const align = style?.textAlign ?? "left";
      const next: TextFormat = {
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        underline: document.queryCommandState("underline"),
        bullets: document.queryCommandState("insertUnorderedList"),
        numbers: document.queryCommandState("insertOrderedList"),
        align: align === "center" || align === "right" || align === "justify" ? align : "left",
        font: fontFaces.find((face) => style?.fontFamily.replace(/["']/g, "").toLowerCase().startsWith(face.toLowerCase())) ?? "",
        size: style ? Math.round(parseFloat(style.fontSize) * 0.75) : 0,
        block: at?.closest("h1, h2, h3")?.tagName.toLowerCase() ?? "div",
      };
      setFormat((current) => (Object.keys(next) as (keyof TextFormat)[]).every((key) => current[key] === next[key]) ? current : next);
    };
    document.addEventListener("selectionchange", read);
    return () => document.removeEventListener("selectionchange", read);
  }, []);

  const emit = (name = doc.name) => {
    const node = editor.current;
    if (!node) return;
    // The browser can only make seven font sizes, so the biggest stands in for the size asked for.
    for (const font of node.querySelectorAll('font[size="7"]')) {
      const span = document.createElement("span");
      span.style.fontSize = `${pendingSize.current || 12}pt`;
      span.append(...font.childNodes);
      font.replaceWith(span);
    }
    shown.current = node.innerHTML;
    setStored({ name, html: shown.current });
  };
  const focus = () => {
    const node = editor.current;
    if (!node) return;
    node.focus();
    const selection = document.getSelection();
    if (range.current && selection && !node.contains(selection.anchorNode)) {
      selection.removeAllRanges();
      selection.addRange(range.current);
    }
  };
  const exec = (command: string, value?: string) => {
    focus();
    document.execCommand(command, false, value);
    emit();
  };
  const load = (next: RichDoc) => {
    range.current = null;
    setStored(next);
  };
  const find = (query: string) => {
    const node = editor.current;
    const needle = query.toLowerCase();
    if (!node || !needle) return false;
    lastFind.current = query;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const hits: Range[] = [];
    while (walker.nextNode()) {
      const text = walker.currentNode as Text;
      const value = text.data.toLowerCase();
      for (let at = value.indexOf(needle); at >= 0; at = value.indexOf(needle, at + needle.length)) {
        const hit = document.createRange();
        hit.setStart(text, at);
        hit.setEnd(text, at + needle.length);
        hits.push(hit);
      }
    }
    // Take the first match after the current selection, or wrap round to the top.
    const selection = document.getSelection();
    const from = selection?.rangeCount && node.contains(selection.focusNode) ? selection.getRangeAt(0) : null;
    const hit = hits.find((item) => !from || item.compareBoundaryPoints(Range.END_TO_START, from) >= 0) ?? hits[0];
    if (!hit) return false;
    node.focus();
    selection?.removeAllRanges();
    selection?.addRange(hit);
    hit.startContainer.parentElement?.scrollIntoView({ block: "nearest" });
    return true;
  };

  return {
    name: doc.name,
    html,
    format,
    words: wordsIn(html),
    isEmpty: !html.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim(),
    editorProps: {
      ref: editor,
      contentEditable: true,
      suppressContentEditableWarning: true,
      role: "textbox",
      "aria-multiline": true,
      "aria-label": "Document text",
      spellCheck: true,
      onInput: () => emit(),
      // Paste as plain text, so nothing but our own formatting gets in.
      onPaste: (event: ClipboardEvent<HTMLDivElement>) => {
        event.preventDefault();
        document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
      },
    },
    exec,
    focus,
    find,
    findAgain: () => find(lastFind.current),
    setSize(points: number) {
      pendingSize.current = points;
      exec("fontSize", "7");
    },
    insertText: (text: string) => exec("insertText", text),
    /** Reads the clipboard where the browser allows it. Resolves false when it does not. */
    async paste() {
      try {
        const text = await navigator.clipboard.readText();
        exec("insertText", text);
        return true;
      } catch {
        return false;
      }
    },
    rename: (name: string) => setStored({ name, html }),
    newDocument: () => load({ name: "", html: "" }),
    async open(file: File) {
      const text = await file.text();
      const isHtml = /\.html?$/i.test(file.name);
      load({ name: file.name.replace(/\.[^.]+$/, ""), html: isHtml ? cleanHtml(text) : textToHtml(text) });
    },
    /** Downloads the document as a web page or as plain text. */
    save(name: string, kind: "html" | "txt") {
      const title = name.trim() || "Document";
      const body = editor.current?.innerHTML ?? html;
      const file = kind === "txt"
        ? new Blob([editor.current?.innerText ?? ""], { type: "text/plain;charset=utf-8" })
        : new Blob([`<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<title>${escapeHtml(title)}</title>\n<body style="max-width:42rem;margin:2rem auto;font:12pt/1.5 Helvetica,Arial,sans-serif">\n${body}\n</body>\n</html>\n`], { type: "text/html;charset=utf-8" });
      downloadFile(file, `${title}.${kind}`);
      setStored({ name: title, html: body });
    },
    /** Prints just the document, through a hidden frame. */
    print() {
      const frame = document.createElement("iframe");
      frame.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden";
      document.body.append(frame);
      const page = frame.contentDocument;
      if (!page || !frame.contentWindow) return frame.remove();
      page.body.style.font = "12pt/1.5 Helvetica, Arial, sans-serif";
      page.body.innerHTML = cleanHtml(editor.current?.innerHTML ?? html);
      frame.contentWindow.onafterprint = () => frame.remove();
      frame.contentWindow.print();
    },
  };
}
