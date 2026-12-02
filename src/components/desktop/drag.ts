import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { Rect } from "./resize";

/**
 * Follows the pointer for a window move or resize without React in the loop.
 * Each frame the new position and size are written straight to `el`, and `commit`
 * runs once when the pointer lets go, so the app inside never re-renders mid-drag.
 * `onMove` turns the distance travelled into the frame the window should have.
 * Returns a function that abandons the drag without committing: call it if `el` goes away.
 */
export function dragRect(
  e: ReactPointerEvent,
  el: HTMLElement,
  start: Rect,
  onMove: (dx: number, dy: number) => Rect,
  commit: (rect: Rect) => void,
  cursor = "",
) {
  const { clientX: startX, clientY: startY, pointerId } = e;
  const root = document.documentElement;
  let current = start;
  let moved = false;
  let frame = 0;

  const paint = () => {
    frame = 0;
    el.style.left = `${current.x}px`;
    el.style.top = `${current.y}px`;
    el.style.width = `${current.w}px`;
    el.style.height = `${current.h}px`;
  };
  const move = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    if (!moved) {
      moved = true;
      // Captured only once the pointer really moves, so a plain click or double click on the
      // title bar still reaches what was clicked. Capture keeps the drag alive over iframes.
      try {
        el.setPointerCapture(pointerId);
      } catch {
        // The pointer is already gone. The window listeners below still end the drag.
      }
      // See globals.css: frames ignore the pointer and windows do not ease while this is set.
      root.dataset.dragging = "";
    }
    current = onMove(event.clientX - startX, event.clientY - startY);
    frame ||= requestAnimationFrame(paint);
  };
  let over = false;
  /** Lets go of everything. Safe to call twice. */
  const stop = () => {
    if (over) return false;
    over = true;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    el.removeEventListener("lostpointercapture", end);
    document.body.style.cursor = "";
    delete root.dataset.dragging;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    try {
      if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
    } catch {
      // The element or the pointer is already gone.
    }
    return true;
  };
  function end(event: PointerEvent) {
    if (event.pointerId !== pointerId || !stop() || !moved) return;
    // Leave the element exactly where the commit will put it, so nothing jumps in between.
    paint();
    commit(current);
  }

  document.body.style.cursor = cursor;
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
  el.addEventListener("lostpointercapture", end);
  return () => void stop();
}

/**
 * `dragRect` for a component: a drag still under way is abandoned when the component unmounts
 * (a window closed with the keyboard mid-drag), so nothing is left listening or holding the
 * page in its dragging state.
 */
export function useDragRect() {
  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => () => cancel.current?.(), []);
  return useCallback((...args: Parameters<typeof dragRect>) => {
    cancel.current?.();
    cancel.current = dragRect(...args);
  }, []);
}
