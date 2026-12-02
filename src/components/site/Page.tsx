import { ViewTransition, type CSSProperties, type ReactNode } from "react";
import { cx } from "@/lib/cx";

/**
 * The outer element of every page. Pages fade out and rise in when the route changes
 * (see "Page transitions" in site.css). It lives in each page, not the layout,
 * because a layout stays mounted across navigations and would never enter or exit.
 */
export function Page({ className, accent, children }: { className?: string; accent?: string; children: ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      <div className={cx("page", className)} style={accent ? ({ "--accent": accent } as CSSProperties) : undefined}>
        {children}
      </div>
    </ViewTransition>
  );
}

/**
 * The top of a page: a small mono label, the h1 and an optional lead paragraph.
 * With "split" the lead sits to the right of the heading on wide screens.
 */
export function PageIntro({ label, title, lead, split, children }: { label: ReactNode; title: ReactNode; lead?: ReactNode; split?: boolean; children?: ReactNode }) {
  return (
    <header className={cx("intro wrap", split && "intro-split")}>
      <p className="label">{label}</p>
      <h1 className="display">{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      {children}
    </header>
  );
}

/** A numbered section: the title sits in the margin on wide screens (the number comes from a CSS counter). */
export function Section({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className={cx("section wrap", className)}>
      <h2 className="section-title">{title}</h2>
      <div className="section-body">{children}</div>
    </section>
  );
}
