"use client";

import { ArrowUpRight } from "lucide-react";
import type { ComponentType, CSSProperties } from "react";
import type { AppProps } from "@/components/desktop/apps";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import { useOs } from "@/components/desktop/os";
import { labSlugs, labTool, type LabSlug } from "@/lab/registry";
import { labViews } from "@/lab/views";
import "@/styles/apps/lab.css";

/**
 * A Lab tool in a desktop window: a slim bar to drag the window by, with the tool's name
 * and a link to its own page, and the tool itself underneath (loaded on demand, see lab/views.tsx).
 */
function LabWindow({ slug }: { slug: LabSlug }) {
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
        <Tool embedded />
      </div>
    </div>
  );
}

/** One component per tool, so each window keeps its own identity (and state) in React. */
export const labWindows = Object.fromEntries(labSlugs.map((slug): [string, ComponentType<AppProps>] => [
  slug,
  function LabApp() {
    return <LabWindow slug={slug} />;
  },
])) as Record<LabSlug, ComponentType<AppProps>>;
