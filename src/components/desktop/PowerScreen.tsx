"use client";

import { Power } from "lucide-react";
import { useEffect } from "react";
import { BrandMark } from "./BrandMark";
import { useDesktop } from "./DesktopContext";

/** Shown after "Shut Down…": a black screen, then a short boot animation. */
export function PowerScreen() {
  const { state, dispatch } = useDesktop();

  useEffect(() => {
    if (state.power !== "booting") return;
    const t = setTimeout(() => dispatch({ type: "power", power: "on" }), 2200);
    return () => clearTimeout(t);
  }, [state.power, dispatch]);

  if (state.power === "on") return null;

  return (
    <div role="dialog" aria-modal="true" aria-label={state.power === "off" ? "Powered off" : "Starting up"} className="fixed inset-0 z-[20000] flex flex-col items-center justify-center bg-black text-white">
      {state.power === "off" ? (
        <button
          type="button"
          // The menu item that shut the desktop down is gone, so focus starts on the only control left.
          autoFocus
          onClick={() => dispatch({ type: "power", power: "booting" })}
          className="flex flex-col items-center gap-3 rounded-2xl p-3 text-white/60 transition hover:text-white focus-visible:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <span className="flex size-14 items-center justify-center rounded-full border border-current">
            <Power className="size-6" />
          </span>
          <span className="text-sm">Turn on</span>
        </button>
      ) : (
        <div className="flex flex-col items-center gap-14">
          <BrandMark className="size-20" />
          <div role="progressbar" aria-label="Starting up" className="h-[5px] w-52 overflow-hidden rounded-full bg-white/25">
            <div className="h-full animate-boot-progress rounded-full bg-white" />
          </div>
        </div>
      )}
    </div>
  );
}
