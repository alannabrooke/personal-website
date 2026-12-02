"use client";

import { useDesktopActions } from "@/components/desktop/DesktopContext";
import { AboutIcon } from "@/components/desktop/icons";
import { profile } from "@/data/content";

export function About() {
  const { openApp } = useDesktopActions();
  const rows: [string, string][] = [
    ["Role", profile.title],
    ["Location", profile.location],
    ["Email", profile.email],
    ["Built with", "Next.js & Tailwind CSS"],
  ];

  return (
    <div className="flex h-full flex-col items-center overflow-y-auto bg-[#fafafa] px-6 pt-4 pb-5 text-center">
      <div className="size-20 shrink-0">
        <AboutIcon />
      </div>
      <h1 className="mt-4 text-[20px] font-bold">{profile.name}</h1>
      <p className="text-[12px] text-[#6e6e73]">Personal Website</p>
      <dl className="mt-4 grid w-full grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-left text-[11px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-right font-semibold text-black/70">{k}</dt>
            <dd className="truncate text-black/55">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto flex gap-2">
        <button
          type="button"
          onClick={() => openApp("notes", "about")}
          className="rounded-md border border-[#d2d2d7] bg-white px-3 py-1 text-[13px] shadow-sm hover:bg-[#f2f2f4]"
        >
          More Info…
        </button>
        <a
          href="/about"
          target="_blank"
          rel="noopener"
          className="rounded-md border border-[#d2d2d7] bg-white px-3 py-1 text-[13px] shadow-sm hover:bg-[#f2f2f4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a64dc]"
        >
          About page ↗
        </a>
      </div>
    </div>
  );
}
