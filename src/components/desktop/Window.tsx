"use client";

import { ChevronLeft } from "lucide-react";
import { memo, Suspense, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { cx } from "@/lib/cx";
import { windowName } from "./a11y";
import { APPS, type AppDef, type AppView } from "./apps";
import { AppBoundary, AppLoading } from "./Boundary";
import { useDesktopActions } from "./DesktopContext";
import { useDragRect } from "./drag";
import { useViewport } from "./hooks";
import { TrafficLights } from "./TrafficLights";
import { WIN98_NAMES } from "./win98/names";
import { osInsets, useOs } from "./os";
import { fitRect, RESIZE_CURSOR, RESIZE_HANDLES, resizeRect, type Rect, type ResizeDir, type Screen } from "./resize";
import type { AppId, WinState } from "./types";
import { useLiveTitle } from "./windowTitles";

function resolveRect(app: AppDef, st: WinState, vw: number, vh: number, inset: { top: number; bottom: number }): Rect {
  const { top: MENU_BAR_H, bottom: DOCK_SPACE } = inset;
  const w = st.w ?? Math.min(app.size.w, vw - 24);
  const h = st.h ?? Math.min(app.size.h, vh - MENU_BAR_H - DOCK_SPACE - 16);
  const offset = (st.slot % 6) * 26;
  const x = st.x ?? Math.max(8, Math.min(vw - w - 8, Math.round((vw - w) / 2) + offset));
  const y =
    st.y ??
    Math.max(MENU_BAR_H + 8, Math.min(
      vh - DOCK_SPACE - h,
      Math.round(MENU_BAR_H + (vh - MENU_BAR_H - DOCK_SPACE - h) / 2) + offset,
    ));
  return { x, y, w, h };
}

const INTERACTIVE = "button, a, input, textarea, select, [data-no-drag]";

/**
 * Where a minimized window shrinks to: its own dock icon or taskbar button, the Apps icon
 * when it has neither, and failing that the bottom of the screen.
 */
function restingPlace(id: AppId, vw: number, vh: number): Rect {
  const target = document.querySelector(`[data-dock-key="${id}"], [data-task="${id}"]`) ?? document.querySelector('[data-dock-key="launchpad"]');
  if (!target) return { x: vw / 2 - 24, y: vh - 24, w: 48, h: 48 };
  const { left, top, width, height } = target.getBoundingClientRect();
  return { x: left, y: top, w: width, h: height };
}

/** How long a window takes to grow or shrink when it is zoomed. */
const ZOOM_MS = 260;

/** How far one arrow key press moves or resizes a window, and which way. */
const KEY_STEP = 16;
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** The app itself. Memoised, so moving, focusing or zooming its window never re-renders it. */
const AppBody = memo(function AppBody({ id, name, View, payload }: { id: AppId; name: string; View: AppView; payload?: string }) {
  const { closeApp } = useDesktopActions();
  return (
    <AppBoundary name={name} onRetry={View.preload} onClose={() => closeApp(id)}>
      <Suspense fallback={<AppLoading name={name} />}>
        <View payload={payload} />
      </Suspense>
    </AppBoundary>
  );
});

/** One app window. Memoised on its own slice of the state, so other windows' changes pass it by. */
export const Window = memo(function Window({ id, st, active }: { id: AppId; st: WinState; active: boolean }) {
  const { dispatch, closeApp, isMobile } = useDesktopActions();
  const { w: vw, h: vh } = useViewport();
  const app = APPS[id];
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRect = useDragRect();
  const os = useOs();
  const win98 = os === "win98";
  const liveTitle = useLiveTitle(id);
  /** The 98 window frame and title bar. On phones the handheld's own bars stand in for it. */
  const framed = win98 && !isMobile;
  const inset = osInsets(os);
  const { top: MENU_BAR_H, bottom: DOCK_SPACE } = inset;

  // Animate the frame only while zooming, so dragging and browser resizes stay instant.
  const [wasMaximized, setWasMaximized] = useState(st.maximized);
  const [zooming, setZooming] = useState(false);
  if (wasMaximized !== st.maximized) {
    setWasMaximized(st.maximized);
    setZooming(true);
  }
  useEffect(() => {
    if (!zooming) return;
    const timeout = window.setTimeout(() => setZooming(false), ZOOM_MS + 40);
    return () => window.clearTimeout(timeout);
  }, [zooming, st.maximized]);

  // Whole windows stay on screen: below the menu bar, and above the taskbar on Windows.
  // The Mac dock floats over windows, as on a real Mac, so they may slide under it.
  const screen: Screen = { w: vw, h: vh, top: MENU_BAR_H, bottom: win98 ? DOCK_SPACE : 0 };
  const clampPos = (r: Rect) => fitRect(r, screen);

  // Re-fitted on every render, so resizing the browser never strands a window off screen.
  const rect = clampPos(resolveRect(app, st, vw, vh, inset));
  const canResize = app.resizable !== false && !isMobile && !st.maximized;

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!active) dispatch({ type: "focus", id });
    const target = e.target as HTMLElement;
    if (
      e.button !== 0 ||
      isMobile ||
      st.maximized ||
      !target.closest("[data-drag-region]") ||
      target.closest(INTERACTIVE)
    )
      return;
    e.preventDefault();
    // Shaking a window (a few quick changes of direction) tucks all the others away, as on a Mac.
    const shake = { x: 0, direction: 0, turns: 0, at: 0 };
    dragRect(
      e,
      e.currentTarget,
      rect,
      (dx, dy) => {
        if (Math.abs(dx - shake.x) > 14) {
          const direction = Math.sign(dx - shake.x);
          const now = performance.now();
          if (direction !== shake.direction) {
            shake.turns = now - shake.at < 320 ? shake.turns + 1 : 1;
            shake.direction = direction;
            shake.at = now;
            if (shake.turns === 5) dispatch({ type: "minimizeOthers", id });
          }
          shake.x = dx;
        }
        return clampPos({ ...rect, x: rect.x + dx, y: rect.y + dy });
      },
      (r) => dispatch({ type: "move", id, x: r.x, y: r.y }),
    );
  };

  const startResize = (dir: ResizeDir) => (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (!active) dispatch({ type: "focus", id });
    if (!frameRef.current) return;
    dragRect(
      e,
      frameRef.current,
      rect,
      (dx, dy) => resizeRect(rect, dir, dx, dy, app.minSize, screen),
      (r) => dispatch({ type: "resize", id, ...r }),
      RESIZE_CURSOR[dir],
    );
  };

  // Opening, restoring or switching to a window moves the keyboard into it, unless it is there already
  // (a click on a field inside puts it there first). Closing hands focus back: see Desktop.tsx.
  const shown = active && !st.minimized;
  useEffect(() => {
    const frame = frameRef.current;
    if (!shown || !frame || frame.contains(document.activeElement)) return;
    (frame.querySelector<HTMLElement>("[data-autofocus]") ?? frame).focus({ preventScroll: true });
  }, [shown]);

  // The keyboard's way to drag: with the frame itself focused, arrows move it and Shift+arrows resize it.
  // Keys pressed inside the app never get here, so apps keep their own arrow keys.
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const arrow = ARROWS[e.key];
    if (!arrow || e.target !== e.currentTarget || isMobile || st.maximized || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const dx = arrow[0] * KEY_STEP;
    const dy = arrow[1] * KEY_STEP;
    if (!e.shiftKey) {
      const moved = clampPos({ ...rect, x: rect.x + dx, y: rect.y + dy });
      dispatch({ type: "move", id, x: moved.x, y: moved.y });
    } else if (canResize) {
      dispatch({ type: "resize", id, ...resizeRect(rect, dx ? "e" : "s", dx, dy, app.minSize, screen) });
    }
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (isMobile || app.resizable === false) return;
    if (target.closest("[data-drag-region]") && !target.closest(INTERACTIVE)) {
      dispatch({ type: "toggleMax", id });
    }
  };

  let style: React.CSSProperties;
  if (isMobile) {
    style = { left: 0, right: 0, top: "var(--phone-status-height)", bottom: "var(--phone-bottom-height)" };
  } else if (st.maximized) {
    style = { left: 0, top: MENU_BAR_H, width: "100%", height: `calc(100% - ${MENU_BAR_H + DOCK_SPACE}px)` };
  } else {
    style = { left: rect.x, top: rect.y, width: rect.w, height: rect.h };
  }

  const hiddenOnPhone = isMobile && (!active || st.minimized);
  // Minimizing squeezes the desktop window into its dock icon, and restoring grows it back out.
  let minimizedStyle: React.CSSProperties = {};
  if (st.minimized && !isMobile) {
    const shown = st.maximized ? { x: 0, y: MENU_BAR_H, w: vw, h: vh - MENU_BAR_H - DOCK_SPACE } : rect;
    const to = restingPlace(id, vw, vh);
    const dx = to.x + to.w / 2 - (shown.x + shown.w / 2);
    const dy = to.y + to.h / 2 - (shown.y + shown.h / 2);
    minimizedStyle = {
      transform: `translate(${dx}px, ${dy}px) scale(${to.w / shown.w}, ${to.h / shown.h})`,
      opacity: 0,
      pointerEvents: "none",
    };
  }

  // The window is named by its visible title where it shows one, so what is read out matches what is seen.
  const titleId = useId();
  const titled = framed || (!win98 && (isMobile || app.chrome === "title"));

  const Component = (win98 && app.Win) || app.Component;
  const surface = app.dark ? "bg-[#1e1e1e] text-white" : "bg-white text-[#1d1d1f]";

  return (
    <div
      ref={frameRef}
      data-window={id}
      data-dark={app.dark || undefined}
      role="dialog"
      tabIndex={-1}
      aria-labelledby={titled ? titleId : undefined}
      aria-label={titled ? undefined : windowName(id, win98)}
      aria-describedby={isMobile ? undefined : "window-keys"}
      aria-hidden={st.minimized || hiddenOnPhone || undefined}
      inert={st.minimized || hiddenOnPhone}
      onFocusCapture={() => {
        if (!active && !st.minimized) dispatch({ type: "focus", id });
      }}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      style={{
        ...style,
        ...minimizedStyle,
        zIndex: st.z,
        transition: [
          // On the way down the window stays visible until it is nearly in the dock. On the way back it shows at once.
          ...(st.minimized
            ? ["transform 420ms cubic-bezier(.5,0,.2,1)", "opacity 160ms ease 260ms"]
            : ["transform 340ms cubic-bezier(.2,.8,.2,1)", "opacity 120ms ease"]),
          ...(zooming ? ["left", "top", "width", "height"].map((prop) => `${prop} ${ZOOM_MS}ms cubic-bezier(.3,.7,.2,1)`) : []),
        ].join(", "),
      }}
      className={cx(
        "absolute flex flex-col overflow-hidden",
        framed ? "w98 window" : cx(
          isMobile ? cx("phone-window", hiddenOnPhone && "invisible") : "rounded-[13px] animate-window-in",
          !win98 && surface,
          !isMobile && (active
            ? "ring-1 ring-white/35 shadow-[0_20px_56px_rgba(5,13,25,0.43),0_2px_8px_rgba(5,13,25,0.2)]"
            : "ring-1 ring-white/20 shadow-[0_10px_30px_rgba(5,13,25,0.27)]"),
        ),
      )}
    >
      {framed ? (
        <div data-drag-region className={cx("title-bar shrink-0", !active && "inactive")}>
          <div className="title-bar-text flex min-w-0 items-center gap-1">
            <span className="size-4 shrink-0"><app.Icon /></span>
            <span id={titleId} className="truncate">{liveTitle ?? WIN98_NAMES[id] ?? (app.title || app.name)}</span>
          </div>
          <div className="title-bar-controls" data-no-drag>
            {app.resizable !== false && (
              <>
                <button type="button" aria-label="Minimize" title="Minimize" onClick={() => dispatch({ type: "minimize", id })} />
                <button type="button" aria-label={st.maximized ? "Restore" : "Maximize"} title={st.maximized ? "Restore" : "Maximize"} onClick={() => dispatch({ type: "toggleMax", id })} />
              </>
            )}
            <button type="button" aria-label="Close" title="Close" onClick={() => closeApp(id)} />
          </div>
        </div>
      ) : win98 ? null : isMobile ? (
        <div className="phone-app-heading">
          <button type="button" onClick={() => dispatch({ type: "showDesktop" })}><ChevronLeft className="size-4" />Home</button>
          <span id={titleId} title={app.title}>{app.id === "finder" ? "Files" : app.title}</span>
        </div>
      ) : <TrafficLights
        active={active}
        onClose={() => closeApp(id)}
        onMinimize={app.resizable === false ? undefined : () => dispatch({ type: "minimize", id })}
        onZoom={app.resizable === false || isMobile ? undefined : () => dispatch({ type: "toggleMax", id })}
        className={cx("absolute z-20 left-4", app.chrome === "title" ? "top-2" : "top-5")}
      />}

      {!win98 && !isMobile && app.chrome === "title" && (
        <div
          data-drag-region
          className={cx(
            "flex h-7 shrink-0 items-center justify-center px-20 text-[13px] font-semibold",
            app.dark
              ? "border-b border-black/60 bg-[#2c2c2e] text-white/80"
              : "text-black/80",
            !active && "opacity-70",
          )}
        >
          <span id={titleId} className="truncate">{app.title}</span>
        </div>
      )}

      <div className={cx("relative min-h-0 flex-1", win98 && cx("w98-stop w98-app", app.dark && "w98-dark", surface), !active && "[&_[data-drag-region]]:opacity-90")}>
        <AppBody key={st.payloadVersion} id={id} name={app.title || app.name} View={Component} payload={st.payload} />
      </div>

      {canResize && RESIZE_HANDLES.map(({ dir, className }) => (
        <div key={dir} onPointerDown={startResize(dir)} className={cx("absolute z-30 touch-none", className)} />
      ))}
    </div>
  );
});
