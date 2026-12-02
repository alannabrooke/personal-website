"use client";

import type { ReactNode } from "react";

/**
 * Publishes the mouse position inside the element as --px (pixels from its left edge),
 * so CSS can make something follow the pointer. Touch and pen are ignored.
 */
export function PointerField({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={className}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const { left } = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty("--px", `${Math.round(event.clientX - left)}px`);
      }}
    >
      {children}
    </div>
  );
}
