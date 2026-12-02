"use client";

import { memo, useRef, type ComponentType } from "react";
import { githubLink } from "@/data/content";
import { cx } from "@/lib/cx";
import { useDesktopPreferences } from "@/components/apps/library/storage";
import { APPS, preloadApp } from "./apps";
import { useDesktop, useDesktopActions } from "./DesktopContext";
import { useMediaQuery, useViewport } from "./hooks";
import { GitHubIcon } from "./icons";
import type { AppId } from "./types";

const DOCK_APPS: AppId[] = ["finder", "launchpad", "notes", "mail", "preview", "photos", "terminal"];

const BASE = 57;
const MAX = 78;
const RANGE = 140;

export function Dock() {
  const { state, isMobile } = useDesktop();
  const [preferences] = useDesktopPreferences();
  const { w: viewportWidth } = useViewport();
  const navRef = useRef<HTMLElement>(null);
  const base = isMobile ? Math.max(24, Math.min(44, Math.floor((viewportWidth - 78) / (DOCK_APPS.length + 2)))) : BASE;
  // Icons that swell under the pointer are motion too.
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const magnify = !isMobile && preferences.magnification && !reducedMotion;

  // Magnification follows the pointer outside React: each frame writes the icon sizes
  // straight to the elements, so moving the mouse over the dock re-renders nothing.
  const icons = useRef<{ el: HTMLElement; center: number }[]>([]);
  const frame = useRef(0);
  // Measure every icon's resting centre when the cursor enters (the dock is unmagnified then).
  const measure = () => {
    icons.current = [...(navRef.current?.querySelectorAll<HTMLElement>("[data-dock-key]") ?? [])].map((el) => {
      const r = el.getBoundingClientRect();
      return { el, center: r.left + r.width / 2 };
    });
  };
  /** Sizes each icon by the cursor's distance from its resting centre. Null puts them all back. */
  const scale = (mouseX: number | null) => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      for (const { el, center } of icons.current) {
        const t = mouseX === null ? 0 : Math.max(0, 1 - Math.abs(mouseX - center) / RANGE);
        const size = base + (MAX - base) * Math.sin((t * Math.PI) / 2) ** 2;
        el.style.width = el.style.height = `${size}px`;
      }
    });
  };

  const appItem = (id: AppId, label?: string) => (
    <AppDockItem key={id} id={id} label={label} base={base} open={state.wins[id].open} launch={state.wins[id].launch} />
  );

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-2.5 z-[9000] flex justify-center">
      <nav
        ref={navRef}
        aria-label="Dock"
        onMouseEnter={magnify ? measure : undefined}
        onMouseMove={magnify ? (e) => scale(e.clientX) : undefined}
        onMouseLeave={() => scale(null)}
        className="dock-glass pointer-events-auto flex items-end gap-1.5 rounded-[23px] px-2.5 pt-2 pb-3"
      >
        {DOCK_APPS.map((id) => appItem(id))}
        {!isMobile && (
          <>
            <Divider />
            <DockItem dockKey="github" label={githubLink.label} Icon={GitHubIcon} base={base} href={githubLink.href} />
          </>
        )}
        {appItem("linkedin", "LinkedIn")}
        <Divider />
        {appItem("trash", "Trash")}
      </nav>
    </div>
  );
}

/** An app's dock icon. Memoised on the two facts it shows, so other windows' changes pass it by. */
const AppDockItem = memo(function AppDockItem({ id, label, base, open, launch }: { id: AppId; label?: string; base: number; open: boolean; launch: number }) {
  const { openApp, closeApp } = useDesktopActions();
  const app = APPS[id];
  return (
    <DockItem
      dockKey={id}
      label={label ?? app.name}
      Icon={app.Icon}
      base={base}
      running={open}
      expanded={id === "launchpad" ? open : undefined}
      bounceKey={launch}
      // The Apps icon toggles Launchpad, like F4 on a Mac.
      onClick={() => (id === "launchpad" && open ? closeApp(id) : openApp(id))}
      onWarm={() => preloadApp(id)}
    />
  );
});

function Divider() {
  return <div className="mx-0.5 mb-1 h-10 w-px shrink-0 self-end bg-white/25" />;
}

type ItemProps = {
  dockKey: string;
  label: string;
  Icon: ComponentType;
  /** The resting size. The dock writes larger sizes to the element while the pointer is near. */
  base: number;
  running?: boolean;
  /** For a button that shows and hides something (the Apps grid), whether it is showing. */
  expanded?: boolean;
  bounceKey?: number;
  onClick?: () => void;
  /** Called when the pointer or keyboard focus reaches the icon, to fetch the app early. */
  onWarm?: () => void;
  href?: string;
};

const DockItem = memo(function DockItem({ dockKey, label, Icon, base, running, expanded, bounceKey, onClick, onWarm, href }: ItemProps) {
  const content = (
    <>
      <span className="dock-tooltip pointer-events-none absolute -top-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-[3px] text-[13px] font-medium group-hover:block group-focus-visible:block">
        {label}
      </span>
      <div key={bounceKey} className={cx("size-full", bounceKey ? "animate-dock-bounce" : "")}>
        <Icon />
      </div>
      {running && <span className="dock-running absolute -bottom-[6px] left-1/2 size-1 -translate-x-1/2 rounded-full bg-white/90" />}
    </>
  );

  const common = {
    // The dot under a running app is only visual, so the name says it too.
    "aria-label": running && expanded === undefined ? `${label}, open` : label,
    className: "group relative block size-full rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
  };

  return (
    <div
      data-dock-key={dockKey}
      onPointerEnter={onWarm}
      onFocus={onWarm}
      style={{ width: base, height: base }}
      className="relative shrink-0 transition-[width,height] duration-100 ease-out"
    >
      {href ? (
        <a {...common} href={href} target="_blank" rel="noopener noreferrer">
          {content}
        </a>
      ) : (
        <button {...common} type="button" aria-expanded={expanded} onClick={onClick}>
          {content}
        </button>
      )}
    </div>
  );
});
