"use client";

import type { LabSlug } from "@/lab/registry";
import { labViews } from "@/lab/views";
// The loading state of a tool is styled here, and it shows before the tool's own chunk arrives.
import "@/lab/kit.css";

/** One Lab tool, running in a tall dark stage. The tool's code is loaded on demand. */
export function LabStage({ slug, title }: { slug: LabSlug; title: string }) {
  const Tool = labViews[slug];
  return (
    <section className="stage" aria-label={`${title}, interactive tool`}>
      <Tool />
    </section>
  );
}
