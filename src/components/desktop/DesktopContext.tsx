"use client";

import { createContext, useContext, type Dispatch } from "react";
import type { AppId, DesktopAction, DesktopState } from "./types";

/** What components can do to the desktop. This object only changes when the layout switches between phone and desktop. */
export type DesktopActions = {
  dispatch: Dispatch<DesktopAction>;
  isMobile: boolean;
  openApp: (id: AppId, payload?: string) => void;
  closeApp: (id: AppId) => void;
};

export type DesktopApi = DesktopActions & { state: DesktopState };

// Two contexts, so that the many components that only open or close apps do not
// re-render every time a window moves, opens or takes focus.
export const DesktopActionsContext = createContext<DesktopActions | null>(null);
export const DesktopStateContext = createContext<DesktopState | null>(null);

/** Open and close apps, send actions, and know whether this is the phone layout. Never re-renders on window changes. */
export function useDesktopActions() {
  const actions = useContext(DesktopActionsContext);
  if (!actions) throw new Error("useDesktopActions must be used inside <Desktop>");
  return actions;
}

/** The actions plus the live window state. Use it only where the state is read: it re-renders on every change. */
export function useDesktop(): DesktopApi {
  const actions = useDesktopActions();
  const state = useContext(DesktopStateContext);
  if (!state) throw new Error("useDesktop must be used inside <Desktop>");
  return { ...actions, state };
}
