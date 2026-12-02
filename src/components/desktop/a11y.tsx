"use client";

import { useEffect, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { APPS } from "./apps";
import type { AppId } from "./types";
import { WIN98_NAMES } from "./win98/names";

/** Small accessibility helpers shared by the desktop shell: announcements, menus and focus. */

let message = { text: "", id: 0 };
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const read = () => message;

/** Says `text` to screen readers through the one polite live region (see <Announcer />). */
export function announce(text: string) {
  message = { text, id: message.id + 1 };
  listeners.forEach((listener) => listener());
}

export function Announcer() {
  const { text, id } = useSyncExternalStore(subscribe, read, read);
  // A new element each time, so the same words said twice are still read out.
  return <div role="status" className="sr-only"><p key={id}>{text}</p></div>;
}

let shown = { text: "", id: 0 };
const toastListeners = new Set<() => void>();
const subscribeToast = (listener: () => void) => {
  toastListeners.add(listener);
  return () => toastListeners.delete(listener);
};
const readToast = () => shown;
const TOAST_MS = 4600;

/** Shows `text` in a pill above the dock for a few seconds, and says it (or `spoken`) to screen readers. */
export function toast(text: string, spoken = text) {
  announce(spoken);
  shown = { text, id: shown.id + 1 };
  toastListeners.forEach((listener) => listener());
}

export function Toaster() {
  const { text, id } = useSyncExternalStore(subscribeToast, readToast, readToast);
  const [done, setDone] = useState(0);
  useEffect(() => {
    const timeout = window.setTimeout(() => setDone(id), TOAST_MS);
    return () => window.clearTimeout(timeout);
  }, [id]);
  // The words are already spoken by announce(), so the pill is for the eyes only.
  return id > done ? <p key={id} aria-hidden="true" className="desktop-toast">{text}</p> : null;
}

/** What a window is called, in the same words its title bar or dock icon uses. */
export function windowName(id: AppId, win98: boolean) {
  return (win98 && WIN98_NAMES[id]) || APPS[id].title || APPS[id].name;
}

export const windowFrame = (id: AppId) => document.querySelector<HTMLElement>(`[data-window="${id}"]`);

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Whether the visitor's last input was a key or a pointer, for the few things that should not happen under a keyboard user.
let keyboard = false;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", () => { keyboard = true; }, true);
  window.addEventListener("pointerdown", () => { keyboard = false; }, true);
}
export const usingKeyboard = () => keyboard;

/** True when keyboard focus is nowhere useful: on the page itself, or inside something hidden. */
export function focusIsLost() {
  const active = document.activeElement;
  return !active || active === document.body || active.closest("[inert]") !== null;
}

/**
 * The element to send focus back to later. A menu item is gone by then,
 * so the button that opened its menu (named by aria-labelledby) stands in for it.
 */
export function focusOrigin() {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active === document.body) return null;
  const trigger = active.closest('[role="menu"]')?.getAttribute("aria-labelledby");
  return (trigger && document.getElementById(trigger)) || active;
}

const menuItems = (menu: Element) => [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)')];

export function focusMenuItem(menu: Element | null, which: "first" | "last") {
  if (menu) menuItems(menu).at(which === "first" ? 0 : -1)?.focus();
}

/**
 * The keys every role="menu" answers: Up and Down (wrapping), Home, End, and a letter
 * to jump to the next item that starts with it. Returns true when it used the key.
 */
export function menuKeyDown(e: ReactKeyboardEvent<HTMLElement>) {
  const items = menuItems(e.currentTarget);
  const index = items.indexOf(document.activeElement as HTMLElement);
  let next: HTMLElement | undefined;
  if (e.key === "ArrowDown") next = items[(index + 1) % items.length];
  else if (e.key === "ArrowUp") next = items.at(index <= 0 ? -1 : index - 1);
  else if (e.key === "Home") next = items[0];
  else if (e.key === "End") next = items.at(-1);
  else if (e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const letter = e.key.toLowerCase();
    next = [...items.slice(index + 1), ...items.slice(0, index + 1)].find((item) =>
      (item.querySelector("[data-menu-label]") ?? item).textContent?.trim().toLowerCase().startsWith(letter));
  }
  if (!next) return false;
  e.preventDefault();
  next.focus();
  return true;
}

const TABBABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/** Keeps Tab inside `root` while a modal layer is up. Call it from a keydown handler. */
export function trapTab(e: ReactKeyboardEvent, root: HTMLElement) {
  if (e.key !== "Tab") return;
  const stops = [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter((el) => !el.closest("[inert]"));
  const first = stops[0];
  const last = stops.at(-1);
  if (!first || !last) return;
  const active = document.activeElement;
  if (e.shiftKey ? active === first || !root.contains(active) : active === last) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}
