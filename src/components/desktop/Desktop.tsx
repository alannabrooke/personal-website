"use client";

import { Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useDesktopPreferences } from "@/components/apps/library/storage";
import { QuietBoundary } from "./Boundary";
import { DesktopActionsContext, DesktopStateContext, type DesktopActions } from "./DesktopContext";
import { DesktopIcons } from "./DesktopIcons";
import { DesktopWidgets } from "./DesktopWidgets";
import { Dock } from "./Dock";
import { useIsMobile, useMounted } from "./hooks";
import { LockScreen } from "./LockScreen";
import { MenuBar } from "./MenuBar";
import { PortraitStage } from "./portrait/PortraitStage";
import { PowerScreen } from "./PowerScreen";
import { initialState, reducer } from "./reducer";
import type { AppId } from "./types";
import { APPS, Launchpad, preloadApp } from "./apps";
import { lazyView } from "./lazy";
import { useOsChoice, useOsPending, useWin98 } from "./os";
import { loadWin98 } from "./win98/loader";
import { Window } from "./Window";

// Only phones show this, so only phones download it.
const MobileHome = lazyView(() => import("./MobileHome").then((module) => module.MobileHome));

/** Fetched while the browser is idle, because they are the likeliest first clicks. */
const WARM_APPS: AppId[] = ["notes", "finder", "launchpad"];

export function Desktop() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const [preferences] = useDesktopPreferences();
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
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
  const desktopAvailable = state.power === "on" && !state.locked;

  useEffect(() => {
    if (desktopAvailable) desktopRef.current?.focus({ preventScroll: true });
  }, [desktopAvailable]);

  const openApp = useCallback((id: AppId, payload?: string) => dispatch({ type: "open", id, payload }), []);
  const closeApp = useCallback((id: AppId) => dispatch({ type: "close", id }), []);
  const unlockDesktop = useCallback(() => dispatch({ type: "setLocked", locked: false }), []);

  const actions = useMemo<DesktopActions>(
    () => ({ dispatch, isMobile, openApp, closeApp }),
    [isMobile, openApp, closeApp],
  );

  const openIds = (Object.keys(state.wins) as AppId[]).filter((id) => id !== "launchpad" && state.wins[id].open);

  return (
    <DesktopActionsContext.Provider value={actions}>
    <DesktopStateContext.Provider value={state}>
      <main
        ref={desktopRef}
        tabIndex={-1}
        inert={!desktopAvailable}
        data-revealed={desktopAvailable}
        data-mobile={isMobile}
        data-wallpaper={preferences.wallpaper}
        data-os={win98 ? "win98" : "mac"}
        className="wallpaper fixed inset-0 overflow-clip outline-none select-none"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) {
            setSelectedIcon(null);
            dispatch({ type: "blur" });
          }
        }}
      >
        {!win98 && preferences.wallpaper === "portrait" && (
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
          <QuietBoundary><DesktopIcons selected={selectedIcon} onSelect={setSelectedIcon} /></QuietBoundary>
          <QuietBoundary><w98.Taskbar /></QuietBoundary>
        </> : <>
          <QuietBoundary><MenuBar /></QuietBoundary>
          <QuietBoundary><DesktopWidgets /></QuietBoundary>
          <QuietBoundary><DesktopIcons selected={selectedIcon} onSelect={setSelectedIcon} /></QuietBoundary>
          <QuietBoundary><Dock /></QuietBoundary>
        </>}
        {/* Windows depend on the viewport size, so they render in the browser only. */}
        {mounted && openIds.map((id) => <QuietBoundary key={id}><Window id={id} st={state.wins[id]} active={state.focused === id} /></QuietBoundary>)}
        {mounted && state.wins.launchpad.open && <QuietBoundary><Suspense><Launchpad /></Suspense></QuietBoundary>}
      </main>
      {state.power === "on" && (
        <LockScreen locked={state.locked} onOpen={unlockDesktop} />
      )}
      <PowerScreen />
    </DesktopStateContext.Provider>
    </DesktopActionsContext.Provider>
  );
}
