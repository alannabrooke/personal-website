"use client";

import { ArrowUpRight } from "lucide-react";
import { memo, useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { githubLink } from "@/data/content";
import { labTools } from "@/lab/registry";
import { cx } from "@/lib/cx";
import { useDesktopPreferences } from "@/components/apps/library/storage";
import { focusMenuItem, menuKeyDown, usingKeyboard } from "./a11y";
import { APPS, LAB_LAUNCHER, LabLauncher, preloadApp } from "./apps";
import { useDesktop, useDesktopActions } from "./DesktopContext";
import { useMediaQuery, useViewport } from "./hooks";
import { GitHubIcon } from "./icons";
import { LibraryIcon } from "./libraryIcons";
import type { AppId } from "./types";

const DOCK_APPS: AppId[] = ["finder", "launchpad", "notes", "mail", "preview", "photos", "terminal"];
/** Apps with a place of their own in the dock. Any other app gets an icon while it is open, as on a Mac. */
const PINNED = new Set<AppId>([...DOCK_APPS, "linkedin", "trash"]);

/** Fire this on `window` to open the Lab's full-screen grid from anywhere (the Go menu, the desktop's own menu). */
export const SHOW_LAB = "desktop:show-lab";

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

  // Launchpad's slot shows one of two grids: all the apps, or the Lab. Each has its own dock icon.
  const labShowing = state.wins.launchpad.open && state.wins.launchpad.payload === LAB_LAUNCHER;
  const appItem = (id: AppId, label?: string) => (
    <AppDockItem key={id} id={id} label={label} base={base} open={state.wins[id].open && !(id === "launchpad" && labShowing)} minimized={state.wins[id].minimized} launch={state.wins[id].launch} />
  );
  // In the order they were opened, so an icon never jumps when another app opens.
  const guests = (Object.keys(state.wins) as AppId[])
    .filter((id) => state.wins[id].open && !PINNED.has(id))
    .sort((a, b) => state.wins[a].launch - state.wins[b].launch);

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
        <LabStack base={base} showing={labShowing} />
        {guests.length > 0 && <Divider />}
        {guests.map((id) => appItem(id, APPS[id].title || APPS[id].name))}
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
const AppDockItem = memo(function AppDockItem({ id, label, base, open, minimized, launch }: { id: AppId; label?: string; base: number; open: boolean; minimized: boolean; launch: number }) {
  const { openApp, closeApp } = useDesktopActions();
  const app = APPS[id];
  return (
    <DockItem
      dockKey={id}
      label={label ?? app.name}
      Icon={app.Icon}
      base={base}
      running={open}
      minimized={open && minimized}
      expanded={id === "launchpad" ? open : undefined}
      bounceKey={launch}
      // The Apps icon toggles Launchpad, like F4 on a Mac.
      onClick={() => (id === "launchpad" && open ? closeApp(id) : openApp(id))}
      onWarm={() => preloadApp(id)}
    />
  );
});

const LabStackIcon = () => <LibraryIcon id="lab" />;

/**
 * The Lab in the dock. A click opens the Lab's full-screen grid (apps/library/LabLauncher.tsx).
 * A right click (or Shift+F10) opens a short menu of the tools, each a window of its own.
 */
const LabStack = memo(function LabStack({ base, showing }: { base: number; showing: boolean }) {
  const { openApp, closeApp } = useDesktopActions();
  // The menu. "keys" when the keyboard opened it: focus then goes to the first tool.
  const [open, setOpen] = useState<false | "pointer" | "keys">(false);
  const focusFirst = useCallback((menu: HTMLDivElement | null) => {
    if (open === "keys") focusMenuItem(menu, "first");
  }, [open]);
  const toggle = () => document.querySelector<HTMLElement>('[data-dock-key="lab"] > button');

  useEffect(() => {
    const show = () => openApp("launchpad", LAB_LAUNCHER);
    window.addEventListener(SHOW_LAB, show);
    return () => window.removeEventListener(SHOW_LAB, show);
  }, [openApp]);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!(event.target as Element).closest?.('[data-dock-key="lab"]')) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Only this layer closes: Launchpad and the menus listen for Escape too.
      event.stopPropagation();
      setOpen(false);
      toggle()?.focus();
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  return (
    <DockItem
      dockKey="lab"
      label="Lab"
      Icon={LabStackIcon}
      base={base}
      expanded={showing}
      // Like the Apps icon, it toggles its grid.
      onClick={() => {
        setOpen(false);
        if (showing) closeApp("launchpad");
        else openApp("launchpad", LAB_LAUNCHER);
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        setOpen(open ? false : usingKeyboard() ? "keys" : "pointer");
      }}
      onWarm={LabLauncher.preload}
    >
      {open && (
        <div
          ref={focusFirst}
          role="menu"
          aria-label="Lab tools"
          className="lab-stack"
          onKeyDown={(event) => {
            if (menuKeyDown(event) || event.key !== "Tab") return;
            // Tab leaves the menu: close it and carry on from its button.
            setOpen(false);
            toggle()?.focus();
          }}
        >
          {labTools.map((tool, index) => (
            <button
              key={tool.slug}
              type="button"
              role="menuitem"
              tabIndex={-1}
              style={{ "--i": index } as React.CSSProperties}
              onPointerEnter={() => preloadApp(`lab-${tool.slug}`)}
              onClick={() => {
                setOpen(false);
                openApp(`lab-${tool.slug}`);
              }}
            >
              <span className="lab-stack-art"><LibraryIcon id={`lab-${tool.slug}`} /></span>
              <span><span data-menu-label>{tool.title}</span><small>{tool.kicker}</small></span>
            </button>
          ))}
          <a role="menuitem" tabIndex={-1} href="/lab" target="_blank" rel="noopener" style={{ "--i": labTools.length } as React.CSSProperties} onClick={() => setOpen(false)}>
            <span data-menu-label>All tools, as pages</span>
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </a>
        </div>
      )}
    </DockItem>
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
  /** The app's window is tucked away in this icon: the dot under it turns hollow. */
  minimized?: boolean;
  /** For a button that shows and hides something (the Apps grid), whether it is showing. */
  expanded?: boolean;
  bounceKey?: number;
  onClick?: (event: React.MouseEvent) => void;
  /** A right click, or the keyboard's menu key. */
  onContextMenu?: (event: React.MouseEvent) => void;
  /** Called when the pointer or keyboard focus reaches the icon, to fetch the app early. */
  onWarm?: () => void;
  href?: string;
  /** A menu that sits above the icon while it is open. */
  children?: ReactNode;
};

const DockItem = memo(function DockItem({ dockKey, label, Icon, base, running, minimized, expanded, bounceKey, onClick, onContextMenu, onWarm, href, children }: ItemProps) {
  const content = (
    <>
      <span className="dock-tooltip pointer-events-none absolute -top-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-[3px] text-[13px] font-medium group-hover:block group-focus-visible:block">
        {label}
      </span>
      <div key={bounceKey} className={cx("size-full", bounceKey ? "animate-dock-bounce" : "")}>
        <Icon />
      </div>
      {running && <span className={cx("dock-running absolute -bottom-[6px] left-1/2 -translate-x-1/2 rounded-full", minimized ? "size-[5px] border border-white/90" : "size-1 bg-white/90")} />}
    </>
  );

  const common = {
    // The dot under a running app is only visual, so the name says it too.
    "aria-label": running && expanded === undefined ? `${label}, ${minimized ? "minimized" : "open"}` : label,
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
        <button {...common} type="button" aria-expanded={expanded} onClick={onClick} onContextMenu={onContextMenu}>
          {content}
        </button>
      )}
      {children}
    </div>
  );
});
