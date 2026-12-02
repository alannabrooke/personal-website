"use client";

import { ArrowUpRight } from "lucide-react";
import { memo, useContext, type ComponentType, type CSSProperties } from "react";
import type { AppProps } from "@/components/desktop/apps";
import { DesktopStateContext, useDesktopActions } from "@/components/desktop/DesktopContext";
import { useOs } from "@/components/desktop/os";
import { labSlugs, labTool, type LabSlug } from "@/lab/registry";
import { LabPaused, labViews } from "@/lab/views";
import "@/styles/apps/lab.css";

/**
 * A Lab tool in a desktop window: a slim bar to drag the window by, with the tool's name
 * and a link to its own page, and the tool itself underneath (loaded on demand, see lab/views.tsx).
 */
const LabWindow = memo(function LabWindow({ slug, paused }: { slug: LabSlug; paused: boolean }) {
  const tool = labTool(slug)!;
  const Tool = labViews[slug];
  const { isMobile } = useDesktopActions();
  const os = useOs();
  // The Windows title bar and the phone's heading already show the name.
  const titled = isMobile || os === "win98";

  return (
    <div className="lab-window" style={{ "--lab-accent": tool.accent } as CSSProperties}>
      <header data-drag-region className="lab-window-bar" data-titled={titled || undefined}>
        <span aria-hidden="true" className="lab-window-dot" />
        {!titled && <h2>{tool.title}</h2>}
        <p>{tool.kicker}</p>
        <a href={`/lab/${slug}`} target="_blank" rel="noopener" title={`Open ${tool.title} on its own page, in a new tab`}>
          Open as page
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </a>
      </header>
      <div className="lab-window-body">
        <LabPaused value={paused}><Tool embedded /></LabPaused>
      </div>
    </div>
  );
});

/** One component per tool, so each window keeps its own identity (and state) in React. */
export const labWindows = Object.fromEntries(labSlugs.map((slug): [string, ComponentType<AppProps>] => [
  slug,
  function LabApp() {
    // Read here, so the window itself only re-renders when the answer changes.
    const state = useContext(DesktopStateContext);
    const { isMobile } = useDesktopActions();
    const id = `lab-${slug}` as const;
    const paused = !state || state.locked || state.power !== "on" || state.wins[id].minimized || (isMobile && state.focused !== id);
    return <LabWindow slug={slug} paused={paused} />;
  },
])) as Record<LabSlug, ComponentType<AppProps>>;
