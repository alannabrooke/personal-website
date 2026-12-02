"use client";

import { ArrowUpRight } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { trapTab } from "@/components/desktop/a11y";
import { preloadApp } from "@/components/desktop/apps";
import { useDesktop } from "@/components/desktop/DesktopContext";
import { LibraryIcon } from "@/components/desktop/libraryIcons";
import { labTools } from "@/lab/registry";

const LEAVE_MS = 180;
/** Which of the backdrops in desktop-apps.css the grid sits on: "sky", "aurora" or "dots". */
const BACKDROP = "sky";

/**
 * The Lab as a full-screen app: every tool as a card, opened from the Lab icon in the dock.
 * It is Launchpad's sibling: the desktop draws it in the same place (see Desktop.tsx), it shares
 * Launchpad's window slot, and it closes the same ways (Escape, a click on the
 * backdrop, the dock icon again, or picking a tool).
 */
export function LabLauncher() {
  const { openApp, closeApp, state } = useDesktop();
  const [leaving, setLeaving] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // What happens after the fade out. It is called off if the grid goes away first (Apps took its
  // place, or the dock closed it), so it can never close or open something later by surprise.
  const leaveTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);
  const leave = (then?: () => void) => {
    if (leaving) return;
    setLeaving(true);
    leaveTimer.current = window.setTimeout(() => (then ? then() : closeApp("launchpad")), LEAVE_MS);
  };

  useEffect(() => {
    // The first tool takes the keyboard, so Enter and the arrow keys work straight away.
    const timer = window.setTimeout(() => rootRef.current?.querySelector<HTMLElement>("[data-lab-card]")?.focus({ preventScroll: true }), 60);
    return () => window.clearTimeout(timer);
  }, []);

  // Escape closes it wherever focus is, even on the dock icon that opened it. An open menu takes Escape first.
  const onEscape = useEffectEvent((event: KeyboardEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    if (event.key !== "Escape" || target?.closest("header")) return;
    event.preventDefault();
    leave();
  });
  useEffect(() => {
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, []);

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    trapTab(event, event.currentTarget);
    // The arrow keys walk the grid, however many cards fit in a row.
    const cards = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-lab-card]")];
    const at = cards.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const perRow = cards.filter((card) => card.offsetTop === cards[0].offsetTop).length;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: perRow, ArrowUp: -perRow }[event.key];
    if (!step) return;
    event.preventDefault();
    cards[Math.max(0, Math.min(cards.length - 1, at + step))].focus();
  };

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lab-launcher-title"
      data-leaving={leaving}
      data-backdrop={BACKDROP}
      className="launchpad lab-launcher"
      // The backdrop keeps a soft light under the mouse (see .lab-launcher in desktop-apps.css).
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        event.currentTarget.style.setProperty("--px", `${event.clientX}px`);
        event.currentTarget.style.setProperty("--py", `${event.clientY}px`);
      }}
      onClick={(event) => {
        if ((event.target as HTMLElement).dataset.labBackdrop !== undefined) leave();
      }}
      onKeyDown={onKeyDown}
      data-lab-backdrop
    >
      <div className="lab-launcher-scroll" data-lab-backdrop>
      <div className="lab-launcher-body" data-lab-backdrop>
        <header className="lab-launcher-head" data-lab-backdrop>
          <h2 id="lab-launcher-title">Lab</h2>
          <p>Small tools I built for fun. Each one opens in its own window.</p>
        </header>
        <ul className="lab-launcher-grid" data-lab-backdrop>
          {labTools.map((tool, index) => {
            const id = `lab-${tool.slug}` as const;
            const open = state.wins[id].open;
            return (
              <li key={tool.slug} style={{ "--i": index, "--lab-accent": tool.accent } as CSSProperties}>
                <button
                  type="button"
                  data-lab-card
                  className="lab-card"
                  onPointerEnter={() => preloadApp(id)}
                  onFocus={() => preloadApp(id)}
                  onClick={() => leave(() => openApp(id))}
                >
                  <span className="lab-card-art">
                    <LibraryIcon id={id} />
                    {open && <span aria-hidden="true" className="launchpad-running" />}
                  </span>
                  <span className="lab-card-title">{tool.title}{open && <span className="sr-only">, open</span>}</span>
                  <span className="lab-card-kicker">{tool.kicker}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <a className="lab-launcher-pages" href="/lab" target="_blank" rel="noopener">
          All tools, as pages
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </a>
      </div>
      </div>
    </div>
  );
}
