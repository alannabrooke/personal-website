"use client";

import { useMemo, useSyncExternalStore } from "react";

const subscribe = (tick: () => void) => {
  const timer = setInterval(tick, 10_000);
  return () => clearInterval(timer);
};

/** The time right now in a time zone, to the minute. The server renders a placeholder: the clock starts in the browser. */
export function LocalTime({ timeZone }: { timeZone: string }) {
  const format = useMemo(() => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone }), [timeZone]);
  const time = useSyncExternalStore(subscribe, () => format.format(new Date()), () => null);
  return <span className="clock">{time ?? "--:--"}</span>;
}
