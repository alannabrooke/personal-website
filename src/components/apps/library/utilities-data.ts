"use client";

/**
 * Shared logic for the utility apps (Clock, Calculator, Settings, Activity Monitor,
 * Disk Utility, Font Book). The Mac and Windows versions both import from here,
 * so they keep the same behaviour and the same saved data.
 */

import { useEffect, useEffectEvent, useMemo, useState, useSyncExternalStore } from "react";
import type { AppId, DesktopState } from "@/components/desktop/types";
import { useLibraryStorage } from "./storage";

const pad = (value: number) => String(value).padStart(2, "0");

/* --- Calculator ------------------------------------------------------------ */

export type CalcOp = "+" | "−" | "×" | "÷" | "^";
export type Calc = {
  value: string;
  left: number | null;
  op: CalcOp | null;
  /** The next digit starts a new number. */
  fresh: boolean;
  /** A right-hand number has been entered since the operator was chosen. */
  entered: boolean;
  memory: number;
  last: { op: CalcOp; right: number } | null;
  /** A finished line for the history tape, set by the key that produced it. */
  done: string | null;
};

export const calcStart: Calc = { value: "0", left: null, op: null, fresh: true, entered: false, memory: 0, last: null, done: null };
const calcOps: CalcOp[] = ["+", "−", "×", "÷", "^"];

/** Trims floating point noise and turns anything not finite into "Error". */
export function calcText(number: number) {
  if (!Number.isFinite(number)) return "Error";
  const rounded = Number(number.toPrecision(12));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

function factorial(n: number) {
  if (n < 0 || n > 170 || !Number.isInteger(n)) return NaN;
  let total = 1;
  for (let i = 2; i <= n; i += 1) total *= i;
  return total;
}

/** Rounds away the tiny errors of sin(180°) and friends. */
const tidy = (n: number) => Math.round(n * 1e12) / 1e12;

const unary: Record<string, { run: (x: number, radians: boolean) => number; show: (x: string) => string }> = {
  "√": { run: Math.sqrt, show: (x) => `√(${x})` },
  "x²": { run: (x) => x * x, show: (x) => `sqr(${x})` },
  "1/x": { run: (x) => 1 / x, show: (x) => `1/(${x})` },
  "n!": { run: factorial, show: (x) => `fact(${x})` },
  sin: { run: (x, radians) => tidy(Math.sin(radians ? x : (x * Math.PI) / 180)), show: (x) => `sin(${x})` },
  cos: { run: (x, radians) => tidy(Math.cos(radians ? x : (x * Math.PI) / 180)), show: (x) => `cos(${x})` },
  tan: { run: (x, radians) => tidy(Math.tan(radians ? x : (x * Math.PI) / 180)), show: (x) => `tan(${x})` },
  log: { run: Math.log10, show: (x) => `log(${x})` },
  ln: { run: Math.log, show: (x) => `ln(${x})` },
};

const constants: Record<string, () => number> = { π: () => Math.PI, e: () => Math.E, Rand: () => Math.random() };

function combine(left: number, right: number, op: CalcOp) {
  const number = op === "+" ? left + right : op === "−" ? left - right : op === "×" ? left * right : op === "÷" ? left / right : left ** right;
  return calcText(number);
}

/** Every calculator key goes through here. Keys are the labels on the Mac keypad. */
export function calculate(state: Calc, key: string, radians = false): Calc {
  const calc = { ...state, done: null };
  const { value, left, op, fresh, entered } = calc;
  const number = Number(value);

  if (key === "AC") return { ...calcStart, memory: calc.memory };
  if (key === "CE") return { ...calc, value: "0", fresh: true };
  if (key === "MC") return { ...calc, memory: 0 };
  if (key === "MR") return { ...calc, value: calcText(calc.memory), fresh: true, entered: true };
  if (/^\d$/.test(key) || key === ".") {
    if (fresh || value === "Error") return { ...calc, value: key === "." ? "0." : key, fresh: false, entered: true };
    if ((key === "." && value.includes(".")) || value.replace(/\D/g, "").length >= 16) return calc;
    return { ...calc, value: key !== "." && value === "0" ? key : value + key };
  }
  if (value === "Error") return calc;

  if (key === "MS") return { ...calc, memory: number, fresh: true };
  if (key === "M+" || key === "M-") return { ...calc, memory: calc.memory + (key === "M+" ? number : -number), fresh: true };
  if (key === "Backspace") return fresh ? calc : { ...calc, value: value.slice(0, -1).replace(/^-?$/, "0") };
  if (key === "±") return { ...calc, value: value.startsWith("-") ? value.slice(1) : value === "0" ? value : `-${value}`, entered: true };
  if (key === "%") {
    const next = op && left !== null ? (left * number) / 100 : number / 100;
    return { ...calc, value: calcText(next), fresh: true, entered: true };
  }
  if (key in constants) return { ...calc, value: calcText(constants[key]()), fresh: true, entered: true };
  if (key in unary) {
    const next = calcText(unary[key].run(number, radians));
    return { ...calc, value: next, fresh: true, entered: true, done: `${unary[key].show(calcText(number))} = ${next}` };
  }
  if (calcOps.includes(key as CalcOp)) {
    const next = op && left !== null && entered ? combine(left, number, op) : calcText(number);
    if (next === "Error") return { ...calcStart, memory: calc.memory, value: next };
    return { ...calc, value: next, left: Number(next), op: key as CalcOp, fresh: true, entered: false };
  }
  if (key === "=") {
    const step = op && left !== null ? { left, op, right: number } : calc.last ? { left: number, ...calc.last } : null;
    if (!step) return calc;
    const next = combine(step.left, step.right, step.op);
    return {
      ...calc, value: next, left: null, op: null, fresh: true, entered: true,
      last: { op: step.op, right: step.right },
      done: `${calcText(step.left)} ${step.op} ${calcText(step.right)} = ${next}`,
    };
  }
  return calc;
}

const keyNames: Record<string, string> = {
  Enter: "=", "=": "=", Escape: "AC", Delete: "CE", Backspace: "Backspace",
  "/": "÷", "*": "×", "-": "−", "+": "+", "^": "^", "%": "%", ",": ".", ".": ".",
  "!": "n!", "@": "√", r: "1/x", s: "sin", o: "cos", t: "tan", l: "log", n: "ln", p: "π", q: "x²", F9: "±",
};

/** The calculator key a keyboard key stands for, or null. Follows the Windows Calculator shortcuts. */
export function calcKeyFor(event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }) {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (/^\d$/.test(event.key)) return event.key;
  return keyNames[event.key] ?? null;
}

/**
 * Lets the keyboard work the calculator while its window is the active one,
 * wherever the pointer last clicked. Ctrl or Cmd with C and V copy and paste.
 */
export function useCalcKeyboard(active: boolean, press: (key: string) => void, copy: () => void, paste: () => void) {
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('input, textarea, select, [contenteditable], [role="menu"], [role="menubar"], [role="dialog"] [role="dialog"]')) return;
    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      const letter = event.key.toLowerCase();
      if (letter !== "c" && letter !== "v") return;
      event.preventDefault();
      if (letter === "c") copy();
      else paste();
      return;
    }
    const key = calcKeyFor(event);
    if (!key) return;
    // Stops Enter from also pressing whichever key was clicked last.
    event.preventDefault();
    press(key);
  });
  useEffect(() => {
    if (!active) return;
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [active]);
}

/** 1234567.5 becomes 1,234,567.5 (only for plain numbers). */
export function groupDigits(value: string) {
  const match = /^(-?)(\d+)(\.\d*)?$/.exec(value);
  return match ? `${match[1]}${match[2].replace(/\B(?=(\d{3})+$)/g, ",")}${match[3] ?? ""}` : value;
}

const calcPrefs = { scientific: false, radians: false, grouping: false, history: true, tape: [] as string[] };

/** The calculator's state, its saved settings and tape, and ready-made actions. */
export function useCalculator() {
  const [stored, setPrefs] = useLibraryStorage("calculator", calcPrefs);
  const prefs = useMemo(() => ({ ...calcPrefs, ...stored }), [stored]);
  const [calc, setCalc] = useState(calcStart);

  const apply = (next: Calc) => {
    setCalc(next);
    const line = next.done;
    if (line) setPrefs((current) => ({ ...calcPrefs, ...current, tape: [line, ...(current.tape ?? [])].slice(0, 40) }));
  };
  const press = (key: string) => apply(calculate(calc, key, prefs.radians));
  const enter = (number: number) => {
    if (Number.isFinite(number)) setCalc({ ...calc, value: calcText(number), fresh: true, entered: true, done: null });
  };
  const copy = () => void navigator.clipboard?.writeText(calc.value).catch(() => {});
  const paste = async () => {
    try {
      const text = (await navigator.clipboard.readText()).replace(/[,\s]/g, "");
      if (text && !Number.isNaN(Number(text))) enter(Number(text));
    } catch {
      // The browser refused clipboard access. Nothing to paste.
    }
  };
  const set = (patch: Partial<typeof calcPrefs>) => setPrefs((current) => ({ ...calcPrefs, ...current, ...patch }));

  return { calc, prefs, press, enter, copy, paste, set };
}

/* --- Clock ----------------------------------------------------------------- */

export type City = { id: string; name: string; zone: string; lon: number; lat: number };

export const CITIES: City[] = [
  { id: "sao-paulo", name: "São Paulo", zone: "America/Sao_Paulo", lon: -46.6, lat: -23.5 },
  { id: "ottawa", name: "Ottawa", zone: "America/Toronto", lon: -75.7, lat: 45.4 },
  { id: "london", name: "London", zone: "Europe/London", lon: -0.1, lat: 51.5 },
  { id: "tokyo", name: "Tokyo", zone: "Asia/Tokyo", lon: 139.7, lat: 35.7 },
  { id: "honolulu", name: "Honolulu", zone: "Pacific/Honolulu", lon: -157.9, lat: 21.3 },
  { id: "los-angeles", name: "Los Angeles", zone: "America/Los_Angeles", lon: -118.2, lat: 34.1 },
  { id: "mexico-city", name: "Mexico City", zone: "America/Mexico_City", lon: -99.1, lat: 19.4 },
  { id: "new-york", name: "New York", zone: "America/New_York", lon: -74, lat: 40.7 },
  { id: "buenos-aires", name: "Buenos Aires", zone: "America/Argentina/Buenos_Aires", lon: -58.4, lat: -34.6 },
  { id: "reykjavik", name: "Reykjavík", zone: "Atlantic/Reykjavik", lon: -21.9, lat: 64.1 },
  { id: "lisbon", name: "Lisbon", zone: "Europe/Lisbon", lon: -9.1, lat: 38.7 },
  { id: "paris", name: "Paris", zone: "Europe/Paris", lon: 2.4, lat: 48.9 },
  { id: "berlin", name: "Berlin", zone: "Europe/Berlin", lon: 13.4, lat: 52.5 },
  { id: "cairo", name: "Cairo", zone: "Africa/Cairo", lon: 31.2, lat: 30 },
  { id: "nairobi", name: "Nairobi", zone: "Africa/Nairobi", lon: 36.8, lat: -1.3 },
  { id: "johannesburg", name: "Johannesburg", zone: "Africa/Johannesburg", lon: 28, lat: -26.2 },
  { id: "dubai", name: "Dubai", zone: "Asia/Dubai", lon: 55.3, lat: 25.2 },
  { id: "mumbai", name: "Mumbai", zone: "Asia/Kolkata", lon: 72.9, lat: 19.1 },
  { id: "singapore", name: "Singapore", zone: "Asia/Singapore", lon: 103.8, lat: 1.4 },
  { id: "hong-kong", name: "Hong Kong", zone: "Asia/Hong_Kong", lon: 114.2, lat: 22.3 },
  { id: "seoul", name: "Seoul", zone: "Asia/Seoul", lon: 127, lat: 37.6 },
  { id: "sydney", name: "Sydney", zone: "Australia/Sydney", lon: 151.2, lat: -33.9 },
  { id: "auckland", name: "Auckland", zone: "Pacific/Auckland", lon: 174.8, lat: -36.8 },
];

export type Alarm = { id: string; time: string; label: string; on: boolean };
type ClockData = {
  cities: string[];
  alarms: Alarm[];
  /** `started` is a clock time, so a running stopwatch survives a reload or a desktop switch. */
  stopwatch: { started: number | null; elapsed: number; laps: number[] };
  /** `deadline` while running, `left` (ms) while paused, both null when idle. */
  timer: { seconds: number; deadline: number | null; left: number | null };
};

const clockDefaults: ClockData = {
  cities: ["sao-paulo", "ottawa", "london", "tokyo"],
  alarms: [{ id: "wake", time: "07:30", label: "Wake up", on: false }],
  stopwatch: { started: null, elapsed: 0, laps: [] },
  timer: { seconds: 300, deadline: null, left: null },
};

/** The current time in ms, refreshed every `interval` ms. */
export function useNowMs(interval: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), interval);
    return () => window.clearInterval(id);
  }, [interval]);
  return now;
}

const zoneFormats = new Map<string, Intl.DateTimeFormat>();
function zoneFormat(zone = "") {
  let format = zoneFormats.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone: zone || undefined, hourCycle: "h23", numberingSystem: "latn",
      year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
    });
    zoneFormats.set(zone, format);
  }
  return format;
}

/** The wall-clock time in a time zone (the visitor's own when `zone` is left out). */
export function zoneTime(ms: number, zone?: string) {
  const parts = zoneFormat(zone).formatToParts(ms);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const [hour, minute, second] = [get("hour"), get("minute"), get("second")];
  const here = new Date(ms);
  const day = Date.UTC(get("year"), get("month") - 1, get("day"));
  const hereDay = Date.UTC(here.getFullYear(), here.getMonth(), here.getDate());
  const hereSeconds = here.getHours() * 3600 + here.getMinutes() * 60 + here.getSeconds();
  /** Minutes ahead of (or behind) the visitor's own clock. */
  const ahead = Math.round((day - hereDay) / 60000 + (hour * 3600 + minute * 60 + second - hereSeconds) / 60);
  const days = Math.round((day - hereDay) / 86400000);
  return {
    hour, minute, second, ahead,
    night: hour < 6 || hour >= 19,
    day: days === 0 ? "Today" : days > 0 ? "Tomorrow" : "Yesterday",
    /** Minutes east of UTC. */
    utc: ahead - here.getTimezoneOffset(),
  };
}

export const timeText = (hour: number, minute: number, second?: number) =>
  `${hour % 12 || 12}:${pad(minute)}${second === undefined ? "" : `:${pad(second)}`} ${hour < 12 ? "AM" : "PM"}`;

/** "+3 hrs", "-30 min" or "Same time", compared with the visitor's clock. */
export function aheadText(minutes: number) {
  if (minutes === 0) return "Same time";
  const size = Math.abs(minutes);
  const amount = size % 60 === 0 ? `${size / 60} ${size === 60 ? "hr" : "hrs"}` : `${Math.floor(size / 60)}:${pad(size % 60)} hrs`;
  return `${minutes > 0 ? "+" : "-"}${amount}`;
}

export function utcText(minutes: number) {
  const size = Math.abs(minutes);
  return `GMT${minutes < 0 ? "-" : "+"}${pad(Math.floor(size / 60))}:${pad(size % 60)}`;
}

/** 83.4s as "01:23.40"; hours appear once needed. */
export function stopwatchText(ms: number) {
  const total = Math.max(0, Math.floor(ms / 10));
  const minutes = Math.floor(total / 6000);
  const text = `${pad(minutes % 60)}:${pad(Math.floor(total / 100) % 60)}.${pad(total % 100)}`;
  return minutes >= 60 ? `${Math.floor(minutes / 60)}:${text}` : text;
}

/** 3725s as "1:02:05", 65s as "01:05". */
export function timerText(seconds: number) {
  const text = `${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
  return seconds >= 3600 ? `${Math.floor(seconds / 3600)}:${text}` : text;
}

/** Plays a short run of beeps. Returns a function that stops it. */
function chime(repeat: boolean) {
  let context: AudioContext | null = null;
  const beep = () => {
    try {
      context ??= new AudioContext();
      const now = context.currentTime;
      [0, 0.22, 0.44].forEach((at) => {
        if (!context) return;
        const tone = context.createOscillator();
        const gain = context.createGain();
        tone.frequency.value = 880;
        gain.gain.setValueAtTime(0.0001, now + at);
        gain.gain.exponentialRampToValueAtTime(0.18, now + at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.16);
        tone.connect(gain).connect(context.destination);
        tone.start(now + at);
        tone.stop(now + at + 0.18);
      });
    } catch {
      // No sound available. The on-screen notice still shows.
    }
  };
  beep();
  const id = repeat ? window.setInterval(beep, 1600) : 0;
  const end = window.setTimeout(() => void context?.close().catch(() => {}), repeat ? 60000 : 1500);
  return () => {
    window.clearInterval(id);
    window.clearTimeout(end);
    void context?.close().catch(() => {});
  };
}

export const TIMER_PRESETS = [60, 180, 300, 600, 900, 1800, 3600];

/** Everything the Clock app does, shared by both desktops. `fast` asks for smooth stopwatch digits. */
export function useClock(fast: boolean) {
  const [stored, setStored] = useLibraryStorage("clock", clockDefaults);
  const data = useMemo(() => ({ ...clockDefaults, ...stored }), [stored]);
  const update = (patch: Partial<ClockData>) => setStored((current) => ({ ...clockDefaults, ...current, ...patch }));
  const { stopwatch } = data;
  // Tick faster only while something on screen is counting.
  const now = useNowMs(fast && stopwatch.started !== null ? 40 : data.timer.deadline !== null ? 200 : 1000);
  const [dismissed, setDismissed] = useState("");

  const elapsed = stopwatch.elapsed + (stopwatch.started === null ? 0 : Math.max(0, now - stopwatch.started));
  // A timer that ran out a while ago (say, before the page was reopened) is simply over.
  const timer = data.timer.deadline !== null && now - data.timer.deadline > 60000 ? { ...data.timer, deadline: null } : data.timer;
  // `now` can be a tick old, so the time left is capped at the full count.
  const timerLeft = timer.deadline !== null ? Math.min(timer.seconds * 1000, Math.max(0, timer.deadline - now)) : timer.left ?? timer.seconds * 1000;
  const timerDone = timer.deadline !== null && now >= timer.deadline;

  const here = zoneTime(now);
  const minuteKey = `${pad(here.hour)}:${pad(here.minute)}`;
  const ringing = data.alarms.filter((alarm) => alarm.on && alarm.time === minuteKey && dismissed !== `${alarm.id}@${minuteKey}`);
  const ringingId = ringing[0]?.id;

  // Sound the alarm for as long as it rings, and beep once when the timer runs out.
  useEffect(() => (ringingId ? chime(true) : undefined), [ringingId]);
  const justDone = timerDone && timer.deadline !== null && now - timer.deadline < 3000;
  useEffect(() => (justDone ? chime(false) : undefined), [justDone]);

  return {
    now,
    cities: data.cities.flatMap((id) => CITIES.find((city) => city.id === id) ?? []),
    addCity: (id: string) => update({ cities: [...data.cities.filter((item) => item !== id), id] }),
    removeCity: (id: string) => update({ cities: data.cities.filter((item) => item !== id) }),

    alarms: data.alarms,
    ringing,
    addAlarm: (time: string, label: string) => update({ alarms: [...data.alarms, { id: `alarm-${Date.now()}`, time, label, on: true }].sort((a, b) => a.time.localeCompare(b.time)) }),
    toggleAlarm: (id: string) => update({ alarms: data.alarms.map((alarm) => (alarm.id === id ? { ...alarm, on: !alarm.on } : alarm)) }),
    removeAlarm: (id: string) => update({ alarms: data.alarms.filter((alarm) => alarm.id !== id) }),
    dismissAlarm: (id: string) => setDismissed(`${id}@${minuteKey}`),

    stopwatch: { ...stopwatch, elapsed, running: stopwatch.started !== null },
    toggleStopwatch: () => update({
      stopwatch: stopwatch.started === null
        ? { ...stopwatch, started: Date.now() }
        : { ...stopwatch, started: null, elapsed: stopwatch.elapsed + Date.now() - stopwatch.started },
    }),
    lapStopwatch: () => {
      const total = stopwatch.elapsed + (stopwatch.started === null ? 0 : Date.now() - stopwatch.started);
      update({ stopwatch: { ...stopwatch, laps: [...stopwatch.laps, total] } });
    },
    resetStopwatch: () => update({ stopwatch: clockDefaults.stopwatch }),

    timer: {
      seconds: timer.seconds,
      left: Math.ceil(timerLeft / 1000),
      /** 1 at the start, 0 when time is up. */
      share: timer.seconds ? Math.min(1, timerLeft / (timer.seconds * 1000)) : 0,
      state: timerDone ? "done" as const : timer.deadline !== null ? "running" as const : timer.left !== null ? "paused" as const : "idle" as const,
      ends: timer.deadline,
    },
    setTimer: (seconds: number) => update({ timer: { seconds: Math.max(1, Math.min(86399, Math.round(seconds))), deadline: null, left: null } }),
    startTimer: () => update({ timer: { ...timer, deadline: Date.now() + (timer.left ?? timer.seconds * 1000), left: null } }),
    pauseTimer: () => timer.deadline !== null && update({ timer: { ...timer, deadline: null, left: Math.max(0, timer.deadline - Date.now()) } }),
    cancelTimer: () => update({ timer: { ...timer, deadline: null, left: null } }),
  };
}

/** Lap lengths, newest first, from the running totals saved at each lap. */
export function lapTimes(laps: number[]) {
  const times = laps.map((total, i) => ({ lap: i + 1, time: total - (laps[i - 1] ?? 0), total }));
  const sorted = times.map((lap) => lap.time).sort((a, b) => a - b);
  return times.reverse().map((lap) => ({
    ...lap,
    best: times.length > 1 && lap.time === sorted[0],
    worst: times.length > 1 && lap.time === sorted[sorted.length - 1],
  }));
}

/** Six weeks of day numbers for a month view, with null for the blanks. */
export function monthGrid(year: number, month: number) {
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: 42 }, (_, i) => (i >= first && i < first + days ? i - first + 1 : null));
}

export function dayFacts(date: Date) {
  const start = Date.UTC(date.getFullYear(), 0, 1);
  const day = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86400000) + 1;
  // ISO week: the week with the year's first Thursday is week 1.
  const thursday = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const week = Math.ceil(((thursday.getTime() - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
  return { day, week };
}

/* A rough world map, as longitude and latitude corners. Enough to tell the continents apart. */
const land: [number, number][][] = [
  [[-168, 66], [-156, 71], [-130, 70], [-110, 68], [-95, 70], [-82, 73], [-78, 62], [-65, 60], [-55, 52], [-66, 44], [-76, 35], [-81, 25], [-90, 29], [-97, 26], [-97, 20], [-87, 21], [-83, 10], [-78, 8], [-85, 12], [-95, 16], [-105, 20], [-110, 24], [-117, 32], [-124, 40], [-124, 48], [-135, 58], [-150, 60], [-165, 55], [-160, 60]],
  [[-55, 80], [-22, 80], [-20, 70], [-42, 60], [-52, 66], [-58, 75]],
  [[-78, 8], [-72, 12], [-60, 10], [-50, 0], [-35, -6], [-39, -18], [-48, -26], [-58, -38], [-66, -46], [-68, -54], [-74, -50], [-72, -36], [-70, -18], [-81, -5]],
  [[-9, 37], [-9, 43], [-1, 44], [-4, 48], [3, 51], [8, 54], [8, 57], [5, 60], [12, 65], [22, 70], [30, 70], [40, 66], [45, 68], [60, 69], [70, 73], [90, 75], [105, 77], [115, 73], [140, 72], [160, 70], [180, 67], [180, 65], [172, 60], [162, 58], [156, 51], [142, 54], [135, 45], [129, 42], [127, 35], [122, 39], [118, 38], [122, 30], [117, 23], [108, 21], [106, 10], [100, 13], [103, 2], [98, 8], [94, 16], [90, 22], [80, 15], [78, 8], [72, 20], [66, 25], [58, 25], [57, 20], [52, 16], [44, 12], [39, 20], [34, 28], [35, 36], [27, 37], [23, 38], [19, 42], [13, 45], [16, 40], [12, 44], [8, 44], [3, 43], [0, 39], [-5, 36]],
  [[-6, 35], [10, 37], [11, 33], [20, 32], [32, 31], [37, 20], [43, 11], [51, 11], [41, -2], [40, -15], [35, -24], [27, -34], [19, -34], [13, -18], [9, 0], [5, 5], [-8, 4], [-17, 14], [-17, 21], [-10, 29]],
  [[114, -22], [122, -17], [130, -12], [137, -12], [137, -16], [142, -11], [146, -19], [153, -27], [150, -37], [141, -38], [135, -34], [125, -33], [115, -34]],
  [[-5, 50], [1, 51], [-2, 56], [-5, 58], [-6, 55]],
  [[130, 32], [136, 34], [141, 36], [142, 43], [145, 44], [140, 41], [136, 37], [131, 34]],
  [[173, -35], [178, -38], [174, -41], [171, -45], [167, -46], [172, -41]],
  [[44, -16], [50, -13], [47, -25], [44, -23]],
  [[96, 5], [104, -3], [106, -6], [114, -8], [118, -3], [117, 5], [110, 1]],
  [[131, -1], [141, -3], [150, -7], [141, -9], [133, -4]],
  [[-24, 65], [-14, 66], [-15, 63], [-22, 63]],
];

/** The map is drawn 360 wide (one unit per degree) and 140 tall (80°N to 60°S). */
export const MAP_SIZE = { w: 360, h: 140 };
export const mapPoint = (lon: number, lat: number) => ({ x: lon + 180, y: 80 - lat });
export const WORLD_PATH = land.map((shape) => `M${shape.map(([lon, lat]) => `${lon + 180} ${80 - lat}`).join("L")}Z`).join("");

/** Where it is night, as strips of the map. Approximate: it ignores the seasons. */
export function nightStrips(ms: number) {
  const date = new Date(ms);
  const noon = ((12 - (date.getUTCHours() + date.getUTCMinutes() / 60)) * 15 + 540) % 360;
  const start = (noon + 90) % 360;
  return start + 180 <= 360 ? [{ x: start, w: 180 }] : [{ x: start, w: 360 - start }, { x: 0, w: start - 180 }];
}

/* --- Settings -------------------------------------------------------------- */

export const WALLPAPERS = [
  { id: "portrait", name: "Alanna Portrait", src: "/wallpapers/alanna-portrait.webp" },
  { id: "coast", name: "Coastal Dusk", src: "/wallpapers/coastal-dusk.webp" },
] as const;

type ExtraNavigator = Navigator & {
  deviceMemory?: number;
  connection?: { effectiveType?: string; downlink?: number; rtt?: number };
  getBattery?: () => Promise<{ level: number; charging: boolean }>;
};

/** Real facts about the visitor's browser and screen, for the settings and system pages. */
export function systemFacts() {
  const nav = navigator as ExtraNavigator;
  const agent = nav.userAgent;
  const browser = /Edg\//.test(agent) ? "Microsoft Edge" : /Firefox\//.test(agent) ? "Firefox" : /Chrome\//.test(agent) ? "Chrome" : /Safari\//.test(agent) ? "Safari" : "Web browser";
  const system = /Mac/.test(agent) ? "macOS" : /Windows/.test(agent) ? "Windows" : /Android/.test(agent) ? "Android" : /iPhone|iPad/.test(agent) ? "iOS" : /Linux/.test(agent) ? "Linux" : "Unknown";
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return {
    browser, system, zone,
    screen: `${window.screen.width} × ${window.screen.height}`,
    window: `${window.innerWidth} × ${window.innerHeight}`,
    depth: window.screen.colorDepth,
    ratio: window.devicePixelRatio,
    dark: window.matchMedia("(prefers-color-scheme: dark)").matches,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    language: nav.language,
    cores: nav.hardwareConcurrency || null,
    memory: nav.deviceMemory ?? null,
    connection: nav.connection ?? null,
    online: nav.onLine,
  };
}

/* --- Activity -------------------------------------------------------------- */

const HISTORY = 60;
export type Stats = {
  /** Main thread load, 0 to 100, newest last. */
  cpu: number[];
  /** Memory in use in bytes, newest last. */
  mem: number[];
  /** False when the browser hides its memory use and the figure is an estimate. */
  memReal: boolean;
  memLimit: number;
  nodes: number;
  requests: number;
  transferred: number;
  uptime: number;
  tick: number;
  /** Ms between samples; 0 while paused. */
  speed: number;
};

let stats: Stats = { cpu: [], mem: [], memReal: false, memLimit: 4 * 2 ** 30, nodes: 0, requests: 0, transferred: 0, uptime: 0, tick: 0, speed: 1000 };
const statListeners = new Set<() => void>();
let stopSampler: (() => void) | null = null;

function startSampler() {
  let frame = 0;
  let last = performance.now();
  let deltas: number[] = [];
  // The usual gap between frames. Anything much longer means the main thread was busy.
  let budget = 0;
  const onFrame = (time: number) => {
    const delta = time - last;
    last = time;
    // Long gaps are the tab being hidden, not work.
    if (delta < 1000 && deltas.length < 600) deltas.push(delta);
    frame = requestAnimationFrame(onFrame);
  };
  frame = requestAnimationFrame(onFrame);

  const sample = () => {
    const time = performance.now();
    let cpu = 0;
    if (deltas.length > 3) {
      const median = deltas.toSorted((a, b) => a - b)[Math.floor(deltas.length / 2)];
      // Follows the display's own pace, and adapts if the browser slows its frames down.
      budget = budget ? Math.min(budget * 1.05, median) : median;
      const total = deltas.reduce((sum, delta) => sum + delta, 0);
      const busy = deltas.reduce((sum, delta) => sum + (delta > budget * 1.3 ? delta - budget : 0), 0);
      cpu = Math.max(0, Math.min(100, Math.round((busy / total) * 100)));
    }
    deltas = [];
    const heap = (performance as Performance & { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
    const nodes = document.getElementsByTagName("*").length;
    const device = (navigator as ExtraNavigator).deviceMemory;
    const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    stats = {
      ...stats,
      cpu: [...stats.cpu, cpu].slice(-HISTORY),
      // Without a real figure, guess from the size of the page.
      mem: [...stats.mem, heap ? heap.usedJSHeapSize : 24e6 + nodes * 2600].slice(-HISTORY),
      memReal: Boolean(heap),
      memLimit: heap ? heap.jsHeapSizeLimit : (device ?? 4) * 2 ** 30,
      nodes,
      requests: resources.length,
      transferred: resources.reduce((sum, entry) => sum + (entry.transferSize || 0), 0),
      uptime: time / 1000,
      tick: stats.tick + 1,
    };
    statListeners.forEach((listener) => listener());
  };
  sample();
  const id = stats.speed ? window.setInterval(sample, stats.speed) : 0;
  return () => {
    cancelAnimationFrame(frame);
    window.clearInterval(id);
  };
}

function subscribeStats(listener: () => void) {
  statListeners.add(listener);
  stopSampler ??= startSampler();
  return () => {
    statListeners.delete(listener);
    if (statListeners.size === 0) {
      stopSampler?.();
      stopSampler = null;
    }
  };
}

/** Live measurements of this page, sampled while a monitor window is open. */
export function useSystemStats() {
  return useSyncExternalStore(subscribeStats, () => stats, () => stats);
}

/** Changes how often the monitors sample. 0 pauses them. */
export function setSampleSpeed(speed: number) {
  stats = { ...stats, speed };
  if (stopSampler) {
    stopSampler();
    stopSampler = startSampler();
  }
  statListeners.forEach((listener) => listener());
}

function hash(text: string) {
  let value = 7;
  for (let i = 0; i < text.length; i += 1) value = (value * 31 + text.charCodeAt(i)) % 100003;
  return value;
}
const noise = (seed: number) => {
  const wave = Math.sin(seed * 12.9898) * 43758.5453;
  return wave - Math.floor(wave);
};

export type Proc = {
  key: string;
  /** The app behind this row, or null for a part of the desktop itself. */
  app: AppId | null;
  name: string;
  pid: number;
  cpu: number;
  mem: number;
  threads: number;
  /** CPU time in seconds. */
  seconds: number;
  minimized: boolean;
  focused: boolean;
};

/**
 * One row per open window, plus the parts of the desktop itself. The totals are measured;
 * how they are split between rows is an estimate, since a web page is really one process.
 */
export function listProcesses(desktop: DesktopState, current: Stats, nameOf: (id: AppId) => string, system: readonly string[]): Proc[] {
  const apps = (Object.keys(desktop.wins) as AppId[]).filter((id) => id !== "launchpad" && desktop.wins[id].open);
  const rows = [
    ...system.map((name, i) => ({ key: `sys-${name}`, app: null, name, weight: 1.4 / (i + 1), minimized: false, focused: false })),
    ...apps.map((id) => {
      const { minimized } = desktop.wins[id];
      const focused = desktop.focused === id && !minimized;
      return { key: id, app: id, name: nameOf(id), weight: minimized ? 0.05 : focused ? 3 : 1, minimized, focused };
    }),
  ].map((row) => {
    const seed = hash(row.key);
    return { ...row, seed, load: row.weight * (0.6 + 0.8 * noise(seed + current.tick)), size: (row.app ? 0.7 : 1.6) + (seed % 100) / 100 };
  });
  const load = rows.reduce((sum, row) => sum + row.load, 0) || 1;
  const size = rows.reduce((sum, row) => sum + row.size, 0) || 1;
  const cpu = current.cpu.at(-1) ?? 0;
  const mem = current.mem.at(-1) ?? 0;
  return rows.map((row) => ({
    key: row.key,
    app: row.app,
    name: row.name,
    pid: 4 * (20 + (row.seed % 480)),
    cpu: Math.round(((cpu * row.load) / load) * 10) / 10,
    mem: (mem * row.size) / size,
    threads: 2 + (row.seed % 9),
    seconds: current.uptime * (0.004 + (row.seed % 40) / 2000) * (row.app ? 1 : 2),
    minimized: row.minimized,
    focused: row.focused,
  }));
}

/** Battery level where the browser shares it. */
export function useBattery() {
  const [battery, setBattery] = useState<{ level: number; charging: boolean } | "unavailable" | null>(() => ("getBattery" in navigator ? null : "unavailable"));
  useEffect(() => {
    let active = true;
    (navigator as ExtraNavigator).getBattery?.().then(
      (value) => active && setBattery({ level: value.level, charging: value.charging }),
      () => active && setBattery("unavailable"),
    );
    return () => { active = false; };
  }, []);
  return battery;
}

/* --- Disk ------------------------------------------------------------------ */

export const bytesText = (value: number) => {
  const units = ["bytes", "KB", "MB", "GB", "TB"];
  let size = value;
  let unit = 0;
  while (size >= 1000 && unit < units.length - 1) {
    size /= 1000;
    unit += 1;
  }
  return `${unit === 0 ? size : size.toFixed(size >= 100 ? 0 : size >= 10 ? 1 : 2)} ${units[unit]}`;
};

export type Estimate = { usage: number; quota: number; details: Record<string, number>; persisted: boolean | null };

/** The browser's own storage estimate for this site. Null while loading. */
export function useStorageEstimate() {
  const [estimate, setEstimate] = useState<Estimate | "unavailable" | null>(null);
  const [request, setRequest] = useState(0);
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const next = await navigator.storage?.estimate();
        const persisted = (await navigator.storage?.persisted?.()) ?? null;
        if (!active) return;
        setEstimate(next ? {
          usage: next.usage ?? 0,
          quota: next.quota ?? 0,
          details: (next as StorageEstimate & { usageDetails?: Record<string, number> }).usageDetails ?? {},
          persisted,
        } : "unavailable");
      } catch {
        if (active) setEstimate("unavailable");
      }
    };
    void load();
    return () => { active = false; };
  }, [request]);
  return [estimate, () => setRequest((value) => value + 1)] as const;
}

const savedNames: Record<string, string> = {
  "portfolio.personal-notes.v1": "Notes",
  "portfolio-library:desktop": "Desktop preferences",
  "portfolio-library:calendar": "Calendar events",
  "portfolio-library:reminders": "Reminders",
  "portfolio-library:contacts": "Contacts",
  "portfolio-library:messages": "Messages",
  "portfolio-library:freeform": "Drawing board",
  "portfolio-library:textedit": "Text document",
  "portfolio-library:clock": "Clock",
  "portfolio-library:calculator": "Calculator tape",
  "portfolio-library:stocks": "Stock watchlist",
  "portfolio-library:podcasts": "Followed shows",
  "portfolio-library:fontbook": "Font favourites",
};

export type SavedItem = { key: string; name: string; bytes: number; ok: boolean; locked: boolean };

/** What this site has saved in the browser's local storage, largest first. */
export function readSavedItems(): SavedItem[] {
  const items: SavedItem[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key === null) continue;
      const value = localStorage.getItem(key) ?? "";
      const short = key.replace(/^portfolio[-.]library:|^portfolio[-.]/, "").replace(/[-_.]+/g, " ");
      let ok = true;
      try {
        JSON.parse(value);
      } catch {
        // Only this site's own keys are expected to hold JSON.
        ok = !key.startsWith("portfolio");
      }
      items.push({
        key,
        name: savedNames[key] ?? short.charAt(0).toUpperCase() + short.slice(1),
        // JavaScript strings take two bytes per character.
        bytes: (key.length + value.length) * 2,
        ok,
        // Erasing this would flip the visitor back to the other desktop mid-session.
        locked: key === "portfolio-library:desktop",
      });
    }
  } catch {
    // Storage is blocked. There is nothing to list.
  }
  return items.sort((a, b) => b.bytes - a.bytes);
}

/** Removes saved items for good and tells every open app to read its data again. */
export function eraseSavedItems(keys: string[]) {
  try {
    keys.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Nothing was removed.
  }
  window.dispatchEvent(new StorageEvent("storage"));
}

const diskPrefs = { label: "ALANNA", lastCheck: 0, lastDefrag: 0 };
export function useDiskPrefs() {
  const [stored, setStored] = useLibraryStorage("diskutil", diskPrefs);
  const prefs = useMemo(() => ({ ...diskPrefs, ...stored }), [stored]);
  return [prefs, (patch: Partial<typeof diskPrefs>) => setStored((current) => ({ ...diskPrefs, ...current, ...patch }))] as const;
}

/** "today", "yesterday" or "12 day(s) ago", for the last time a disk tool ran. */
export function daysAgo(time: number, now: number) {
  if (!time) return null;
  const days = Math.floor((now - time) / 86400000);
  return days <= 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
}

/* --- Fonts ----------------------------------------------------------------- */

export type FontKind = "Sans Serif" | "Serif" | "Monospaced" | "Display";
export type FontInfo = { id: string; name: string; family: string; kind: FontKind; file: string; kb: number; version: string; by: string; raster?: boolean };

export const FONTS: FontInfo[] = [
  { id: "arial", name: "Arial", family: "Arial, Helvetica, sans-serif", kind: "Sans Serif", file: "ARIAL.TTF", kb: 267, version: "2.50", by: "Robin Nicholas and Patricia Saunders, 1982" },
  { id: "comic", name: "Comic Sans MS", family: '"Comic Sans MS", "Comic Sans", cursive', kind: "Display", file: "COMIC.TTF", kb: 124, version: "2.10", by: "Vincent Connare, 1994" },
  { id: "courier", name: "Courier New", family: '"Courier New", Courier, monospace', kind: "Monospaced", file: "COUR.TTF", kb: 289, version: "2.50", by: "Howard Kettler, 1955" },
  { id: "georgia", name: "Georgia", family: "Georgia, serif", kind: "Serif", file: "GEORGIA.TTF", kb: 146, version: "2.05", by: "Matthew Carter, 1993" },
  { id: "helvetica", name: "Helvetica", family: 'Helvetica, "Helvetica Neue", Arial, sans-serif', kind: "Sans Serif", file: "HELVETICA.TTF", kb: 311, version: "13.0", by: "Max Miedinger, 1957" },
  { id: "impact", name: "Impact", family: 'Impact, "Arial Narrow Bold", sans-serif', kind: "Display", file: "IMPACT.TTF", kb: 134, version: "2.35", by: "Geoffrey Lee, 1965" },
  { id: "inter", name: "Inter", family: "var(--font-inter), system-ui, sans-serif", kind: "Sans Serif", file: "INTER.TTF", kb: 310, version: "4.0", by: "Rasmus Andersson, 2017. This site's text face" },
  { id: "jetbrains", name: "JetBrains Mono", family: "var(--font-jetbrains), monospace", kind: "Monospaced", file: "JBMONO.TTF", kb: 204, version: "2.304", by: "Philipp Nurullin, 2020. This site's code face" },
  { id: "lucida", name: "Lucida Console", family: '"Lucida Console", Monaco, monospace', kind: "Monospaced", file: "LUCON.TTF", kb: 113, version: "1.60", by: "Charles Bigelow and Kris Holmes, 1993" },
  { id: "mssans", name: "MS Sans Serif", family: '"Pixelated MS Sans Serif", "Microsoft Sans Serif", Tahoma, sans-serif', kind: "Sans Serif", file: "SSERIFE.FON", kb: 64, version: "4.10", by: "Microsoft, 1985. A screen font", raster: true },
  { id: "palatino", name: "Palatino", family: 'Palatino, "Palatino Linotype", "Book Antiqua", serif', kind: "Serif", file: "PALA.TTF", kb: 359, version: "1.40", by: "Hermann Zapf, 1949" },
  { id: "system", name: "System Sans", family: "system-ui, sans-serif", kind: "Sans Serif", file: "SYSTEM.TTF", kb: 0, version: "1.0", by: "Whatever your device uses for its own menus" },
  { id: "tahoma", name: "Tahoma", family: "Tahoma, Verdana, sans-serif", kind: "Sans Serif", file: "TAHOMA.TTF", kb: 107, version: "2.30", by: "Matthew Carter, 1994" },
  { id: "times", name: "Times New Roman", family: '"Times New Roman", Times, serif', kind: "Serif", file: "TIMES.TTF", kb: 316, version: "2.50", by: "Stanley Morison and Victor Lardent, 1931" },
  { id: "trebuchet", name: "Trebuchet MS", family: '"Trebuchet MS", sans-serif', kind: "Sans Serif", file: "TREBUC.TTF", kb: 123, version: "1.15", by: "Vincent Connare, 1996" },
  { id: "verdana", name: "Verdana", family: "Verdana, Geneva, sans-serif", kind: "Sans Serif", file: "VERDANA.TTF", kb: 136, version: "2.35", by: "Matthew Carter, 1996" },
];

export const FONT_KINDS: FontKind[] = ["Sans Serif", "Serif", "Monospaced", "Display"];
export const PANGRAM = "The quick brown fox jumps over the lazy dog. 1234567890";
export const ALPHABET = ["abcdefghijklmnopqrstuvwxyz", "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "1234567890.:,;(:*!?')"];
/** Printable characters for the character grid: ASCII, then Latin-1 letters and signs. */
export const GLYPH_SET = [...Array.from({ length: 94 }, (_, i) => i + 33), ...Array.from({ length: 95 }, (_, i) => i + 161)].map((code) => String.fromCharCode(code));

const fontPrefs = { favourites: [] as string[], sample: "", size: 42 };
export function useFontPrefs() {
  const [stored, setStored] = useLibraryStorage("fontbook", fontPrefs);
  const prefs = useMemo(() => ({ ...fontPrefs, ...stored }), [stored]);
  const set = (patch: Partial<typeof fontPrefs>) => setStored((current) => ({ ...fontPrefs, ...current, ...patch }));
  const toggleFavourite = (id: string) => set({ favourites: prefs.favourites.includes(id) ? prefs.favourites.filter((item) => item !== id) : [...prefs.favourites, id] });
  return { prefs, set, toggleFavourite };
}

/** Prints a specimen sheet for one font, without the rest of the desktop. */
export function printSpecimen(font: FontInfo, text: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden";
  document.body.append(frame);
  const page = frame.contentDocument;
  if (!page) return frame.remove();
  // Carry over the site's own font variables, so Inter and JetBrains Mono print too.
  const root = getComputedStyle(document.body);
  const family = font.family.replace(/var\((--[\w-]+)\)/g, (_, name: string) => root.getPropertyValue(name) || "sans-serif");
  const style = page.createElement("style");
  style.textContent = `body{margin:24px;font-family:${family}}h1{font-size:28px}p{margin:10px 0}small{font:12px sans-serif}`;
  page.head.append(style);
  const add = (tag: string, content: string, size?: number) => {
    const element = page.createElement(tag);
    element.textContent = content;
    if (size) element.style.fontSize = `${size}px`;
    page.body.append(element);
  };
  add("h1", font.name);
  add("small", `${font.kind}. ${font.by}.`);
  ALPHABET.forEach((line) => add("p", line, 20));
  [12, 18, 24, 36, 48, 60, 72].forEach((size) => add("p", text, size));
  frame.contentWindow?.focus();
  frame.contentWindow?.print();
  window.setTimeout(() => frame.remove(), 1000);
}
