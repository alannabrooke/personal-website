"use client";

import { BatteryFull, History, Search, SlidersHorizontal, Wifi } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { socials } from "@/data/content";
import { cx } from "@/lib/cx";
import { announce, focusMenuItem, menuKeyDown, windowFrame } from "./a11y";
import { APPS, LAB_LAUNCHER } from "./apps";
import { BrandMark } from "./BrandMark";
import { useDesktop } from "./DesktopContext";
import { DesktopSearch, SITE_PAGES, TOGGLE_SEARCH } from "./DesktopSearch";
import { SHOW_LAB } from "./Dock";
import { useNowMinutes } from "./hooks";
import { useWallpaper } from "./labWallpaper";
import { useOs, useSwitchOs } from "./os";
import { useTimeMachine } from "./portrait/timeMachine";
import { WIN98_NAMES } from "./win98/names";
import { WindowsFlag } from "./win98/WindowsFlag";
import { MENU_BAR_H, type AppId } from "./types";
import { sendWindowCommand, type WindowCommand } from "./windowCommands";

export type MenuItem =
  | { separator: true }
  | { label: string; action?: () => void; checked?: boolean; disabled?: boolean; hint?: string };

type Menu = { id: string; label: React.ReactNode; bold?: boolean; items: MenuItem[]; mobile?: boolean };

export const SEP: MenuItem = { separator: true };
const STATUS_BUTTON = "flex h-full items-center rounded-[4px] px-2 hover:bg-white/20 aria-expanded:bg-white/25 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/80";

export function MenuBar() {
  const { state, dispatch, openApp, closeApp, isMobile } = useDesktop();
  // Which menu is open, and whether the keyboard opened it (focus then goes to its first or last item).
  const [menu, setMenu] = useState<{ id: string; focus?: "first" | "last" } | null>(null);
  const openMenu = menu?.id ?? null;
  const setOpenMenu = (id: string | null, focus?: "first" | "last") => setMenu(id ? { id, focus } : null);
  const barRef = useRef<HTMLElement>(null);
  const menuId = useId();
  const switchOs = useSwitchOs();
  const win98 = useOs() === "win98";
  const [timeMachine, setTimeMachine] = useTimeMachine();
  const { wallpaper } = useWallpaper();
  const canTimeTravel = !win98 && wallpaper === "portrait";

  const focused = state.focused;
  const app = focused ?? "finder";
  // Launchpad's slot also shows the Lab's grid (see LAB_LAUNCHER in apps.tsx).
  const appName = app === "launchpad" && state.wins.launchpad.payload === LAB_LAUNCHER ? "Lab" : (win98 && WIN98_NAMES[app === "trash" ? "finder" : app]) || APPS[app].name;
  const command = (value: WindowCommand) => () => sendWindowCommand(app, value);

  useEffect(() => {
    if (!openMenu) return;
    const onDown = (e: PointerEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenu(null);
      barRef.current?.querySelector<HTMLElement>('[aria-expanded="true"][data-menu-trigger]')?.focus();
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [openMenu]);

  useEffect(() => {
    const toggle = () => setMenu((prev) => (prev?.id === "search" ? null : { id: "search" }));
    window.addEventListener(TOGGLE_SEARCH, toggle);
    return () => window.removeEventListener(TOGGLE_SEARCH, toggle);
  }, []);

  const openWindows = (Object.keys(state.wins) as AppId[])
    .filter((id) => state.wins[id].open)
    .sort((a, b) => state.wins[a].z - state.wins[b].z);

  /** Left and Right walk along the menu bar. With a menu open, the next one opens in its place. */
  const stepMenu = (from: HTMLElement | null, by: number, open: boolean) => {
    const triggers = [...(from?.closest('[role="menubar"]')?.querySelectorAll<HTMLElement>("[data-menu-trigger]") ?? [])];
    const next = from && triggers[(triggers.indexOf(from) + by + triggers.length) % triggers.length];
    if (!next) return;
    next.focus();
    if (open) setOpenMenu(next.dataset.menuTrigger ?? null, "first");
  };
  const triggerKeys = (id: string, inBar: boolean) => (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpenMenu(id, e.key === "ArrowDown" ? "first" : "last");
    } else if (inBar && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      e.preventDefault();
      stepMenu(e.currentTarget, e.key === "ArrowRight" ? 1 : -1, openMenu !== null);
    }
  };
  // A click from the keyboard or assistive technology (a detail of 0) lands on the first item, as a menu button should.
  const triggerClick = (id: string) => (e: React.MouseEvent) => setOpenMenu(openMenu === id ? null : id, e.detail === 0 ? "first" : undefined);
  /** Tab leaves the menu: close it and go on from its button. */
  const closeToTrigger = (id: string) => {
    setMenu(null);
    document.getElementById(`${menuId}-${id}`)?.focus();
  };

  const focusFrame = () => {
    if (!focused) return;
    windowFrame(focused)?.focus({ preventScroll: true });
    announce(`${APPS[focused].title || APPS[focused].name}: arrow keys move the window, Shift and arrow keys resize it.`);
  };

  const enterFullScreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const desktopItems: MenuItem[] = [
    { label: "Show Desktop", action: () => dispatch({ type: "showDesktop" }) },
    { label: "Toggle Full Screen", action: enterFullScreen },
  ];
  const fileActions: MenuItem[] = [
    ...(app === "notes" ? [{ label: "New Note", action: command("new-note") }] : []),
    ...(app === "mail" ? [{ label: "New Message", action: command("new-message") }] : []),
    ...(app === "photos" ? [{ label: "Import Photos…", action: command("import-photos") }] : []),
    ...(APPS[app].name === "Finder" ? [{ label: "Open Projects", action: () => openApp("finder", "projects") }] : []),
    ...(app === "preview" ? [{ label: "Open Résumé", action: () => openApp("preview", "resume") }] : []),
    { label: "Close Window", disabled: !focused, action: () => focused && closeApp(focused) },
  ];
  const viewActions: MenuItem[] = app === "finder" && focused ? [
    { label: "as Icons", action: command("icons") },
    { label: "as List", action: command("list") },
    { label: "as Gallery", action: command("gallery") },
    SEP,
    { label: "Quick Look", action: command("quick-look") },
  ] : app === "notes" ? [
    { label: "Toggle Note List", action: command("sidebar") },
  ] : app === "photos" ? [
    { label: "Photo Library", action: command("show-library") },
  ] : app === "preview" ? [
    { label: "Toggle Thumbnails", action: command("sidebar") },
    SEP,
    { label: "Zoom In", action: command("zoom-in") },
    { label: "Zoom Out", action: command("zoom-out") },
    { label: "Actual Size", action: command("actual-size") },
    { label: "Fit Width", action: command("fit") },
  ] : [];

  const menus: Menu[] = [
    {
      id: "logo",
      mobile: true,
      label: win98 ? <WindowsFlag className="size-[14px]" /> : <BrandMark className="size-[15px]" />,
      items: [
        { label: "About This Site", action: () => openApp("about") },
        { label: "Apps", action: () => openApp("launchpad") },
        { label: "System Settings", action: () => openApp("settings") },
        SEP,
        ...desktopItems,
        SEP,
        { label: "Lock Screen", action: () => dispatch({ type: "setLocked", locked: true }) },
        { label: "Restart…", action: () => window.location.reload() },
        { label: "Shut Down…", action: () => dispatch({ type: "power", power: "off" }) },
      ],
    },
    {
      id: "app",
      bold: true,
      mobile: true,
      label: appName,
      items: [
        { label: "About This Site", action: () => openApp("about") },
        SEP,
        { label: `Hide ${appName}`, disabled: !focused, action: () => focused && dispatch({ type: "minimize", id: focused }) },
        SEP,
        { label: `Quit ${appName}`, disabled: !focused, action: () => focused && closeApp(focused) },
      ],
    },
    {
      id: "file",
      label: "File",
      items: fileActions,
    },
    ...(app === "notes" || app === "finder" ? [{
      id: "edit",
      label: "Edit",
      items: [{ label: "Find…", action: focused ? command("find") : () => setOpenMenu("search") }],
    }] : []),
    {
      id: "view",
      label: "View",
      items: [...viewActions, ...(viewActions.length ? [SEP] : []), { label: "Toggle Full Screen", action: enterFullScreen }],
    },
    ...(APPS[app].name === "Finder" ? [{
      id: "go",
      label: "Go",
      items: [
        ...(focused === "finder" ? [
          { label: "Back", action: command("back") },
          { label: "Forward", action: command("forward") },
          SEP,
        ] : []),
        { label: "Projects", action: () => openApp("finder", "projects") },
        { label: "About Me", action: () => openApp("notes", "about") },
        { label: "Résumé", action: () => openApp("preview") },
        { label: "Contact", action: () => openApp("mail") },
        { label: "Lab", action: () => window.dispatchEvent(new Event(SHOW_LAB)) },
        SEP,
        // The same content as plain pages, outside the desktop.
        ...SITE_PAGES.map((page) => ({ label: page.title, hint: "↗", action: () => window.open(page.href, "_blank", "noopener") })),
        SEP,
        ...socials.map((s) => ({ label: s.label, hint: "↗", action: () => window.open(s.href, "_blank", "noopener") })),
      ],
    }] : []),
    ...(app === "terminal" ? [{
      id: "shell",
      label: "Shell",
      items: [{ label: "Clear Screen", action: command("clear") }],
    }] : []),
    {
      id: "window",
      label: "Window",
      items: [
        { label: "Minimize", disabled: !focused || APPS[app].resizable === false, action: () => focused && dispatch({ type: "minimize", id: focused }) },
        { label: "Zoom", disabled: !focused || isMobile || APPS[app].resizable === false, action: () => focused && dispatch({ type: "toggleMax", id: focused }) },
        // The keyboard's way to drag a window: these put focus on its frame, which answers the arrow keys (Window.tsx).
        { label: "Move", hint: "← ↑ ↓ →", disabled: !focused || isMobile || state.wins[app].maximized, action: focusFrame },
        { label: "Resize", hint: "⇧ ← ↑ ↓ →", disabled: !focused || isMobile || state.wins[app].maximized || APPS[app].resizable === false, action: focusFrame },
        { label: "Next Window", hint: "⌃ `", disabled: openWindows.length < 2, action: () => dispatch({ type: "focus", id: openWindows.filter((id) => id !== "launchpad")[0] }) },
        ...(openWindows.length ? [SEP] : []),
        ...openWindows.map((id) => ({
          label: APPS[id].title || "About This Site",
          checked: id === focused,
          action: () => dispatch({ type: "focus", id }),
        })),
      ],
    },
    {
      id: "help",
      label: "Help",
      items: [
        { label: "Search this Desktop…", hint: "⌘K", action: () => setOpenMenu("search") },
        ...(app === "terminal" ? [{ label: "Terminal Commands", action: command("terminal-help") }] : []),
        { label: "Contact Me", action: () => openApp("mail") },
      ],
    },
  ];

  const visible = isMobile ? menus.filter((m) => m.mobile) : menus;
  // The one menu Tab stops on: the open one, or else the first.
  const tabStop = visible.some((m) => m.id === openMenu) ? openMenu : visible[0].id;

  return (
    <header
      ref={barRef}
      style={{ height: MENU_BAR_H }}
      className={cx(
        "fixed inset-x-0 top-0 z-[10000] flex items-center justify-between px-2 text-[13px]",
        // The tint is what keeps white 13px text above 4.5:1 on the lightest wallpaper.
        win98 ? "win-menubar" : "menubar bg-black/30 text-white shadow-[0_0.5px_0_rgba(0,0,0,0.15)] backdrop-blur-2xl [text-shadow:0_0_6px_rgba(0,0,0,0.25)]",
      )}
    >
      {/* One Tab stop: the arrow keys walk between the menus, as in any menu bar. */}
      <div role="menubar" aria-label="Desktop menu bar" className="flex h-full items-center">
        {visible.map((m) => (
          <div key={m.id} role="none" className="relative h-full">
            <button
              type="button"
              role="menuitem"
              id={`${menuId}-${m.id}`}
              data-menu-trigger={m.id}
              tabIndex={m.id === tabStop ? 0 : -1}
              aria-label={m.id === "logo" ? "Main menu" : undefined}
              aria-haspopup="menu"
              aria-expanded={openMenu === m.id}
              onClick={triggerClick(m.id)}
              onPointerEnter={() => openMenu && visible.some((entry) => entry.id === openMenu) && setOpenMenu(m.id)}
              onKeyDown={triggerKeys(m.id, true)}
              className={cx(
                "flex h-full items-center rounded-[4px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/80",
                m.bold && "font-bold",
                m.id === "logo" ? "px-3" : "px-2.5",
                openMenu === m.id && "bg-white/25",
              )}
            >
              {m.label}
            </button>
            {openMenu === m.id && (
              <MenuDropdown
                items={m.items}
                labelledBy={`${menuId}-${m.id}`}
                focus={menu?.focus}
                onDone={() => setMenu(null)}
                onLeave={() => closeToTrigger(m.id)}
                onStep={(by) => stepMenu(document.getElementById(`${menuId}-${m.id}`), by, true)}
              />
            )}
          </div>
        ))}
      </div>

      <div className="menubar-status flex h-full items-center gap-0.5">
        {!isMobile && (
          <>
            <span aria-hidden="true" className="flex h-full items-center px-2">
              <BatteryFull className="size-[19px]" strokeWidth={1.6} />
            </span>
            <span aria-hidden="true" className="flex h-full items-center px-2">
              <Wifi className="size-[15px]" strokeWidth={2.2} />
            </span>
          </>
        )}
        {canTimeTravel && (
          <button
            type="button"
            aria-pressed={timeMachine}
            aria-label="Time Machine"
            title={timeMachine ? "Time Machine is on: hover the portrait" : "Time Machine: look beneath the portrait"}
            onClick={() => {
              setOpenMenu(null);
              setTimeMachine(!timeMachine);
            }}
            className={cx(STATUS_BUTTON, timeMachine && "bg-white/25")}
          >
            <History className={cx("size-[14px]", timeMachine && "motion-safe:animate-[spin_1.2s_ease-out_reverse_1]")} strokeWidth={2.2} />
          </button>
        )}
        {!isMobile && (
          <button
            type="button"
            data-os-toggle
            aria-label={win98 ? "Switch to Mac" : "Switch to Windows 98"}
            title={win98 ? "Switch to Mac" : "Switch to Windows 98"}
            onClick={(e) => {
              setOpenMenu(null);
              switchOs(e.currentTarget);
            }}
            className={STATUS_BUTTON}
          >
            {win98 ? <BrandMark className="size-[14px]" /> : <WindowsFlag className="size-[14px]" />}
            {/* Named on wide screens, so the other desktop is found without hunting through icons. */}
            <span className="ml-1.5 max-lg:hidden">{win98 ? "Mac" : "Windows 98"}</span>
          </button>
        )}
        <button
          type="button"
          data-menu-trigger="search"
          aria-label="Search this desktop"
          aria-expanded={openMenu === "search"}
          onClick={() => setOpenMenu(openMenu === "search" ? null : "search")}
          className={STATUS_BUTTON}
        >
          <Search className="size-[14px]" strokeWidth={2.4} />
        </button>
        <div className="relative h-full">
          <button
            type="button"
            id={`${menuId}-controls`}
            data-menu-trigger="controls"
            aria-label="Desktop controls"
            aria-haspopup="menu"
            aria-expanded={openMenu === "controls"}
            onClick={triggerClick("controls")}
            onKeyDown={triggerKeys("controls", false)}
            className={STATUS_BUTTON}
          >
            <SlidersHorizontal className="size-[14px]" strokeWidth={2.2} />
          </button>
          {openMenu === "controls" && (
            <MenuDropdown items={desktopItems} labelledBy={`${menuId}-controls`} focus={menu?.focus} onDone={() => setMenu(null)} onLeave={() => closeToTrigger("controls")} alignRight />
          )}
        </div>
        <Clock compact={isMobile} />
      </div>
      {openMenu === "search" && <DesktopSearch onDone={() => setOpenMenu(null)} />}
    </header>
  );
}

type DropdownProps = {
  items: MenuItem[];
  /** The id of the button that opens this menu, which names it. */
  labelledBy?: string;
  /** A name for a menu with no button of its own. */
  label?: string;
  /** Places the menu at a point on the screen (the desktop's right-click menu) and not under a button. */
  at?: { x: number; y: number };
  /** Set when the keyboard opened the menu: focus goes straight to this item. */
  focus?: "first" | "last";
  onDone: () => void;
  /** Tab was pressed: close and carry on from the menu's button. */
  onLeave: () => void;
  /** Left or Right was pressed: move to the neighbouring menu, if this menu has neighbours. */
  onStep?: (by: number) => void;
  alignRight?: boolean;
};

export function MenuDropdown({ items, labelledBy, label, at, focus, onDone, onLeave, onStep, alignRight }: DropdownProps) {
  // Runs when the menu appears. `focus` is fixed for the life of one open menu.
  const focusItem = useCallback((menu: HTMLDivElement | null) => {
    if (focus) focusMenuItem(menu, focus);
  }, [focus]);

  return (
    <div
      ref={focusItem}
      role="menu"
      aria-labelledby={labelledBy}
      aria-label={label}
      style={at && { left: at.x, top: at.y }}
      onKeyDown={(e) => {
        if (menuKeyDown(e)) return;
        if (e.key === "Tab") onLeave();
        else if (onStep && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
          e.preventDefault();
          onStep(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
      className={cx(
        "min-w-[220px] rounded-[8px] border border-black/10 bg-[#f6f6f6]/80 p-[5px] text-[13px] text-black shadow-[0_10px_30px_rgba(0,0,0,0.25)] backdrop-blur-2xl [text-shadow:none] animate-menu-in",
        at ? "desktop-menu fixed z-[9500]" : cx("absolute top-[calc(100%+1px)]", alignRight ? "right-0" : "left-0"),
      )}
    >
      {items.map((item, i) =>
        "separator" in item ? (
          <div key={i} role="separator" className="mx-2.5 my-[5px] h-px bg-black/10" />
        ) : (
          <button
            key={i}
            type="button"
            role={item.checked === undefined ? "menuitem" : "menuitemcheckbox"}
            aria-checked={item.checked}
            tabIndex={-1}
            disabled={item.disabled}
            onClick={() => {
              onDone();
              item.action?.();
            }}
            className="group flex h-6 w-full items-center gap-1 rounded-[4px] pl-1 pr-2.5 text-left enabled:hover:bg-[#2f6ee6] enabled:hover:text-white focus-visible:bg-[#2f6ee6] focus-visible:text-white focus-visible:outline-hidden disabled:text-black/30"
          >
            <span aria-hidden="true" className="w-4 text-center text-[11px]">{item.checked ? "✓" : ""}</span>
            <span data-menu-label className="flex-1">{item.label}</span>
            {item.hint && <span aria-hidden="true" className="pl-4 text-black/60 group-enabled:group-hover:text-white group-focus-visible:text-white">{item.hint}</span>}
          </button>
        ),
      )}
    </div>
  );
}

const menuDate = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const menuTime = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

const menuTime24 = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
/** Swatch Internet Time, 1998's idea of the future: the day in 1000 beats, the same everywhere (UTC+1). */
const beats = (d: Date) => `@${String(Math.floor((((d.getTime() / 1000 + 3600) % 86_400) / 86.4))).padStart(3, "0")}.beats`;
const CLOCK_FACES = [(d: Date) => menuTime.format(d), (d: Date) => menuTime24.format(d), beats];

/** Pressing the clock changes how it tells the time. The third way is an easter egg. */
function Clock({ compact }: { compact?: boolean }) {
  const now = useNowMinutes();
  const [face, setFace] = useState(0);
  if (now === null) return <span className="px-2" />;
  const d = new Date(now * 60_000);
  const time = CLOCK_FACES[face](d);
  return (
    <button
      type="button"
      aria-label={`${face === 2 ? `Swatch Internet Time, ${time}` : time}. Change how the clock shows the time`}
      title={face === 2 ? "Swatch Internet Time: the day in 1000 beats" : undefined}
      onClick={() => setFace((face + 1) % CLOCK_FACES.length)}
      className={cx(STATUS_BUTTON, "gap-2 whitespace-nowrap tabular-nums")}
    >
      {!compact && <span>{menuDate.format(d).replace(",", "")}</span>}
      <span>{time}</span>
    </button>
  );
}
