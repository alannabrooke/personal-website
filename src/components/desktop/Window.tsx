"use client";

import { ChevronLeft } from "lucide-react";
import { Suspense, useEffect, useState, type PointerEvent as ReactPointerEvent } from "react";
import { cx } from "@/lib/cx";
import { APPS, type AppDef } from "./apps";
import { AppBoundary, AppLoading } from "./Boundary";
import { useDesktop } from "./DesktopContext";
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

/** How long a window takes to grow or shrink when it is zoomed. */
const ZOOM_MS = 260;

export function Window({ id }: { id: AppId }) {
  const { state, dispatch, isMobile } = useDesktop();
  const { w: vw, h: vh } = useViewport();
  const app = APPS[id];
  const st = state.wins[id];
  const active = state.focused === id;
  const [live, setLive] = useState<Rect | null>(null);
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
  const rect = live ?? clampPos(resolveRect(app, st, vw, vh, inset));
  const canResize = app.resizable !== false && !isMobile && !st.maximized;

  const track = (onMove: (dx: number, dy: number) => Rect, commit: (r: Rect) => void) => {
    return (e: ReactPointerEvent) => {
      const sx = e.clientX;
      const sy = e.clientY;
      let current = rect;
      const move = (ev: PointerEvent) => {
        current = onMove(ev.clientX - sx, ev.clientY - sy);
        setLive(current);
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        document.body.style.cursor = "";
        commit(current);
        setLive(null);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    };
  };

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
    const start = rect;
    track(
      (dx, dy) => clampPos({ ...start, x: start.x + dx, y: start.y + dy }),
      (r) => dispatch({ type: "move", id, x: r.x, y: r.y }),
    )(e);
  };

  const startResize = (dir: ResizeDir) => (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (!active) dispatch({ type: "focus", id });
    document.body.style.cursor = RESIZE_CURSOR[dir];
    const start = rect;
    track(
      (dx, dy) => resizeRect(start, dir, dx, dy, app.minSize, screen),
      (r) => dispatch({ type: "resize", id, ...r }),
    )(e);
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
  // Minimizing shrinks the desktop window down towards the dock.
  const cx0 = rect.x + rect.w / 2;
  const cy0 = rect.y + rect.h / 2;
  const minimizedStyle: React.CSSProperties = st.minimized && !isMobile
    ? {
        transform: `translate(${vw / 2 - cx0}px, ${vh - cy0}px) scale(0.06)`,
        opacity: 0,
        pointerEvents: "none",
      }
    : {};

  const Component = (win98 && app.Win) || app.Component;
  const surface = app.dark ? "bg-[#1e1e1e] text-white" : "bg-white text-[#1d1d1f]";

  return (
    <div
      role="dialog"
      aria-label={app.title || app.name}
      aria-hidden={st.minimized || hiddenOnPhone || undefined}
      inert={st.minimized || hiddenOnPhone}
      onFocusCapture={() => {
        if (!active && !st.minimized) dispatch({ type: "focus", id });
      }}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      style={{
        ...style,
        ...minimizedStyle,
        zIndex: st.z,
        transition: live
          ? "none"
          : [
              "transform 380ms cubic-bezier(.4,0,.2,1)",
              "opacity 320ms ease",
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
            <span className="truncate">{liveTitle ?? WIN98_NAMES[id] ?? (app.title || app.name)}</span>
          </div>
          <div className="title-bar-controls" data-no-drag>
            {app.resizable !== false && (
              <>
                <button type="button" aria-label="Minimize" onClick={() => dispatch({ type: "minimize", id })} />
                <button type="button" aria-label={st.maximized ? "Restore" : "Maximize"} onClick={() => dispatch({ type: "toggleMax", id })} />
              </>
            )}
            <button type="button" aria-label="Close" onClick={() => dispatch({ type: "close", id })} />
          </div>
        </div>
      ) : win98 ? null : isMobile ? (
        <div className="phone-app-heading">
          <button type="button" onClick={() => dispatch({ type: "showDesktop" })}><ChevronLeft className="size-4" />Home</button>
          <span title={app.title}>{app.id === "finder" ? "Files" : app.title}</span>
        </div>
      ) : <TrafficLights
        active={active}
        onClose={() => dispatch({ type: "close", id })}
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
              ? "border-b border-black/60 bg-[#2c2c2e] text-white/70"
              : "text-black/70",
            !active && "opacity-60",
          )}
        >
          <span className="truncate">{app.title}</span>
        </div>
      )}

      <div className={cx("relative min-h-0 flex-1", win98 && cx("w98-stop w98-app", app.dark && "w98-dark", surface), !active && "[&_[data-drag-region]]:opacity-90")}>
        <AppBoundary name={app.title || app.name} onRetry={Component.preload} onClose={() => dispatch({ type: "close", id })}>
          <Suspense fallback={<AppLoading name={app.title || app.name} />}>
            <Component key={st.payloadVersion} payload={st.payload} />
          </Suspense>
        </AppBoundary>
      </div>

      {canResize && RESIZE_HANDLES.map(({ dir, className }) => (
        <div key={dir} onPointerDown={startResize(dir)} className={cx("absolute z-30", className)} />
      ))}
    </div>
  );
}
