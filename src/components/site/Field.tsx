"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";

// The live field is WebGL, so its code is fetched only when a field is about to be seen.
const BarField = dynamic(() => import("@/components/effects/BarField").then((module) => module.BarField), { ssr: false });

/**
 * The bar field as a background. The element itself is the still version, drawn in CSS (.field in site.css).
 * With "live" the canvas takes over once the element comes near the screen.
 */
export function Field({ className, live = false }: { className?: string; live?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!live || !element) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        watch.disconnect();
      },
      { rootMargin: "600px" },
    );
    watch.observe(element);
    return () => watch.disconnect();
  }, [live]);

  return (
    <div ref={ref} className={cx("field", className)} aria-hidden="true">
      {near && <BarField base={[0.031, 0.035, 0.11]} />}
    </div>
  );
}
