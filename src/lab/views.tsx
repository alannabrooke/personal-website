"use client";

import dynamic from "next/dynamic";
import { createContext, useContext, type ComponentType } from "react";
import type { LabSlug } from "./registry";

/**
 * Every tool gets `embedded` when it runs inside a desktop window (false on its own page).
 * Tools fill their container (width and height 100%) and must work from about 360px wide.
 */
export type LabToolProps = { embedded?: boolean };

/**
 * True while a tool is mounted but nobody can see it: its desktop window is minimized, or the
 * desktop is locked or shut down. The browser tab is still visible then, so the page-visibility
 * event never fires. Tools that animate or hold the camera stop while this is true.
 */
export const LabPaused = createContext(false);
export const useLabPaused = () => useContext(LabPaused);

const Loading = () => <div className="lab-loading" role="status">Loading…</div>;
const load = (loader: () => Promise<{ default: ComponentType<LabToolProps> }>) => dynamic(loader, { loading: Loading });

export const labViews: Record<LabSlug, ComponentType<LabToolProps>> = {
  particles: load(() => import("./particles/Tool")),
  gradient: load(() => import("./gradient/Tool")),
  ascii: load(() => import("./ascii/Tool")),
  poster: load(() => import("./poster/Tool")),
  "type-scale": load(() => import("./type-scale/Tool")),
  contrast: load(() => import("./contrast/Tool")),
  easing: load(() => import("./easing/Tool")),
  pattern: load(() => import("./pattern/Tool")),
};
