import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "@/lib/cx";

export const field = "app-ref-field w-full rounded-md px-2.5 py-1 placeholder:text-[#667487]";

export function SourceRail({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <aside aria-label={label} className={cx("app-ref-rail flex max-h-36 shrink-0 flex-wrap content-start gap-1 overflow-auto border-b p-2 @min-[530px]:max-h-none @min-[530px]:w-45 @min-[530px]:flex-col @min-[530px]:flex-nowrap @min-[530px]:border-r @min-[530px]:border-b-0", className)}>
      {children}
    </aside>
  );
}

export function SourceHeading({ children }: { children: ReactNode }) {
  return <span className="app-ref-rail-title hidden @min-[530px]:block">{children}</span>;
}

export function SourceItem({ selected, icon, children, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean; icon?: ReactNode }) {
  return (
    <button type="button" {...props} aria-pressed={selected}
      className={cx("app-ref-row w-auto @min-[530px]:w-full", className)}>
      {icon}
      <span className="min-w-0 truncate">{children}</span>
    </button>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="app-ref-empty px-5 py-4">{children}</p>;
}

export function downloadFile(file: Blob, filename: string) {
  const href = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}
