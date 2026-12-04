"use client";

import { Suspense, useCallback, useEffect, useEffectEvent, useMemo, useReducer, useRef, useState, type CSSProperties } from "react";
import { useDesktopPreferences } from "@/components/apps/library/storage";
import { announce, Announcer, focusIsLost, focusOrigin, prefersReducedMotion, toast, Toaster, usingKeyboard, windowFrame, windowName } from "./a11y";
import { DismissBoundary, QuietBoundary } from "./Boundary";
import { DesktopActionsContext, DesktopStateContext, type DesktopActions } from "./DesktopContext";
import { DesktopIcons, type DesktopEntry } from "./DesktopIcons";
import { DesktopMenu } from "./DesktopMenu";
import { DesktopWidgets } from "./DesktopWidgets";
import { barrelRoll, signConsole, useIdle, useKonami } from "./eggs";
import { TOGGLE_SEARCH } from "./DesktopSearch";
import { Dock, SHOW_LAB } from "./Dock";
import { useIsMobile, useMediaQuery, useMounted } from "./hooks";
import { LAB_WALLPAPER, useWallpaper } from "./labWallpaper";
import { LockScreen } from "./LockScreen";
import { MenuBar } from "./MenuBar";
import { PortraitStage } from "./portrait/PortraitStage";
import { PowerScreen } from "./PowerScreen";
import { initialState, reducer } from "./reducer";
import { MENU_BAR_H, type AppId } from "./types";
import { APPS, LAB_LAUNCHER, LabLauncher, Launchpad, preloadApp } from "./apps";
import { lazyView } from "./lazy";
import { useOsChoice, useOsPending, useWin98 } from "./os";
import { loadWin98 } from "./win98/loader";
import { Window } from "./Window";

// Only phones show this, so only phones download it.
const MobileHome = lazyView(() => import("./MobileHome").then((module) => module.MobileHome));

// Rarely seen, so not part of the first download.
const Screensaver = lazyView(() => import("./Screensaver").then((module) => module.Screensaver));

/** The screen saver starts after this long without a key, click or pointer movement. */
const IDLE_MS = 3 * 60_000;

/** How long a closing window takes to fade out. */
const CLOSE_MS = 140;

/** Fetched while the browser is idle, because they are the likeliest first clicks. */
const WARM_APPS: AppId[] = ["notes", "finder", "launchpad"];

export function Desktop() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const [preferences, setPreferences] = useDesktopPreferences();
  const { wallpaper, lab } = useWallpaper();
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
  // The desktop's own menu (right click, or Shift+F10 with the desktop focused), and where it opened.
  const [menu, setMenu] = useState<{ x: number; y: number; keys: boolean; entry?: DesktopEntry } | null>(null);
  const desktopRef = useRef<HTMLElement>(null);
  const isMobile = useIsMobile();
  const mounted = useMounted();
  const w98 = useWin98();
  const win98 = w98 !== null;
  const osPending = useOsPending();

  // A saved Windows mode downloads its code at start-up. The boot script in layout.tsx keeps
  // the lock screen blank until then; release it once the wait is over either way.
  const osChoice = useOsChoice();
  useEffect(() => {
    if (osChoice === "win98") loadWin98().catch(() => {});
  }, [osChoice]);
  // A link can open straight into an app: /?open=notes (with &doc= for a note, project or photo).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("open");
    if (!id || !Object.hasOwn(APPS, id)) return;
    preloadApp(id as AppId);
    dispatch({ type: "setLocked", locked: false });
    dispatch({ type: "open", id: id as AppId, payload: params.get("doc") ?? undefined });
  }, []);
  // A click or key press on the lock screen before this code had loaded (noted by the script in
  // layout.tsx) opens the desktop now. From here on the lock screen listens for itself.
  useEffect(() => {
    const root = document.documentElement;
    const page = window as Window & { __lockEarly?: EventListener };
    if (page.__lockEarly) {
      window.removeEventListener("click", page.__lockEarly, true);
      window.removeEventListener("keydown", page.__lockEarly, true);
      delete page.__lockEarly;
    }
    const asked = root.dataset.earlyOpen !== undefined;
    delete root.dataset.earlyOpen;
    // The Windows log on screen asks who you are first, so it is never skipped.
    if (asked && root.dataset.osBoot !== "win98") dispatch({ type: "setLocked", locked: false });
  }, []);
  useEffect(() => {
    // Not during hydration, when the saved mode has not been read yet.
    if (mounted && !osPending) delete document.documentElement.dataset.osBoot;
  }, [mounted, osPending]);
  // The apps are not in the first download. Warm the usual first ones while the lock screen is still up.
  useEffect(() => {
    if (osPending || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const warm = () => WARM_APPS.forEach((id) => preloadApp(id, win98));
    if (typeof window.requestIdleCallback !== "function") {
      const timeout = window.setTimeout(warm, 1200);
      return () => window.clearTimeout(timeout);
    }
    const idle = window.requestIdleCallback(warm, { timeout: 2500 });
    return () => window.cancelIdleCallback(idle);
  }, [osPending, win98]);
  // "Set as desktop wallpaper" in the Lab's gradient tool saves a picture and fires this: show it straight away.
  useEffect(() => {
    const apply = () => {
      setPreferences((current) => ({ ...current, wallpaper: "lab" }));
      toast("Wallpaper set from the Lab");
    };
    window.addEventListener(LAB_WALLPAPER, apply);
    return () => window.removeEventListener(LAB_WALLPAPER, apply);
  }, [setPreferences]);
  const desktopAvailable = state.power === "on" && !state.locked;
  const openIds = (Object.keys(state.wins) as AppId[]).filter((id) => id !== "launchpad" && state.wins[id].open);
  // The Mac and phone app grid is modal: what lies behind it is out of reach until it closes.
  // The dock and menu bar stay live, as on a Mac. On the Windows desktop Programs is a plain window,
  // while The Lab still uses the full-screen grid.
  const labGrid = state.wins.launchpad.payload === LAB_LAUNCHER;
  const behindApps = state.wins.launchpad.open && (!(win98 && !isMobile) || labGrid);

  // What had focus when each window was opened, so closing it can hand focus back.
  const openers = useRef(new Map<AppId, HTMLElement>());
  const previous = useRef(state);
  const previousOs = useRef(win98);
  // After every change: say what happened to screen readers, and never leave keyboard focus stranded.
  useEffect(() => {
    const before = previous.current;
    previous.current = state;
    if (previousOs.current !== win98) {
      previousOs.current = win98;
      // A saved Windows mode loads behind the lock screen: only a switch made by hand is news.
      if (desktopAvailable) {
        announce(`Switched to ${win98 ? "Windows 98" : "Mac"}`);
        // The switch that was pressed belongs to the desktop that just left.
        if (focusIsLost()) (document.querySelector<HTMLElement>("[data-os-toggle]") ?? desktopRef.current)?.focus({ preventScroll: true });
      }
    }
    if (before === state) return;
    const lockButton = () => document.querySelector<HTMLElement>(".lock-screen button")?.focus({ preventScroll: true });

    if (before.power !== state.power) {
      if (state.power === "on") lockButton();
      else announce(state.power === "off" ? "Shut down" : "Starting up");
      return;
    }
    if (before.locked !== state.locked) {
      announce(state.locked ? "Screen locked" : "Desktop unlocked");
      if (state.locked) lockButton();
      else {
        ((state.focused && windowFrame(state.focused)) || desktopRef.current)?.focus({ preventScroll: true });
        if (before.locked && !state.locked && !isMobile && openIds.length === 0) {
          try {
            if (!sessionStorage.getItem("desktop-welcomed")) {
              sessionStorage.setItem("desktop-welcomed", "1");
              toast(win98 ? "Double-click any icon or press Ctrl+K to search" : "Double-click any icon or press ⌘K to search");
            }
          } catch {
            // Storage may be unavailable in restricted browsing modes.
          }
        }
      }
      return;
    }

    const said: string[] = [];
    let left: AppId | null = null;
    let opened = false;
    for (const id of Object.keys(state.wins) as AppId[]) {
      const was = before.wins[id];
      const now = state.wins[id];
      if (was === now) continue;
      // Launchpad's slot may be showing the Lab's grid. Once closed, only the old state says which it was.
      const name = id === "launchpad" && (now.open ? now : was).payload === LAB_LAUNCHER ? "Lab" : windowName(id, win98);
      if (was.open && !was.minimized && (!now.open || now.minimized)) {
        said.push(`${name} ${now.open ? "minimized" : "closed"}`);
        if (!left || id === before.focused) left = id;
      } else if (now.open && !was.open) {
        said.push(`${name} opened`);
        opened = true;
      }
      else if (was.minimized && now.open && !now.minimized) said.push(`${name} restored`);
      else if (was.maximized !== now.maximized) said.push(now.maximized ? `${name} fills the screen` : `${name} is back to its own size`);
    }
    if (said.length) announce(said.length > 2 ? "All windows hidden" : said.join(". "));

    // The control that had focus went away with its window. The next window takes focus,
    // or else whatever opened the one that left, its dock icon, or the desktop itself.
    // Dismissing the app grid without picking anything always goes back to its button.
    const opener = left ? openers.current.get(left) : undefined;
    const origin = opener?.isConnected && !opener.closest("[inert]") ? opener : null;
    if (left === "launchpad" && !opened && origin && (focusIsLost() || document.activeElement?.closest("[data-window]"))) origin.focus({ preventScroll: true });
    else if (left && focusIsLost()) {
      const target = (state.focused && windowFrame(state.focused))
        || origin
        || document.querySelector<HTMLElement>(`[data-dock-key="${left}"] button`)
        || desktopRef.current;
      target?.focus({ preventScroll: true });
    }
    if (left && !state.wins[left].open) openers.current.delete(left);
  }, [state, win98, isMobile, desktopAvailable, openIds.length]);

  // The browser tab is named after the window in front.
  const front = state.focused && state.wins[state.focused].open && !state.wins[state.focused].minimized
    ? state.focused === "launchpad" && labGrid ? "Lab" : windowName(state.focused, win98)
    : null;
  useEffect(() => {
    if (!front) return;
    const base = document.title;
    document.title = `${front} · ${base}`;
    return () => {
      document.title = base;
    };
  }, [front]);

  // Control+` brings the window furthest back to the front, so pressing it again walks through them all.
  const nextWindow = useEffectEvent((event: KeyboardEvent) => {
    if (event.code !== "Backquote" || !event.ctrlKey || event.metaKey || event.altKey || !desktopAvailable) return;
    const [next] = [...openIds].sort((a, b) => state.wins[a].z - state.wins[b].z);
    if (!next) return;
    event.preventDefault();
    // A window that takes focus moves the keyboard into itself (see Window.tsx). One already in front needs telling.
    if (next === state.focused && !state.wins[next].minimized) windowFrame(next)?.focus({ preventScroll: true });
    else dispatch({ type: "focus", id: next });
  });
  useEffect(() => {
    window.addEventListener("keydown", nextWindow);
    return () => window.removeEventListener("keydown", nextWindow);
  }, []);

  // Command+K / Ctrl+K toggles Spotlight / Find from anywhere on the desktop.
  const toggleSearch = useEffectEvent((event: KeyboardEvent) => {
    if (!desktopAvailable || event.repeat || event.altKey || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
    event.preventDefault();
    window.dispatchEvent(new Event(TOGGLE_SEARCH));
  });
  useEffect(() => {
    window.addEventListener("keydown", toggleSearch);
    return () => window.removeEventListener("keydown", toggleSearch);
  }, []);

  // Windows that are fading out, and how to call each fade off.
  const closing = useRef(new Map<AppId, () => void>());
  const openApp = useCallback((id: AppId, payload?: string) => {
    // Reopened while it was still fading out: the window stays, and the old close must not land.
    closing.current.get(id)?.();
    const from = focusOrigin();
    if (from && !windowFrame(id)?.contains(from)) openers.current.set(id, from);
    dispatch({ type: "open", id, payload });
  }, []);
  const closeApp = useCallback((id: AppId) => {
    const close = () => dispatch({ type: "close", id });
    const frame = id === "launchpad" ? null : windowFrame(id);
    // A Mac window fades and shrinks a little before it goes. Phones, Windows 98, minimized
    // windows and visitors who ask for less motion close at once.
    if (!frame || frame.inert || isMobile || win98 || prefersReducedMotion() || typeof frame.animate !== "function") return close();
    if (closing.current.has(id)) return;
    frame.dataset.closing = "";
    const fade = frame.animate({ opacity: [1, 0], transform: ["scale(1)", "scale(0.96)"] }, { duration: CLOSE_MS, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" });
    let called = false;
    const finish = (go: boolean) => {
      if (called) return;
      called = true;
      closing.current.delete(id);
      delete frame.dataset.closing;
      if (go) close();
      else fade.cancel();
    };
    closing.current.set(id, () => finish(false));
    // The timer is for a tab in the background, where animations stand still.
    void Promise.race([fade.finished.catch(() => {}), new Promise((resolve) => window.setTimeout(resolve, CLOSE_MS + 120))]).then(() => finish(true));
  }, [isMobile, win98]);
  // The app grid broke or would not download: close it, so the desktop behind is usable, and say so.
  const launcherFailed = useCallback(() => {
    dispatch({ type: "close", id: "launchpad" });
    preloadApp("launchpad");
    LabLauncher.preload();
    toast("Apps could not be loaded. Please try again.");
  }, []);
  // "Show Lab" in the menus and "open lab" in Terminal ask for the Lab's grid with this event.
  // It is heard here, not in the dock, because phones and Windows 98 have no dock.
  useEffect(() => {
    const show = () => openApp("launchpad", LAB_LAUNCHER);
    window.addEventListener(SHOW_LAB, show);
    return () => window.removeEventListener(SHOW_LAB, show);
  }, [openApp]);
  const unlockDesktop = useCallback(() => dispatch({ type: "setLocked", locked: false }), []);

  // Easter eggs (see eggs.ts). The moving ones never play for visitors who ask for less motion.
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  useEffect(signConsole, []);
  useKonami(() => {
    if (!desktopAvailable) return;
    if (reducedMotion || !desktopRef.current) return toast("Cheat code accepted. 30 extra lives.");
    barrelRoll(desktopRef.current);
    toast("Do a barrel roll!", "Cheat code accepted. The desktop does a barrel roll.");
  });
  const [idle, setIdle] = useIdle(IDLE_MS, desktopAvailable && !isMobile && !reducedMotion);
  const wake = useCallback(() => setIdle(false), [setIdle]);

  const closeMenu = useCallback((refocus: boolean) => {
    setMenu(null);
    if (refocus) desktopRef.current?.focus({ preventScroll: true });
  }, []);
  // An item that opens nothing (Time Machine) takes the focused item away with the menu.
  // Windows opened from the menu have taken focus by now, so this only catches focus left nowhere.
  const hadMenu = useRef(false);
  useEffect(() => {
    if (!menu && hadMenu.current && focusIsLost()) desktopRef.current?.focus({ preventScroll: true });
    hadMenu.current = menu !== null;
  }, [menu]);

  const actions = useMemo<DesktopActions>(
    () => ({ dispatch, isMobile, openApp, closeApp }),
    [isMobile, openApp, closeApp],
  );


  return (
    <DesktopActionsContext.Provider value={actions}>
    <DesktopStateContext.Provider value={state}>
      <main
        ref={desktopRef}
        tabIndex={-1}
        inert={!desktopAvailable}
        data-revealed={desktopAvailable}
        data-mobile={isMobile}
        data-wallpaper={wallpaper}
        data-os={win98 ? "win98" : "mac"}
        style={wallpaper === "lab" ? ({ "--lab-wallpaper": `url("${lab}")` } as CSSProperties) : undefined}
        className="wallpaper fixed inset-0 overflow-clip outline-none select-none"
        onContextMenu={(e) => {
          // Only the bare desktop has a menu of its own. Everything else keeps the browser's.
          if (e.target !== e.currentTarget || isMobile) return;
          e.preventDefault();
          const keys = usingKeyboard();
          // The keyboard has no pointer position, so the menu opens in the middle.
          const x = keys ? window.innerWidth / 2 - 110 : e.clientX;
          const y = keys ? window.innerHeight / 2 - 70 : e.clientY;
          setMenu({ x: Math.max(8, Math.min(x, window.innerWidth - 232)), y: Math.max(win98 ? 8 : MENU_BAR_H + 4, Math.min(y, window.innerHeight - (win98 ? 190 : 180))), keys });
        }}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) {
            setSelectedIcon(null);
            dispatch({ type: "blur" });
          }
        }}
      >
        {!win98 && wallpaper === "portrait" && (
          <QuietBoundary>
            <PortraitStage
              surface={desktopRef}
              soft={!isMobile && openIds.some((id) => !state.wins[id].minimized)}
              timeMachine={Boolean(preferences.timeMachine) && desktopAvailable}
            />
          </QuietBoundary>
        )}
        {/* Each part of the chrome has its own boundary, so one failing never takes the others with it. */}
        {isMobile ? <QuietBoundary>{w98 ? <w98.PocketHome /> : <Suspense><MobileHome /></Suspense>}</QuietBoundary> : w98 ? <>
          <QuietBoundary><DesktopIcons selected={selectedIcon} onSelect={setSelectedIcon} onContextMenu={(entry, at) => setMenu({ ...at, entry })} /></QuietBoundary>
          <QuietBoundary><w98.Taskbar /></QuietBoundary>
        </> : <>
          <QuietBoundary><MenuBar /></QuietBoundary>
          <div className="contents" inert={behindApps}>
            <QuietBoundary><DesktopWidgets /></QuietBoundary>
            <QuietBoundary><DesktopIcons selected={selectedIcon} onSelect={setSelectedIcon} onContextMenu={(entry, at) => setMenu({ ...at, entry })} /></QuietBoundary>
          </div>
          <QuietBoundary><Dock /></QuietBoundary>
        </>}
        {/* Windows depend on the viewport size, so they render in the browser only. */}
        <div className="contents" inert={behindApps}>
          {mounted && openIds.map((id) => <QuietBoundary key={id}><Window id={id} st={state.wins[id]} active={state.focused === id} /></QuietBoundary>)}
        </div>
        {mounted && state.wins.launchpad.open && <DismissBoundary onFail={launcherFailed}><Suspense>{labGrid ? <LabLauncher /> : <Launchpad />}</Suspense></DismissBoundary>}
        {menu && <QuietBoundary><DesktopMenu at={menu} keys={menu.keys} entry={menu.entry} onClose={closeMenu} /></QuietBoundary>}
      </main>
      {state.power === "on" && (
        <LockScreen locked={state.locked} onOpen={unlockDesktop} />
      )}
      <PowerScreen />
      {idle && <QuietBoundary><Suspense><Screensaver win98={win98} onDone={wake} /></Suspense></QuietBoundary>}
      <Announcer />
      <Toaster />
      {/* Read after a window's name when the keyboard lands on it (see Window.tsx). */}
      <p id="window-keys" hidden>Arrow keys move this window. Shift and arrow keys resize it.</p>
    </DesktopStateContext.Provider>
    </DesktopActionsContext.Provider>
  );
}
