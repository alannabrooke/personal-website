"use client";

import { useEffect, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

const VIEWS = ["list", "grid", "desk"] as const;
type View = (typeof VIEWS)[number];

const KEY = "essay-view";
const isView = (value: unknown): value is View => VIEWS.includes(value as View);

// The choice lives in this browser. It is kept in memory too, for a browser that refuses storage.
let chosen: View | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
function read(): View {
  if (chosen) return chosen;
  try {
    const saved = localStorage.getItem(KEY);
    if (isView(saved)) return saved;
  } catch {
    // no storage: the default
  }
  return "list";
}
function write(view: View) {
  chosen = view;
  try {
    localStorage.setItem(KEY, view);
  } catch {
    // no storage: it lasts until the page is closed
  }
  listeners.forEach((listener) => listener());
}

/** Lay the list out another way. Each essay travels from its old place to its new one. */
function change(target: string, next: View) {
  const list = document.getElementById(target);
  const apply = () => {
    if (list) list.dataset.view = next;
    write(next);
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!list || still || !document.startViewTransition) return apply();
  const items = [...list.children] as HTMLElement[];
  items.forEach((item, index) => {
    item.style.viewTransitionName = `essay-${index}`;
    item.style.viewTransitionClass = "essay";
  });
  // While this is set, only the essays are captured: the rest of the page stays live (see site.css).
  const root = document.documentElement;
  root.dataset.viewSwitch = "";
  const transition = document.startViewTransition(apply);
  transition.ready.catch(() => {});
  transition.finished
    .catch(() => {})
    .then(() => {
      items.forEach((item) => {
        item.style.viewTransitionName = "";
        item.style.viewTransitionClass = "";
      });
      delete root.dataset.viewSwitch;
    });
}

const icons: Record<View, ReactNode> = {
  list: <path d="M2 4h12M2 8h12M2 12h12" />,
  grid: (
    <>
      <rect x="2" y="2" width="5" height="5" rx="1" />
      <rect x="9" y="2" width="5" height="5" rx="1" />
      <rect x="2" y="9" width="5" height="5" rx="1" />
      <rect x="9" y="9" width="5" height="5" rx="1" />
    </>
  ),
  desk: (
    <>
      <rect x="2.2" y="4.2" width="7" height="9" rx="1" transform="rotate(-10 5.7 8.7)" />
      <rect x="7" y="2.6" width="7" height="9" rx="1" transform="rotate(8 10.5 7.1)" />
    </>
  ),
};
const names: Record<View, string> = { list: "List", grid: "Grid", desk: "Desk" };

/**
 * The layout toggle of the writing page: List, Grid or Desk. It only sets data-view on the list
 * it is pointed at (by id), and site.css lays the same essays out three ways. The list itself is
 * rendered on the server and never re-rendered here.
 *
 * On the desk, pages can be dragged about with a mouse. A drag never opens the essay; a click does.
 */
export function ViewSwitch({ target, className }: { target: string; className?: string }) {
  const view = useSyncExternalStore(subscribe, read, () => "list" as View);

  // A saved choice arrives after the first paint, and the list follows every change.
  useEffect(() => {
    const list = document.getElementById(target);
    if (list) list.dataset.view = view;
  }, [view, target]);

  useEffect(() => {
    const list = document.getElementById(target);
    if (!list) return;
    const stop = new AbortController();
    const offsets = new WeakMap<HTMLElement, { x: number; y: number }>();
    let top = 1;
    list.addEventListener(
      "pointerdown",
      (down) => {
        if (list.dataset.view !== "desk" || down.pointerType !== "mouse" || down.button) return;
        const page = (down.target as Element).closest<HTMLElement>(".essay");
        if (!page) return;
        const from = offsets.get(page) ?? { x: 0, y: 0 };
        const desk = list.getBoundingClientRect();
        let box: DOMRect | null = null;
        const move = (event: PointerEvent) => {
          let dx = event.clientX - down.clientX;
          let dy = event.clientY - down.clientY;
          if (!box) {
            if (Math.hypot(dx, dy) < 5) return;
            box = page.getBoundingClientRect();
            page.dataset.drag = "";
            page.style.setProperty("--z", String(++top));
            page.setPointerCapture(down.pointerId);
          }
          // Never off the desk.
          dx = Math.max(desk.left - box.left, Math.min(desk.right - box.right, dx));
          dy = Math.max(desk.top - box.top, Math.min(desk.bottom - box.bottom, dy));
          offsets.set(page, { x: from.x + dx, y: from.y + dy });
          page.style.setProperty("--dx", `${from.x + dx}px`);
          page.style.setProperty("--dy", `${from.y + dy}px`);
        };
        const end = () => {
          removeEventListener("pointermove", move);
          removeEventListener("pointerup", end);
          removeEventListener("pointercancel", end);
          if (!box) return;
          delete page.dataset.drag;
          // The click that ends a drag must not follow the link.
          const block = (event: Event) => {
            event.preventDefault();
            event.stopPropagation();
          };
          list.addEventListener("click", block, { capture: true, once: true });
          setTimeout(() => list.removeEventListener("click", block, { capture: true }), 0);
        };
        addEventListener("pointermove", move);
        addEventListener("pointerup", end);
        addEventListener("pointercancel", end);
      },
      { signal: stop.signal },
    );
    return () => stop.abort();
  }, [target]);

  const choose = (next: View) => {
    if (next !== view) change(target, next);
  };

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[event.key];
    if (!step) return;
    event.preventDefault();
    const next = VIEWS[(VIEWS.indexOf(view) + step + VIEWS.length) % VIEWS.length];
    choose(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-view="${next}"]`)?.focus();
  }

  return (
    <div
      className={className ? `view-switch ${className}` : "view-switch"}
      role="radiogroup"
      aria-label="Layout"
      style={{ "--at": VIEWS.indexOf(view) } as CSSProperties}
      onKeyDown={onKeyDown}
    >
      <span className="view-thumb" aria-hidden="true" />
      {VIEWS.map((name) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-checked={name === view}
          tabIndex={name === view ? 0 : -1}
          data-view={name}
          onClick={() => choose(name)}
        >
          <svg
            viewBox="0 0 16 16"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {icons[name]}
          </svg>
          {names[name]}
        </button>
      ))}
    </div>
  );
}
