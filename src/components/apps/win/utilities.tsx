"use client";

/**
 * The Windows versions of the utility apps: Date/Time Properties (Clock), Calculator,
 * Control Panel (Settings), Task Manager (Activity Monitor), drive Properties with
 * ScanDisk and Defrag (Disk Utility) and the Fonts folder (Font Book).
 * Shared logic is in ../library/utilities-data.ts; styles in src/styles/win98/utilities.css.
 */

import "@/styles/win98/utilities.css";
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { APPS } from "@/components/desktop/apps";
import { useDesktop, useDesktopActions } from "@/components/desktop/DesktopContext";
import { useOs, useSwitchOs } from "@/components/desktop/os";
import type { AppId } from "@/components/desktop/types";
import { PixelIcon, type PixelIconName } from "@/components/desktop/win98/icons";
import { WIN98_NAMES } from "@/components/desktop/win98/names";
import { useLiveTitle, useWindowTitle } from "@/components/desktop/windowTitles";
import { profile } from "@/data/content";
import { useDesktopPreferences, useLibraryStorage } from "../library/storage";
import {
  ALPHABET, CITIES, FONTS, MAP_SIZE, PANGRAM, TIMER_PRESETS, WALLPAPERS, WORLD_PATH,
  aheadText, bytesText, daysAgo, dayFacts, eraseSavedItems, groupDigits, lapTimes, listProcesses, mapPoint, monthGrid,
  nightStrips, printSpecimen, readSavedItems, setSampleSpeed, stopwatchText, systemFacts, timeText, timerText,
  useCalcKeyboard, useCalculator, useClock, useDiskPrefs, useFontPrefs, useStorageEstimate, useSystemStats, utcText, zoneTime,
  type Estimate, type FontInfo, type SavedItem,
} from "../library/utilities-data";
import {
  WIN_SEP, WinApp, WinButton, WinCheck, WinDetails, WinDialog, WinGroup, WinStatus, WinStatusField, WinTabs, WinTool,
  WinToolSep, WinToolbar, useExitItem, useHelpMenu, type WinMenu,
} from "./kit";

/* --- Small local pictures -------------------------------------------------- */

const INK: Record<string, string> = {
  k: "#000000", w: "#ffffff", s: "#c0c0c0", g: "#808080", c: "#7fd4f5", y: "#ffd400",
  d: "#1f9d3a", t: "#008080", p: "#8a3ffc", b: "#0000a8", r: "#d92626",
};
const BLANK = "................";
const PAGE = ["..kkkkkkkkk.....", "..kwwwwwwwkk....", "..kwwwwwwwkwk..."];
const PAGE_ROW = "..kwwwwwwwwwwk..";
const MONITOR_TOP = [BLANK, ".kkkkkkkkkkkkk..", ".kssssssssssgk..", ".kskkkkkkkkkgk.."];
const MONITOR_END = [".kskkkkkkkkkgk..", ".ksggggggggggk..", ".kkkkkkkkkkkkk..", "....kssssssk....", "...kkkkkkkkkk...", BLANK, BLANK];
const ART = {
  truetype: [
    BLANK, ...PAGE, "..kwgggggwkkkk..", "..kwwwgwwwwwwk..", "..kwwwgwwwwwwk..", "..kwwwgbbbbbbk..", "..kwwwgbbbbbbk..",
    "..kwwwwwwbbwwk..", "..kwwwwwwbbwwk..", "..kwwwwwwbbwwk..", "..kwwwwwwbbwwk..", PAGE_ROW, "..kkkkkkkkkkkk..", BLANK,
  ],
  raster: [
    BLANK, ...PAGE, "..kwwwwwwwkkkk..", "..kwwwwrrwwwwk..", "..kwwwrwwrwwwk..", "..kwwwrwwrwwwk..", "..kwwrrrrrrwwk..",
    "..kwwrwwwwrwwk..", "..kwwrwwwwrwwk..", "..kwwrwwwwrwwk..", PAGE_ROW, PAGE_ROW, "..kkkkkkkkkkkk..", BLANK,
  ],
  display: [...MONITOR_TOP, ".kskccccccckgk..", ".kskccyyccckgk..", ".kskccccccckgk..", ".kskddcccddkgk..", ".kskdddddddkgk..", ...MONITOR_END],
  themes: [...MONITOR_TOP, ".kskttttpppkgk..", ".kskttttpppkgk..", ".kskttttpppkgk..", ".kskttttpppkgk..", ".ksksssspppkgk..", ...MONITOR_END],
} satisfies Record<string, string[]>;

/** A 16x16 picture drawn from rows of letters, in the same style as PixelIcon. */
function Bitmap({ name }: { name: keyof typeof ART }) {
  const rects: ReactNode[] = [];
  ART[name].forEach((row, y) => {
    for (let x = 0; x < 16; x += 1) {
      const fill = INK[row[x]];
      if (fill) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={fill} />);
    }
  });
  return <svg aria-hidden="true" viewBox="0 0 16 16" shapeRendering="crispEdges" className="block size-full">{rects}</svg>;
}

const SEGMENTS: Record<string, string> = {
  a: "2,0 8,0 9,1 8,2 2,2 1,1", b: "8,2 9,1 10,2 10,8 9,9 8,8", c: "8,10 9,9 10,10 10,16 9,17 8,16", d: "2,16 8,16 9,17 8,18 2,18 1,17",
  e: "0,10 1,9 2,10 2,16 1,17 0,16", f: "0,2 1,1 2,2 2,8 1,9 0,8", g: "2,8 8,8 9,9 8,10 2,10 1,9",
};
const DIGITS = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];

/** Seven-segment digits in a sunken panel, as on a pocket calculator. */
function Lcd({ text, label }: { text: string; label: string }) {
  let x = 0;
  const marks = [...text].map((char, i) => {
    const at = x;
    if (char === ":" || char === ".") {
      x += 6;
      return (
        <g key={i} transform={`translate(${at} 0)`}>
          {char === ":" && <rect x="1" y="4" width="2" height="2" />}
          <rect x="1" y={char === ":" ? 12 : 16} width="2" height="2" />
        </g>
      );
    }
    x += 13;
    const lit = DIGITS[Number(char)] ?? "";
    return <g key={i} transform={`translate(${at} 0)`}>{Object.entries(SEGMENTS).map(([id, points]) => <polygon key={id} points={points} opacity={lit.includes(id) ? 1 : 0.07} />)}</g>;
  });
  return (
    <output aria-label={`${label}: ${text}`} className="utw-lcd">
      <svg aria-hidden="true" viewBox={`-3 -3 ${x + 3} 24`} preserveAspectRatio="xMidYMid meet">{marks}</svg>
    </output>
  );
}

/** The blocky blue progress bar. `value` runs from 0 to 1. */
function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} className="utw-progress">
      <span style={{ width: `${Math.min(1, Math.max(0, value)) * 100}%` }} />
    </div>
  );
}

/** Moves the keyboard into a dialog as it opens, so Enter and Escape work at once. Use as a ref inside it. */
const focusDialog = (node: HTMLElement | null) => {
  node?.closest('[role="dialog"]')?.querySelector<HTMLElement>(".win-dialog-buttons [data-default], .win-dialog-buttons button")?.focus();
};

const winName = (id: AppId) => WIN98_NAMES[id] ?? (APPS[id].title || APPS[id].name);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/* --- Clock: Date/Time Properties ------------------------------------------- */

const clockTabs = [
  { id: "date", label: "Date & Time" },
  { id: "world", label: "World Clock" },
  { id: "alarm", label: "Alarm" },
  { id: "stopwatch", label: "Stopwatch" },
  { id: "timer", label: "Timer" },
] as const;
type ClockTab = (typeof clockTabs)[number]["id"];
type ClockApi = ReturnType<typeof useClock>;

export function ClockWin() {
  const { closeApp } = useDesktopActions();
  const [tab, setTab] = useState<ClockTab>("date");
  const clock = useClock(tab === "stopwatch");
  useWindowTitle("clock", "Date/Time Properties");
  const alarm = clock.ringing[0];

  return (
    <WinApp face className="flex-col gap-2 p-[7px]">
      <WinTabs tabs={clockTabs} value={tab} onChange={setTab} className="utw-tabs min-w-0 flex-1">
        {tab === "date" ? <DateTab now={clock.now} />
          : tab === "world" ? <WorldTab clock={clock} />
          : tab === "alarm" ? <AlarmTab clock={clock} />
          : tab === "stopwatch" ? <StopwatchTab clock={clock} />
          : <TimerTab clock={clock} />}
      </WinTabs>
      <div className="flex flex-none justify-end gap-1.5">
        <WinButton primary onClick={() => closeApp("clock")}>Close</WinButton>
      </div>
      {alarm && (
        <WinDialog title="Alarm" icon="info" width={260} onClose={() => clock.dismissAlarm(alarm.id)} buttons={<WinButton primary onClick={() => clock.dismissAlarm(alarm.id)}>OK</WinButton>}>
          <p ref={focusDialog}><b>{alarm.label || "Alarm"}</b></p>
          <p>It is {timeText(Number(alarm.time.slice(0, 2)), Number(alarm.time.slice(3)))}.</p>
        </WinDialog>
      )}
      {clock.timer.state === "done" && (
        <WinDialog title="Timer" icon="info" width={240} onClose={clock.cancelTimer} buttons={<WinButton primary onClick={clock.cancelTimer}>OK</WinButton>}>
          <span ref={focusDialog}>Time is up.</span>
        </WinDialog>
      )}
    </WinApp>
  );
}

/** The round clock from the Date/Time dialog: teal hour marks, tapered hands. */
function AnalogClock({ hour, minute, second }: { hour: number; minute: number; second: number }) {
  const hand = (angle: number, length: number, width: number, fill: string) => (
    <polygon points={`0,${-length} ${width},0 0,${width * 1.6} ${-width},0`} fill={fill} stroke="#000000" strokeWidth="0.6" transform={`rotate(${angle})`} />
  );
  return (
    <svg role="img" aria-label={`Clock showing ${timeText(hour, minute)}`} viewBox="-50 -50 100 100" className="utw-analog">
      {Array.from({ length: 60 }, (_, i) => {
        const major = i % 5 === 0;
        const size = major ? 4 : 1.4;
        return (
          <g key={i} transform={`rotate(${i * 6}) translate(0 -44)`}>
            <rect x={-size / 2 + 0.6} y={-size / 2 + 0.6} width={size} height={size} fill={major ? "#000000" : "#ffffff"} />
            <rect x={-size / 2} y={-size / 2} width={size} height={size} fill={major ? "#008080" : "#808080"} />
          </g>
        );
      })}
      {hand(hour * 30 + minute / 2, 25, 4, "#008080")}
      {hand(minute * 6 + second / 10, 37, 3, "#008080")}
      <line y1="6" y2="-40" stroke="#000000" strokeWidth="0.8" transform={`rotate(${second * 6})`} />
      <circle r="1.6" fill="#000000" />
    </svg>
  );
}

function DateTab({ now }: { now: number }) {
  const today = new Date(now);
  const [picked, setPicked] = useState<{ year: number; month: number; day: number } | null>(null);
  const shown = picked ?? { year: today.getFullYear(), month: today.getMonth(), day: today.getDate() };
  const isToday = (day: number) => shown.year === today.getFullYear() && shown.month === today.getMonth() && day === today.getDate();
  const here = zoneTime(now);
  const date = new Date(shown.year, shown.month, shown.day);
  const facts = dayFacts(date);
  const away = Math.round((date.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86400000);
  const move = (year: number, month: number) => {
    const last = new Date(year, month + 1, 0).getDate();
    setPicked({ year, month, day: Math.min(shown.day, last) });
  };

  return (
    <div className="utw-date">
      <WinGroup label="Date" className="utw-date-box">
        <div className="flex gap-2">
          <select aria-label="Month" className="min-w-0 flex-1" value={shown.month} onChange={(event) => move(shown.year, Number(event.target.value))}>
            {MONTHS.map((name, i) => <option key={name} value={i}>{name}</option>)}
          </select>
          <input
            aria-label="Year" type="number" min={1900} max={2100} className="w-16 px-1" value={shown.year}
            onChange={(event) => {
              const year = Number(event.target.value);
              if (year >= 1 && year <= 9999) move(year, shown.month);
            }}
          />
        </div>
        <div role="grid" aria-label={`${MONTHS[shown.month]} ${shown.year}`} className="utw-calendar win-sunken">
          <div role="row" className="utw-calendar-head">{["S", "M", "T", "W", "T", "F", "S"].map((day, i) => <span key={i} role="columnheader">{day}</span>)}</div>
          <div className="utw-calendar-days">
            {monthGrid(shown.year, shown.month).map((day, i) => day === null ? <span key={i} /> : (
              <button key={i} type="button" aria-pressed={day === shown.day} data-today={isToday(day) || undefined} onClick={() => setPicked({ ...shown, day })}>{day}</button>
            ))}
          </div>
        </div>
        <p className="utw-date-note">
          {date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
          <br />
          Day {facts.day} of the year, week {facts.week}
          {away !== 0 && `, ${Math.abs(away)} ${Math.abs(away) === 1 ? "day" : "days"} ${away > 0 ? "from now" : "ago"}`}
        </p>
        {picked && !(isToday(shown.day)) && <WinButton className="self-start" onClick={() => setPicked(null)}>Today</WinButton>}
      </WinGroup>
      <WinGroup label="Time" className="utw-time-box">
        <AnalogClock hour={here.hour} minute={here.minute} second={here.second} />
        <output aria-label="Current time" className="utw-time-field win-sunken">{timeText(here.hour, here.minute, here.second)}</output>
      </WinGroup>
      <p className="utw-zone">Current time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, " ")} ({utcText(here.utc)})</p>
    </div>
  );
}

function WorldTab({ clock }: { clock: ClockApi }) {
  const [picked, setPicked] = useState("local");
  const [adding, setAdding] = useState("");
  const rows = [{ id: "local", name: "Local time", zone: undefined as string | undefined, lon: null as number | null, lat: 0 }, ...clock.cities];
  const spare = CITIES.filter((city) => !clock.cities.includes(city));
  const choice = spare.find((city) => city.id === adding) ?? spare[0];
  const selected = rows.find((row) => row.id === picked);
  // The strip of the map that shares the selected city's time.
  const band = selected ? ((zoneTime(clock.now, selected.zone).utc / 4 + 180 - 7.5) % 360 + 360) % 360 : null;

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <svg role="img" aria-label="World map showing where it is night" viewBox={`0 0 ${MAP_SIZE.w} ${MAP_SIZE.h}`} preserveAspectRatio="none" shapeRendering="crispEdges" className="utw-map win-sunken">
        <rect width={MAP_SIZE.w} height={MAP_SIZE.h} fill="#000080" />
        <path d={WORLD_PATH} fill="#00a000" />
        {nightStrips(clock.now).map((strip) => <rect key={strip.x} x={strip.x} width={strip.w} height={MAP_SIZE.h} fill="#000000" opacity="0.5" />)}
        {band !== null && <>
          <rect x={band} width={15} height={MAP_SIZE.h} fill="#ffffff" opacity="0.35" />
          {band > 345 && <rect x={band - 360} width={15} height={MAP_SIZE.h} fill="#ffffff" opacity="0.35" />}
        </>}
        {clock.cities.map((city) => {
          const point = mapPoint(city.lon, city.lat);
          return <rect key={city.id} x={point.x - 2} y={point.y - 2} width={4} height={4} fill={city.id === picked ? "#ffff00" : "#ffffff"} stroke="#000000" strokeWidth="0.7" />;
        })}
      </svg>
      <div className="flex min-h-24 flex-1">
        <WinDetails
          label="World clock"
          rows={rows}
          rowKey={(row) => row.id}
          selected={picked}
          onSelect={setPicked}
          columns={[
            { id: "city", label: "City", cell: (row) => row.name },
            { id: "time", label: "Time", width: 78, cell: (row) => { const time = zoneTime(clock.now, row.zone); return timeText(time.hour, time.minute); } },
            { id: "day", label: "Day", width: 70, cell: (row) => zoneTime(clock.now, row.zone).day },
            { id: "ahead", label: "Difference", width: 80, cell: (row) => (row.zone ? aheadText(zoneTime(clock.now, row.zone).ahead) : utcText(zoneTime(clock.now).utc)) },
          ]}
        />
      </div>
      <div className="flex flex-none flex-wrap items-center gap-1.5">
        <select aria-label="City to add" className="min-w-0 flex-1" value={choice?.id ?? ""} disabled={!choice} onChange={(event) => setAdding(event.target.value)}>
          {spare.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
        </select>
        <WinButton disabled={!choice} onClick={() => choice && clock.addCity(choice.id)}>Add</WinButton>
        <WinButton disabled={picked === "local" || !selected} onClick={() => { clock.removeCity(picked); setPicked("local"); }}>Remove</WinButton>
      </div>
    </div>
  );
}

function AlarmTab({ clock }: { clock: ClockApi }) {
  const [time, setTime] = useState("08:00");
  const [label, setLabel] = useState("");
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <p>Alarms sound while this page is open.</p>
      <ul aria-label="Alarms" className="utw-alarms win-sunken">
        {clock.alarms.map((alarm) => (
          <li key={alarm.id}>
            <WinCheck checked={alarm.on} onChange={() => clock.toggleAlarm(alarm.id)} label={<><b>{timeText(Number(alarm.time.slice(0, 2)), Number(alarm.time.slice(3)))}</b> {alarm.label || "Alarm"}</>} />
            <WinButton aria-label={`Delete alarm ${alarm.label || alarm.time}`} onClick={() => clock.removeAlarm(alarm.id)}>Delete</WinButton>
          </li>
        ))}
        {clock.alarms.length === 0 && <li className="utw-empty">There are no alarms.</li>}
      </ul>
      <WinGroup label="New alarm">
        <form className="flex flex-wrap items-center gap-1.5" onSubmit={(event) => { event.preventDefault(); if (time) { clock.addAlarm(time, label.trim()); setLabel(""); } }}>
          <input aria-label="Alarm time" type="time" required className="px-1" value={time} onChange={(event) => setTime(event.target.value)} />
          <input aria-label="Alarm label" placeholder="Label" maxLength={40} className="min-w-20 flex-1 px-1" value={label} onChange={(event) => setLabel(event.target.value)} />
          <WinButton type="submit">Add</WinButton>
        </form>
      </WinGroup>
    </div>
  );
}

function StopwatchTab({ clock }: { clock: ClockApi }) {
  const { stopwatch } = clock;
  const laps = lapTimes(stopwatch.laps);
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <Lcd label="Stopwatch" text={stopwatchText(stopwatch.elapsed)} />
      <div className="flex flex-none flex-wrap justify-center gap-1.5">
        <WinButton primary onClick={clock.toggleStopwatch}>{stopwatch.running ? "Stop" : "Start"}</WinButton>
        <WinButton disabled={!stopwatch.running} onClick={clock.lapStopwatch}>Lap</WinButton>
        <WinButton disabled={stopwatch.elapsed === 0} onClick={clock.resetStopwatch}>Reset</WinButton>
      </div>
      <div className="flex min-h-16 flex-1">
        <WinDetails
          label="Laps"
          rows={laps}
          rowKey={(row) => String(row.lap)}
          empty="Press Lap while the stopwatch runs to record a lap."
          columns={[
            { id: "lap", label: "Lap", width: 60, cell: (row) => `Lap ${row.lap}` },
            { id: "time", label: "Lap time", cell: (row) => `${stopwatchText(row.time)}${row.best ? " (fastest)" : row.worst ? " (slowest)" : ""}` },
            { id: "total", label: "Total", width: 90, cell: (row) => stopwatchText(row.total) },
          ]}
        />
      </div>
    </div>
  );
}

function TimerTab({ clock }: { clock: ClockApi }) {
  const { timer } = clock;
  const idle = timer.state === "idle";
  const parts = [Math.floor(timer.seconds / 3600), Math.floor(timer.seconds / 60) % 60, timer.seconds % 60];
  const setPart = (index: number, value: number) => {
    const next = parts.map((part, i) => (i === index ? Math.max(0, value || 0) : part));
    clock.setTimer(next[0] * 3600 + next[1] * 60 + next[2]);
  };
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <Lcd label="Time left" text={timerText(timer.left)} />
      <Progress label="Time left" value={timer.share} />
      <WinGroup label="Count down from">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {["Hours", "Minutes", "Seconds"].map((name, i) => (
            <label key={name} className="flex items-center gap-1">
              <input type="number" min={0} max={i === 0 ? 23 : 59} disabled={!idle} className="w-12 px-1" value={parts[i]} onChange={(event) => setPart(i, Number(event.target.value))} />
              {name}
            </label>
          ))}
          <select aria-label="Preset" disabled={!idle} value={TIMER_PRESETS.includes(timer.seconds) ? timer.seconds : ""} onChange={(event) => event.target.value && clock.setTimer(Number(event.target.value))}>
            <option value="">Presets</option>
            {TIMER_PRESETS.map((seconds) => <option key={seconds} value={seconds}>{seconds / 60} min</option>)}
          </select>
        </div>
      </WinGroup>
      <div className="flex flex-none flex-wrap justify-center gap-1.5">
        {timer.state === "running"
          ? <WinButton primary onClick={clock.pauseTimer}>Pause</WinButton>
          : <WinButton primary onClick={clock.startTimer}>{timer.state === "paused" ? "Resume" : "Start"}</WinButton>}
        <WinButton disabled={idle} onClick={clock.cancelTimer}>Reset</WinButton>
      </div>
      {timer.state === "running" && timer.ends && <p className="text-center">Ends at {new Date(timer.ends).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</p>}
    </div>
  );
}

/* --- Calculator ------------------------------------------------------------ */

type CalcKey = { label: string; key: string; tone: "blue" | "red" | "pink"; name?: string };
const blue = (label: string, key = label, name?: string): CalcKey => ({ label, key, tone: "blue", name });
const red = (label: string, key = label, name?: string): CalcKey => ({ label, key, tone: "red", name });
const pink = (label: string, key = label, name?: string): CalcKey => ({ label, key, tone: "pink", name });

const calcRows: { memory: CalcKey; science: CalcKey[]; keys: CalcKey[] }[] = [
  { memory: red("MC", "MC", "Memory clear"), science: [pink("sin", "sin", "Sine"), pink("x^y", "^", "x to the power y")], keys: [blue("7"), blue("8"), blue("9"), red("/", "÷", "Divide"), blue("sqrt", "√", "Square root")] },
  { memory: red("MR", "MR", "Memory recall"), science: [pink("cos", "cos", "Cosine"), pink("n!", "n!", "Factorial")], keys: [blue("4"), blue("5"), blue("6"), red("*", "×", "Multiply"), blue("%", "%", "Percent")] },
  { memory: red("MS", "MS", "Memory store"), science: [pink("tan", "tan", "Tangent"), blue("pi", "π", "Pi")], keys: [blue("1"), blue("2"), blue("3"), red("-", "−", "Subtract"), blue("1/x", "1/x", "Reciprocal")] },
  { memory: red("M+", "M+", "Memory add"), science: [pink("log", "log", "Logarithm, base 10"), pink("ln", "ln", "Natural logarithm")], keys: [blue("0"), blue("+/-", "±", "Change sign"), blue(".", ".", "Decimal point"), red("+", "+", "Add"), red("=", "=", "Equals")] },
];

export function CalculatorWin() {
  const { state } = useDesktop();
  const { calc, prefs, press, enter, copy, paste, set } = useCalculator();
  useCalcKeyboard(state.focused === "calculator", press, copy, paste);
  const help = useHelpMenu("Calculator");
  const menus: WinMenu[] = [
    {
      label: "&Edit",
      items: [
        { label: "&Copy", hint: "Ctrl+C", action: copy },
        { label: "&Paste", hint: "Ctrl+V", action: () => void paste() },
        WIN_SEP,
        { label: "Clear &History", disabled: prefs.tape.length === 0, action: () => set({ tape: [] }) },
      ],
    },
    {
      label: "&View",
      items: [
        { label: "S&tandard", radio: true, checked: !prefs.scientific, action: () => set({ scientific: false }) },
        { label: "&Scientific", radio: true, checked: prefs.scientific, action: () => set({ scientific: true }) },
        WIN_SEP,
        { label: "&History", checked: prefs.history, action: () => set({ history: !prefs.history }) },
        { label: "D&igit grouping", checked: prefs.grouping, action: () => set({ grouping: !prefs.grouping }) },
      ],
    },
    help,
  ];
  const key = (item: CalcKey) => (
    <button key={item.label} type="button" title={item.name} aria-label={item.name} data-tone={item.tone} className="utw-calc-key" onClick={() => press(item.key)}>{item.label}</button>
  );
  const shown = calc.value === "Error" ? "Error" : `${prefs.grouping ? groupDigits(calc.value) : calc.value}${calc.value.includes(".") ? "" : "."}`;

  return (
    <WinApp face menus={menus} className="utw-calc">
      {prefs.history && (
        // Newest at the bottom, next to the display, as on a paper tape.
        <ol aria-label="History" className="utw-calc-tape win-sunken" ref={(list) => { if (list) list.scrollTop = list.scrollHeight; }}>
          {prefs.tape.toReversed().map((line, i) => (
            <li key={`${i}-${line}`}><button type="button" title="Use this answer" onClick={() => enter(Number(line.split(" = ")[1]))}>{line.replace("−", "-").replace("×", "*").replace("÷", "/").replace("√", "sqrt")}</button></li>
          ))}
          {prefs.tape.length === 0 && <li className="utw-empty">There is no history yet.</li>}
        </ol>
      )}
      <output aria-label="Display" aria-live="polite" className="utw-calc-display win-sunken">{shown}</output>
      {prefs.scientific && (
        <div role="radiogroup" aria-label="Angle unit" className="utw-calc-angle win-well">
          <WinCheck radio name="calc-angle" label="Degrees" checked={!prefs.radians} onChange={() => set({ radians: false })} />
          <WinCheck radio name="calc-angle" label="Radians" checked={prefs.radians} onChange={() => set({ radians: true })} />
        </div>
      )}
      <div className="utw-calc-pad" data-science={prefs.scientific || undefined} data-fill={!prefs.history || undefined}>
        <span className="utw-calc-memory win-well" aria-label={calc.memory ? "Memory holds a number" : "Memory is empty"}>{calc.memory ? "M" : ""}</span>
        <div className="utw-calc-clear">
          {[red("Backspace", "Backspace"), red("CE", "CE", "Clear entry"), red("C", "AC", "Clear")].map(key)}
        </div>
        {calcRows.map((row) => [...(prefs.scientific ? row.science.map(key) : []), key(row.memory), ...row.keys.map(key)])}
      </div>
    </WinApp>
  );
}

/* --- Settings: Control Panel ----------------------------------------------- */

type Applet = { id: string; name: string; about: string; icon: ReactNode; app?: AppId; dialog?: "display" | "themes" | "system" };
const pixel = (name: PixelIconName) => <PixelIcon name={name} />;
const applets: Applet[] = [
  { id: "programs", name: "Add/Remove Programs", about: "Opens the Software Catalog, where every program on this desktop is listed.", icon: pixel("appstore"), app: "appstore" },
  { id: "datetime", name: "Date/Time", about: "Shows the date, time and time zones, with an alarm, stopwatch and timer.", icon: pixel("clock"), app: "clock" },
  { id: "themes", name: "Desktop Themes", about: "Switches the whole desktop between the Windows 98 look and the Mac look.", icon: <Bitmap name="themes" />, dialog: "themes" },
  { id: "display", name: "Display", about: "Changes the desktop picture and shows what your screen can do.", icon: <Bitmap name="display" />, dialog: "display" },
  { id: "fonts", name: "Fonts", about: "Views the fonts on this computer and prints samples of them.", icon: pixel("fontbook"), app: "fontbook" },
  { id: "internet", name: "Internet Options", about: "Opens the Internet browser.", icon: pixel("safari"), app: "safari" },
  { id: "mail", name: "Mail", about: "Starts a new message to Alanna.", icon: pixel("mail"), app: "mail" },
  { id: "system", name: "System", about: "Shows who this computer belongs to and how it is performing.", icon: pixel("computer"), dialog: "system" },
];
const panelPrefs = { view: "large" as "large" | "details", web: true };

export function ControlPanel() {
  const { openApp, isMobile } = useDesktopActions();
  const [prefs, setPrefs] = useLibraryStorage("control-panel", panelPrefs);
  const [picked, setPicked] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Applet["dialog"] | null>(null);
  const selected = applets.find((applet) => applet.id === picked);
  const run = (applet: Applet) => (applet.app ? openApp(applet.app) : setDialog(applet.dialog));
  const view = (next: "large" | "details") => setPrefs({ ...panelPrefs, ...prefs, view: next });

  const exit = useExitItem("settings", "&Close");
  const help = useHelpMenu("Control Panel");
  const menus: WinMenu[] = [
    { label: "&File", items: [{ label: "&Open", disabled: !selected, action: () => selected && run(selected) }, WIN_SEP, exit] },
    {
      label: "&View",
      items: [
        { label: "as &Web Page", checked: prefs.web, action: () => setPrefs({ ...panelPrefs, ...prefs, web: !prefs.web }) },
        WIN_SEP,
        { label: "Lar&ge Icons", radio: true, checked: prefs.view === "large", action: () => view("large") },
        { label: "&Details", radio: true, checked: prefs.view === "details", action: () => view("details") },
      ],
    },
    { label: "&Go", items: [{ label: "&My Computer", action: () => openApp("finder") }, { label: "&Programs", action: () => openApp("launchpad") }] },
    help,
  ];

  return (
    <>
      <WinApp
        menus={menus}
        toolbar={<>
          <WinToolbar label="Standard buttons">
            <WinTool text icon="up" label="Up" onClick={() => openApp("finder")} />
            <WinToolSep />
            <WinTool text icon="open" label="Open" disabled={!selected} onClick={() => selected && run(selected)} />
            <WinToolSep />
            <WinTool text icon="largeIcons" label="Icons" pressed={prefs.view === "large"} onClick={() => view("large")} />
            <WinTool text icon="details" label="Details" pressed={prefs.view === "details"} onClick={() => view("details")} />
          </WinToolbar>
          <WinToolbar label="Address bar">
            <div className="win-address"><span>Address</span><span className="win-sunken"><span className="size-4 flex-none"><PixelIcon name="settings" /></span>Control Panel</span></div>
          </WinToolbar>
        </>}
        status={<WinStatus><WinStatusField grow>{selected ? selected.about : `${applets.length} object(s)`}</WinStatusField><WinStatusField width={110}>My Computer</WinStatusField></WinStatus>}
      >
        {prefs.web && (
          <aside className="utw-web">
            <span className="utw-web-art"><PixelIcon name="settings" /></span>
            <h2>Control Panel</h2>
            <span className="win-etch" />
            {selected ? <><h3>{selected.name}</h3><p>{selected.about}</p></> : <p>Use the settings in Control Panel to personalize your computer.</p>}
            {!selected && <p>Select an item to view its description.</p>}
          </aside>
        )}
        {prefs.view === "large" ? (
          <div role="listbox" aria-label="Control Panel" className="win-icons min-w-0 flex-1 overflow-auto" onPointerDown={(event) => event.target === event.currentTarget && setPicked(null)}>
            {applets.map((applet) => (
              <button
                key={applet.id} type="button" role="option" aria-selected={applet.id === picked} className="win-icon"
                onClick={() => (isMobile ? run(applet) : setPicked(applet.id))}
                onFocus={() => setPicked(applet.id)}
                onDoubleClick={() => run(applet)}
                onKeyDown={(event) => { if (event.key === "Enter") run(applet); }}
              >
                <span className="win-icon-art">{applet.icon}</span>
                <span>{applet.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <WinDetails
            label="Control Panel"
            rows={applets}
            rowKey={(row) => row.id}
            selected={picked}
            onSelect={(id) => { setPicked(id); if (isMobile) run(applets.find((applet) => applet.id === id) ?? applets[0]); }}
            onOpen={(id) => run(applets.find((applet) => applet.id === id) ?? applets[0])}
            columns={[
              { id: "name", label: "Name", width: 170, cell: (row) => <span className="flex items-center gap-1"><span className="size-4 flex-none">{row.icon}</span>{row.name}</span> },
              { id: "about", label: "Description", cell: (row) => row.about },
            ]}
          />
        )}
      </WinApp>
      {dialog === "display" && <DisplayProperties onClose={() => setDialog(null)} />}
      {dialog === "themes" && <DesktopThemes onClose={() => setDialog(null)} />}
      {dialog === "system" && <SystemProperties onClose={() => setDialog(null)} />}
    </>
  );
}

const displayTabs = [{ id: "background", label: "Background" }, { id: "effects", label: "Effects" }, { id: "settings", label: "Settings" }] as const;

function DisplayProperties({ onClose }: { onClose: () => void }) {
  const [prefs, setPrefs] = useDesktopPreferences();
  const [tab, setTab] = useState<(typeof displayTabs)[number]["id"]>("background");
  const [draft, setDraft] = useState({ wallpaper: prefs.wallpaper, magnification: prefs.magnification });
  const changed = draft.wallpaper !== prefs.wallpaper || draft.magnification !== prefs.magnification;
  const apply = () => setPrefs((current) => ({ ...current, ...draft }));
  const facts = systemFacts();
  const picture = WALLPAPERS.find((item) => item.id === draft.wallpaper) ?? WALLPAPERS[0];

  return (
    <WinDialog
      title="Display Properties" width={372} onClose={onClose}
      buttons={<>
        <WinButton primary onClick={() => { apply(); onClose(); }}>OK</WinButton>
        <WinButton onClick={onClose}>Cancel</WinButton>
        <WinButton disabled={!changed} onClick={apply}>Apply</WinButton>
      </>}
    >
      <WinTabs tabs={displayTabs} value={tab} onChange={setTab} className="utw-sheet">
        {tab === "background" && <>
          <div ref={focusDialog} className="utw-monitor" aria-hidden="true"><span style={{ backgroundImage: `url(${picture.src})` }} /></div>
          <p className="mt-2 mb-1">Select a picture to use as wallpaper:</p>
          <div role="listbox" aria-label="Wallpaper" className="utw-listbox win-sunken">
            {WALLPAPERS.map((item) => (
              <button key={item.id} type="button" role="option" aria-selected={item.id === draft.wallpaper} onClick={() => setDraft({ ...draft, wallpaper: item.id })}>
                <span className="size-4 flex-none"><PixelIcon name="photos" /></span>{item.name}
              </button>
            ))}
          </div>
          <p className="mt-2">The picture shows on the Mac desktop and the lock screen. The Windows desktop keeps its green hills.</p>
        </>}
        {tab === "effects" && (
          <WinGroup label="Visual effects">
            <WinCheck checked={draft.magnification} onChange={(event) => setDraft({ ...draft, magnification: event.target.checked })} label="Magnify dock icons under the pointer (Mac desktop)" />
          </WinGroup>
        )}
        {tab === "settings" && (
          <div className="grid gap-2">
            <WinGroup label="Display"><p>{facts.browser} on {facts.system}</p></WinGroup>
            <div className="grid grid-cols-2 gap-2">
              <WinGroup label="Colors"><p>{facts.depth >= 24 ? "True Color" : "High Color"} ({facts.depth} bit)</p><span className="utw-rainbow" aria-hidden="true" /></WinGroup>
              <WinGroup label="Screen area"><p>{facts.screen.replace("×", "by")} pixels</p><p>Scale: {Math.round(facts.ratio * 100)}%</p></WinGroup>
            </div>
            <p>These come from your browser and cannot be changed here.</p>
          </div>
        )}
      </WinTabs>
    </WinDialog>
  );
}

function DesktopThemes({ onClose }: { onClose: () => void }) {
  const os = useOs();
  const switchOs = useSwitchOs();
  const [theme, setTheme] = useState<"win98" | "mac">(os);
  return (
    <WinDialog
      title="Desktop Themes" width={352} onClose={onClose}
      buttons={<>
        <WinButton
          primary
          onClick={(event) => {
            if (theme !== os) switchOs(event.currentTarget);
            onClose();
          }}
        >OK</WinButton>
        <WinButton onClick={onClose}>Cancel</WinButton>
      </>}
    >
      <label ref={focusDialog} className="flex items-center gap-2">
        Theme:
        <select className="min-w-0 flex-1" value={theme} onChange={(event) => setTheme(event.target.value as "win98" | "mac")}>
          <option value="win98">Windows 98 (current)</option>
          <option value="mac">Mac</option>
        </select>
      </label>
      <div className="utw-theme win-sunken" data-theme={theme} aria-hidden="true">
        <span className="utw-theme-bar" />
        <span className="utw-theme-window"><i /><b>{theme === "mac" ? "Notes" : "Notepad"}</b></span>
        <span className="utw-theme-dock" />
      </div>
      <p>{theme === "mac"
        ? "The Mac desktop: a dock, a menu bar, rounded windows and today's versions of every program. Your saved data comes with you."
        : "The Windows 98 desktop: a taskbar, a Start menu and classic grey programs."}</p>
    </WinDialog>
  );
}

const systemTabs = [{ id: "general", label: "General" }, { id: "performance", label: "Performance" }] as const;

function SystemProperties({ onClose }: { onClose: () => void }) {
  const { openApp } = useDesktopActions();
  const [tab, setTab] = useState<(typeof systemTabs)[number]["id"]>("general");
  const facts = systemFacts();
  const stats = useSystemStats();
  const free = Math.max(0, Math.round(100 - ((stats.mem.at(-1) ?? 0) / stats.memLimit) * 100));
  return (
    <WinDialog title="System Properties" width={360} onClose={onClose} buttons={<WinButton primary onClick={onClose}>OK</WinButton>}>
      <WinTabs tabs={systemTabs} value={tab} onChange={setTab} className="utw-sheet">
        {tab === "general" ? (
          <div ref={focusDialog} className="utw-system">
            <span className="utw-system-art" aria-hidden="true"><PixelIcon name="computer" /></span>
            <dl>
              <dt>System:</dt>
              <dd>Alanna 98</dd>
              <dd>Second Edition</dd>
              <dd>4.10.2222 A</dd>
              <dt>Registered to:</dt>
              <dd>{profile.name}</dd>
              <dd>{profile.title}</dd>
              <dd>{profile.location}</dd>
              <dt>Computer:</dt>
              <dd>{facts.browser} on {facts.system}</dd>
              {facts.cores && <dd>{facts.cores} logical processors</dd>}
              <dd>{facts.memory ? `${facts.memory} GB RAM or more` : `${facts.screen} display`}</dd>
            </dl>
          </div>
        ) : (
          <div className="grid gap-2">
            <WinGroup label="Performance status">
              <dl className="utw-facts">
                <dt>Memory:</dt><dd>{bytesText(stats.memLimit)} available to this page</dd>
                <dt>System Resources:</dt><dd>{free}% free{stats.memReal ? "" : " (estimated)"}</dd>
                <dt>File System:</dt><dd>Browser storage</dd>
                <dt>Page elements:</dt><dd>{stats.nodes.toLocaleString("en-US")}</dd>
              </dl>
              <p className="mt-2">Your system is configured for optimal performance.</p>
            </WinGroup>
            <div className="flex flex-wrap gap-1.5">
              <WinButton onClick={() => { onClose(); openApp("activity"); }}>System Monitor…</WinButton>
              <WinButton onClick={() => { onClose(); openApp("diskutil"); }}>Disk Tools…</WinButton>
            </div>
          </div>
        )}
      </WinTabs>
    </WinDialog>
  );
}

/* --- Activity: Task Manager ------------------------------------------------ */

const WIN_SYSTEM = ["KERNEL32.DLL", "EXPLORER.EXE", "SYSTRAY.EXE"] as const;
const IMAGES: Partial<Record<AppId, string>> = {
  finder: "EXPLORER.EXE", notes: "NOTEPAD.EXE", mail: "MSIMN.EXE", terminal: "COMMAND.COM", safari: "IEXPLORE.EXE", freeform: "MSPAINT.EXE",
  textedit: "WORDPAD.EXE", music: "MPLAYER2.EXE", voice: "SNDREC32.EXE", messages: "MSMSGS.EXE", contacts: "WAB.EXE", calculator: "CALC.EXE",
  clock: "TIMEDATE.CPL", settings: "CONTROL.EXE", activity: "TASKMGR.EXE", diskutil: "DEFRAG.EXE", fontbook: "FONTVIEW.EXE",
};
const imageName = (id: AppId) => IMAGES[id] ?? `${winName(id).replace(/[^a-z]/gi, "").slice(0, 8).toUpperCase()}.EXE`;
const kilobytes = (bytes: number) => `${Math.round(bytes / 1024).toLocaleString("en-US")} K`;
const cpuTime = (seconds: number) => `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, "0")}:${String(Math.floor(seconds) % 60).padStart(2, "0")}`;
const monitorTabs = [{ id: "apps", label: "Applications" }, { id: "processes", label: "Processes" }, { id: "performance", label: "Performance" }] as const;
const speeds = [{ label: "&High", speed: 500 }, { label: "&Normal", speed: 1000 }, { label: "&Low", speed: 4000 }, { label: "&Paused", speed: 0 }];
type MonitorDialog = { kind: "end"; key: string } | { kind: "system"; name: string } | { kind: "run" } | null;

export function SystemMonitor() {
  const desktop = useDesktop();
  const { openApp, closeApp } = desktop;
  const stats = useSystemStats();
  const [estimate] = useStorageEstimate();
  const [tab, setTab] = useState<(typeof monitorTabs)[number]["id"]>("apps");
  const [picked, setPicked] = useState<string | null>(null);
  const [dialog, setDialog] = useState<MonitorDialog>(null);
  const [program, setProgram] = useState<AppId>("notes");

  const procs = listProcesses(desktop.state, stats, imageName, WIN_SYSTEM);
  const tasks = procs.filter((proc) => proc.app);
  const cpu = stats.cpu.at(-1) ?? 0;
  const mem = stats.mem.at(-1) ?? 0;
  const rows = [{ key: "idle", app: null, name: "System Idle Process", pid: 0, cpu: Math.max(0, 100 - cpu), mem: 16 * 1024, seconds: stats.uptime * 0.9, threads: 1, minimized: false, focused: false }, ...procs];
  const selected = rows.find((row) => row.key === picked);
  const end = (key: string) => {
    const row = rows.find((item) => item.key === key);
    if (row?.app) closeApp(row.app);
    else if (row) setDialog({ kind: "system", name: row.name });
  };

  const exit = useExitItem("activity", "E&xit Task Manager");
  const help = useHelpMenu("System Monitor");
  const menus: WinMenu[] = [
    { label: "&File", items: [{ label: "&New Task (Run…)", action: () => setDialog({ kind: "run" }) }, WIN_SEP, exit] },
    {
      label: "&View",
      items: [
        { label: "&Refresh Now", action: () => setSampleSpeed(stats.speed) },
        WIN_SEP,
        ...speeds.map((item) => ({ label: `Update Speed: ${item.label}`, radio: true, checked: stats.speed === item.speed, action: () => setSampleSpeed(item.speed) })),
      ],
    },
    help,
  ];

  return (
    <>
      <WinApp
        face menus={menus} className="flex-col p-[6px]"
        status={<WinStatus>
          <WinStatusField width={96}>Processes: {rows.length}</WinStatusField>
          <WinStatusField width={104}>CPU Usage: {cpu}%</WinStatusField>
          <WinStatusField grow>Mem Usage: {kilobytes(mem)} / {kilobytes(stats.memLimit)}{stats.memReal ? "" : " (est.)"}</WinStatusField>
        </WinStatus>}
      >
        <WinTabs tabs={monitorTabs} value={tab} onChange={(next) => { setTab(next); setPicked(null); }} className="utw-tabs min-w-0 flex-1">
          {tab === "apps" && (
            <div className="flex h-full min-h-0 flex-col gap-2">
              <div className="flex min-h-0 flex-1">
                <WinDetails
                  label="Running programs"
                  rows={tasks}
                  rowKey={(row) => row.key}
                  selected={picked}
                  onSelect={setPicked}
                  onOpen={(key) => openApp(key as AppId)}
                  empty="No programs are running."
                  columns={[
                    { id: "task", label: "Task", cell: (row) => row.app && <Task id={row.app} /> },
                    { id: "status", label: "Status", width: 90, cell: () => "Running" },
                  ]}
                />
              </div>
              <div className="flex flex-none flex-wrap justify-end gap-1.5">
                <WinButton disabled={!selected?.app} onClick={() => selected?.app && closeApp(selected.app)}>End Task</WinButton>
                <WinButton disabled={!selected?.app} onClick={() => selected?.app && openApp(selected.app)}>Switch To</WinButton>
                <WinButton onClick={() => setDialog({ kind: "run" })}>New Task…</WinButton>
              </div>
            </div>
          )}
          {tab === "processes" && (
            <div className="flex h-full min-h-0 flex-col gap-2">
              <div className="flex min-h-0 flex-1">
                <WinDetails
                  label="Processes"
                  rows={rows}
                  rowKey={(row) => row.key}
                  selected={picked}
                  onSelect={setPicked}
                  columns={[
                    { id: "image", label: "Image Name", cell: (row) => row.name },
                    { id: "pid", label: "PID", width: 48, align: "right", cell: (row) => row.pid },
                    { id: "cpu", label: "CPU", width: 40, align: "right", cell: (row) => String(Math.round(row.cpu)).padStart(2, "0") },
                    { id: "time", label: "CPU Time", width: 70, align: "right", cell: (row) => cpuTime(row.seconds) },
                    { id: "mem", label: "Mem Usage", width: 80, align: "right", cell: (row) => kilobytes(row.mem) },
                  ]}
                />
              </div>
              <div className="flex flex-none flex-wrap items-center justify-between gap-1.5">
                <span>Totals are measured. The split between programs is estimated.</span>
                <WinButton disabled={!selected} onClick={() => selected && setDialog(selected.app ? { kind: "end", key: selected.key } : { kind: "system", name: selected.name })}>End Process</WinButton>
              </div>
            </div>
          )}
          {tab === "performance" && (
            <div className="utw-perf">
              <WinGroup label="CPU Usage"><Gauge share={cpu / 100} text={`${cpu} %`} /></WinGroup>
              <WinGroup label="CPU Usage History"><History values={stats.cpu} max={100} tick={stats.tick} label="Main thread load over the last minute" /></WinGroup>
              <WinGroup label="MEM Usage"><Gauge share={mem / stats.memLimit} text={kilobytes(mem).replace(" K", "K")} /></WinGroup>
              <WinGroup label="Memory Usage History"><History values={stats.mem} max={Math.max(...stats.mem, 1) * 1.5} tick={stats.tick} color="#ffff00" label="Memory in use over the last minute" /></WinGroup>
              <WinGroup label="Totals" className="utw-perf-wide">
                <dl className="utw-facts">
                  <dt>Handles (page elements)</dt><dd>{stats.nodes.toLocaleString("en-US")}</dd>
                  <dt>Threads (processor cores)</dt><dd>{navigator.hardwareConcurrency || "Unknown"}</dd>
                  <dt>Processes</dt><dd>{rows.length}</dd>
                </dl>
              </WinGroup>
              <WinGroup label={`Memory (K)${stats.memReal ? "" : ", estimated"}`} className="utw-perf-wide">
                <dl className="utw-facts">
                  <dt>In use</dt><dd>{Math.round(mem / 1024).toLocaleString("en-US")}</dd>
                  <dt>Limit</dt><dd>{Math.round(stats.memLimit / 1024).toLocaleString("en-US")}</dd>
                  <dt>Storage used</dt><dd>{estimate && estimate !== "unavailable" ? Math.round(estimate.usage / 1024).toLocaleString("en-US") : "Unknown"}</dd>
                </dl>
              </WinGroup>
              <p className="utw-perf-note">CPU is the share of time this page&apos;s main thread was busy. {stats.memReal ? "Memory is the real JavaScript heap of this page." : "This browser hides memory use, so it is estimated from the size of the page."}</p>
            </div>
          )}
        </WinTabs>
      </WinApp>
      {dialog?.kind === "end" && (
        <WinDialog
          title="Task Manager Warning" icon="warning" width={340} onClose={() => setDialog(null)}
          buttons={<><WinButton onClick={() => { end(dialog.key); setDialog(null); }}>Yes</WinButton><WinButton primary onClick={() => setDialog(null)}>No</WinButton></>}
        >
          <p ref={focusDialog}>WARNING: Terminating a process can cause undesired results, including loss of data that has not been saved.</p>
          <p className="mt-2">Are you sure you want to end {rows.find((row) => row.key === dialog.key)?.name}?</p>
        </WinDialog>
      )}
      {dialog?.kind === "system" && (
        <WinDialog title="Unable to Terminate Process" icon="warning" width={320} onClose={() => setDialog(null)} buttons={<WinButton primary onClick={() => setDialog(null)}>OK</WinButton>}>
          <p ref={focusDialog}>The operation could not be completed.</p>
          <p className="mt-2">{dialog.name} is a critical system process. The desktop needs it to keep running.</p>
        </WinDialog>
      )}
      {dialog?.kind === "run" && (
        <WinDialog
          title="Create New Task" width={330} onClose={() => setDialog(null)}
          buttons={<>
            <WinButton primary onClick={() => { setDialog(null); openApp(program); }}>OK</WinButton>
            <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
            <WinButton onClick={() => { setDialog(null); openApp("launchpad"); }}>Browse…</WinButton>
          </>}
        >
          <p className="mb-2">Choose a program and Windows will open it for you.</p>
          <label className="flex items-center gap-2">
            Open:
            <select ref={(element) => element?.focus()} className="min-w-0 flex-1" value={program} onChange={(event) => setProgram(event.target.value as AppId)}>
              {(Object.keys(APPS) as AppId[]).filter((id) => id !== "launchpad").sort((a, b) => winName(a).localeCompare(winName(b))).map((id) => <option key={id} value={id}>{winName(id)}</option>)}
            </select>
          </label>
        </WinDialog>
      )}
    </>
  );
}

/** A running program as Task Manager lists it: its icon and whatever its title bar says. */
function Task({ id }: { id: AppId }) {
  const Icon = APPS[id].Icon;
  const title = useLiveTitle(id);
  return <span className="flex items-center gap-1"><span className="size-4 flex-none"><Icon /></span>{title ?? winName(id)}</span>;
}

/** The little black box with a bar of green lights. */
function Gauge({ share, text }: { share: number; text: string }) {
  return (
    <div className="utw-gauge">
      <span className="utw-gauge-bar"><span style={{ height: `${Math.min(1, Math.max(0, share)) * 100}%` }} /></span>
      <span>{text}</span>
    </div>
  );
}

/** A scrolling line graph on the green grid. */
function History({ values, max, tick, color = "#00ff00", label }: { values: number[]; max: number; tick: number; color?: string; label: string }) {
  const points = values.map((value, i) => `${200 - (values.length - 1 - i) * 4},${100 - Math.min(1, value / max) * 96 - 2}`).join(" ");
  return (
    <svg role="img" aria-label={label} viewBox="0 0 200 100" preserveAspectRatio="none" className="utw-history">
      <rect width="200" height="100" fill="#000000" />
      <g stroke="#008040" strokeWidth="1" vectorEffect="non-scaling-stroke">
        {Array.from({ length: 5 }, (_, i) => <line key={`h${i}`} x1="0" x2="200" y1={i * 20 + 10} y2={i * 20 + 10} vectorEffect="non-scaling-stroke" />)}
        {Array.from({ length: 11 }, (_, i) => { const x = i * 20 - ((tick * 4) % 20); return <line key={`v${i}`} x1={x} x2={x} y1="0" y2="100" vectorEffect="non-scaling-stroke" />; })}
      </g>
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/* --- Disk: (C:) Properties, ScanDisk, Defrag ------------------------------- */

const diskTabs = [{ id: "general", label: "General" }, { id: "tools", label: "Tools" }] as const;
type DiskDialog = "cleanup" | "scan" | "defrag" | null;
const exact = (bytes: number) => `${Math.round(bytes).toLocaleString("en-US")} bytes`;

export function DiskTools() {
  const { closeApp } = useDesktopActions();
  const [estimate, refresh] = useStorageEstimate();
  const [prefs, setPrefs] = useDiskPrefs();
  const [tab, setTab] = useState<(typeof diskTabs)[number]["id"]>("general");
  const [label, setLabel] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DiskDialog>(null);
  const [opened] = useState(() => Date.now());
  useWindowTitle("diskutil", `${prefs.label || "Local Disk"} (C:) Properties`);
  const apply = () => {
    if (label !== null) setPrefs({ label: label.trim().toUpperCase() });
    setLabel(null);
  };
  const disk = estimate && estimate !== "unavailable" ? estimate : null;
  const checked = daysAgo(prefs.lastCheck, opened);
  const tidied = daysAgo(prefs.lastDefrag, opened);

  return (
    <>
      <WinApp face className="flex-col gap-2 p-[7px]">
        <WinTabs tabs={diskTabs} value={tab} onChange={setTab} className="utw-tabs min-w-0 flex-1">
          {tab === "general" ? (
            <div className="utw-drive">
              <div className="utw-drive-head">
                <span className="utw-drive-art" aria-hidden="true"><PixelIcon name="diskutil" /></span>
                <label htmlFor="drive-label">Label:</label>
                <input id="drive-label" maxLength={11} className="w-32 min-w-0 px-1" value={label ?? prefs.label} onChange={(event) => setLabel(event.target.value)} />
                <span>Type:</span><span>Local Disk</span>
                <span>File system:</span><span>Browser storage</span>
              </div>
              <span className="win-etch" />
              {disk ? <>
                <dl className="utw-space">
                  <dt><i style={{ background: "#0000ff" }} />Used space:</dt><dd>{exact(disk.usage)}</dd><dd>{bytesText(disk.usage)}</dd>
                  <dt><i style={{ background: "#ff00ff" }} />Free space:</dt><dd>{exact(disk.quota - disk.usage)}</dd><dd>{bytesText(disk.quota - disk.usage)}</dd>
                </dl>
                <span className="win-etch" />
                <dl className="utw-space"><dt><i />Capacity:</dt><dd>{exact(disk.quota)}</dd><dd>{bytesText(disk.quota)}</dd></dl>
                <div className="utw-pie-row">
                  <Pie share={disk.quota ? disk.usage / disk.quota : 0} />
                  <span>Drive C</span>
                  <WinButton onClick={() => setDialog("cleanup")}>Disk Cleanup…</WinButton>
                </div>
              </> : <p className="py-4">{estimate === null ? "Reading the drive…" : "This browser did not say how much space the site may use."}</p>}
            </div>
          ) : (
            <div className="grid content-start gap-3">
              <WinGroup label="Error-checking status">
                <div className="utw-tool">
                  <span aria-hidden="true"><PixelIcon name="diskutil" /></span>
                  <p>{checked ? `You last checked this drive for errors ${checked}.` : "Windows was unable to determine when you last checked this drive for errors."}</p>
                  <WinButton onClick={() => setDialog("scan")}>Check Now…</WinButton>
                </div>
              </WinGroup>
              <WinGroup label="Defragmentation status">
                <div className="utw-tool">
                  <span aria-hidden="true"><PixelIcon name="activity" /></span>
                  <p>{tidied ? `You last defragmented this drive ${tidied}.` : "Windows was unable to determine when you last defragmented this drive."}</p>
                  <WinButton onClick={() => setDialog("defrag")}>Defragment Now…</WinButton>
                </div>
              </WinGroup>
            </div>
          )}
        </WinTabs>
        <div className="flex flex-none justify-end gap-1.5">
          <WinButton primary onClick={() => { apply(); closeApp("diskutil"); }}>OK</WinButton>
          <WinButton onClick={() => closeApp("diskutil")}>Cancel</WinButton>
          <WinButton disabled={label === null || label.trim().toUpperCase() === prefs.label} onClick={apply}>Apply</WinButton>
        </div>
      </WinApp>
      {dialog === "cleanup" && <DiskCleanup onClose={() => { setDialog(null); refresh(); }} />}
      {dialog === "scan" && <ScanDisk disk={disk} onClose={() => setDialog(null)} onDone={() => setPrefs({ lastCheck: Date.now() })} />}
      {dialog === "defrag" && <Defrag onClose={() => setDialog(null)} onDone={() => setPrefs({ lastDefrag: Date.now() })} />}
    </>
  );
}

/** The tilted pie from the drive's General tab: blue for used, magenta for free. */
function Pie({ share }: { share: number }) {
  const rx = 62;
  const ry = 24;
  const depth = 9;
  // A sliver always shows, so a nearly empty drive still reads as a pie.
  const sweep = Math.max(0.03, Math.min(0.97, share)) * Math.PI * 2;
  const from = 0.35;
  const point = (angle: number, drop = 0) => `${Math.cos(angle) * rx} ${Math.sin(angle) * ry + drop}`;
  const slice = (a: number, b: number) => `M0 0L${point(a)}A${rx} ${ry} 0 ${b - a > Math.PI ? 1 : 0} 1 ${point(b)}Z`;
  // The rim only shows along the front half of the pie (angles 0 to 180 degrees).
  const rim = (a: number, b: number) => {
    const start = Math.max(a, 0);
    const end = Math.min(b, Math.PI);
    return end > start ? `M${point(start)}A${rx} ${ry} 0 0 1 ${point(end)}L${point(end, depth)}A${rx} ${ry} 0 0 0 ${point(start, depth)}Z` : "";
  };
  const to = from + sweep;
  return (
    <svg role="img" aria-label={`${(share * 100).toFixed(share < 0.01 ? 2 : 0)}% of the drive is used`} viewBox="-66 -28 132 66" className="utw-pie">
      <g stroke="#000000" strokeWidth="1" strokeLinejoin="round">
        <path d={`${rim(to, Math.PI * 2 + from)}${rim(to - Math.PI * 2, from)}`} fill="#800080" />
        <path d={`${rim(from, to)}${rim(from - Math.PI * 2, to - Math.PI * 2)}`} fill="#000080" />
        <path d={slice(to, Math.PI * 2 + from)} fill="#ff00ff" />
        <path d={slice(from, to)} fill="#0000ff" />
      </g>
    </svg>
  );
}

function DiskCleanup({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState(() => readSavedItems().filter((item) => !item.locked));
  const [chosen, setChosen] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  const gain = items.filter((item) => chosen.includes(item.key)).reduce((sum, item) => sum + item.bytes, 0);

  if (confirm) {
    return (
      <WinDialog
        title="Disk Cleanup for (C:)" icon="question" width={320} onClose={() => setConfirm(false)}
        buttons={<>
          <WinButton onClick={() => { eraseSavedItems(chosen); setItems(readSavedItems().filter((item) => !item.locked)); setChosen([]); setConfirm(false); }}>Yes</WinButton>
          <WinButton primary onClick={() => setConfirm(false)}>No</WinButton>
        </>}
      >
        <p ref={focusDialog}>Are you sure you want to delete {chosen.length === 1 ? "this item" : `these ${chosen.length} items`}?</p>
        <p className="mt-2">This removes what you saved on this site from your browser. It cannot be undone.</p>
      </WinDialog>
    );
  }
  return (
    <WinDialog
      title="Disk Cleanup for (C:)" width={360} onClose={onClose}
      buttons={<><WinButton primary disabled={chosen.length === 0} onClick={() => setConfirm(true)}>OK</WinButton><WinButton onClick={onClose}>Cancel</WinButton></>}
    >
      <p ref={focusDialog}>You can use Disk Cleanup to free up to {bytesText(items.reduce((sum, item) => sum + item.bytes, 0))} of space on (C:).</p>
      <p className="mt-2 mb-1">Files to delete:</p>
      <ul className="utw-cleanup win-sunken">
        {items.map((item) => (
          <li key={item.key}>
            <WinCheck checked={chosen.includes(item.key)} onChange={(event) => setChosen(event.target.checked ? [...chosen, item.key] : chosen.filter((key) => key !== item.key))} label={item.name} />
            <span>{bytesText(item.bytes)}</span>
          </li>
        ))}
        {items.length === 0 && <li className="utw-empty">Nothing is saved yet. Programs such as Notepad and Calendar keep their files here.</li>}
      </ul>
      <p className="mt-2">Total amount of disk space you gain: <b>{bytesText(gain)}</b></p>
      <WinGroup label="Description" className="mt-2"><p>These are the things you have saved on this site, kept in your own browser. Nothing here is stored anywhere else.</p></WinGroup>
    </WinDialog>
  );
}

/** ScanDisk: reads every saved item back and checks that it is not damaged. */
function ScanDisk({ disk, onClose, onDone }: { disk: Estimate | null; onClose: () => void; onDone: () => void }) {
  const [items] = useState(readSavedItems);
  const [step, setStep] = useState(0);
  const steps = ["Checking folders…", ...items.map((item) => `Checking ${item.name}…`), "Checking free space…"];
  const finished = step >= steps.length;
  const announce = useEffectEvent(onDone);
  useEffect(() => {
    if (finished) return announce();
    const id = window.setInterval(() => setStep((value) => value + 1), Math.max(90, 1400 / steps.length));
    return () => window.clearInterval(id);
  }, [finished, steps.length]);
  const damaged = items.filter((item: SavedItem) => !item.ok);
  const saved = items.reduce((sum, item) => sum + item.bytes, 0);

  return (
    <WinDialog title={finished ? "ScanDisk Results - (C:)" : "ScanDisk - (C:)"} width={340} onClose={onClose} buttons={<WinButton primary onClick={onClose}>{finished ? "Close" : "Cancel"}</WinButton>}>
      <span ref={focusDialog} />
      {finished ? <>
        <p>{damaged.length === 0 ? "ScanDisk did not find any errors on this drive." : `ScanDisk found ${damaged.length} damaged ${damaged.length === 1 ? "item" : "items"}: ${damaged.map((item) => item.name).join(", ")}. Use Disk Cleanup to remove them.`}</p>
        <ul className="utw-results">
          {disk && <li><span>{exact(disk.quota)}</span> total disk space</li>}
          <li><span>{exact(saved)}</span> in {items.length} saved {items.length === 1 ? "item" : "items"}</li>
          <li><span>{items.length - damaged.length}</span> {items.length - damaged.length === 1 ? "item" : "items"} read back without errors</li>
          {disk && <li><span>{exact(disk.quota - disk.usage)}</span> available on disk</li>}
        </ul>
      </> : <>
        <p role="status">{steps[step]}</p>
        <div className="mt-2"><Progress label="ScanDisk progress" value={step / steps.length} /></div>
      </>}
    </WinDialog>
  );
}

const DEFRAG = { cols: 46, rows: 13, cell: 8 };
const DEFRAG_COLORS = ["#ffffff", "#00a8a8", "#0000c0", "#ff0000", "#ffff00", "#ffffff"];
const defragLegend = [["Unoptimized data", 1], ["Optimized data", 2], ["Free space", 0], ["Being read", 3], ["Being written", 4], ["Cannot be moved", 5]] as const;

/** A scattered drive: 0 free, 1 unoptimized, 2 optimized, 3 being read, 4 being written, 5 fixed. */
function scatteredDrive() {
  const cells = new Uint8Array(DEFRAG.cols * DEFRAG.rows);
  let run = 0;
  let value = 1;
  for (let i = 0; i < cells.length; i += 1) {
    const wave = Math.sin(i * 12.9898) * 43758.5453;
    const chance = wave - Math.floor(wave);
    if (i < 9) cells[i] = 5;
    else if (chance > 0.985) cells[i] = 5;
    else {
      // Short runs of data and gaps, so the drive looks used rather than random.
      if (run <= 0) {
        value = chance < 0.56 ? 1 : 0;
        run = 1 + Math.floor(chance * 37) % 5;
      }
      cells[i] = value;
      run -= 1;
    }
  }
  return cells;
}

/** One beat of the defragmenter: finish the last moves, then start a few more. */
function defragStep(cells: Uint8Array) {
  const next = cells.map((cell) => (cell === 4 ? 2 : cell === 3 ? 0 : cell));
  let target = 0;
  let source = next.length - 1;
  for (let moves = 0; moves < 3; moves += 1) {
    while (target < next.length && (next[target] === 2 || next[target] === 5)) target += 1;
    if (target >= next.length) break;
    if (next[target] === 1) {
      next[target] = 2;
      continue;
    }
    while (source > target && next[source] !== 1) source -= 1;
    if (source <= target) break;
    next[source] = 3;
    next[target] = 4;
  }
  return next;
}

function Defrag({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [cells, setCells] = useState(scatteredDrive);
  const [paused, setPaused] = useState(false);
  const [legend, setLegend] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const data = cells.reduce((sum, cell) => sum + (cell >= 1 && cell <= 4 ? 1 : 0), 0);
  const tidy = cells.reduce((sum, cell) => sum + (cell === 2 ? 1 : 0), 0);
  const working = cells.some((cell) => cell === 1 || cell === 3 || cell === 4);
  const finished = !working;
  const announce = useEffectEvent(onDone);

  useEffect(() => {
    if (paused || finished) return;
    const id = window.setInterval(() => setCells(defragStep), 75);
    return () => window.clearInterval(id);
  }, [paused, finished]);
  useEffect(() => {
    if (finished) announce();
  }, [finished]);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const { cols, cell } = DEFRAG;
    context.fillStyle = "#808080";
    context.fillRect(0, 0, context.canvas.width, context.canvas.height);
    cells.forEach((value, i) => {
      const x = (i % cols) * cell;
      const y = Math.floor(i / cols) * (cell + 2);
      context.fillStyle = DEFRAG_COLORS[value];
      context.fillRect(x + 1, y + 1, cell - 1, cell + 1);
      if (value === 5) {
        context.fillStyle = "#ff0000";
        context.fillRect(x + cell - 3, y + 1, 3, 3);
      }
    });
  }, [cells]);

  return (
    <WinDialog
      title="Defragmenting Drive C" width={DEFRAG.cols * DEFRAG.cell + 42} onClose={onClose}
      buttons={<>
        <WinButton primary onClick={onClose}>{finished ? "Close" : "Stop"}</WinButton>
        {!finished && <WinButton onClick={() => setPaused(!paused)}>{paused ? "Resume" : "Pause"}</WinButton>}
        <WinButton onClick={() => setLegend(!legend)}>{legend ? "Hide Legend" : "Legend"}</WinButton>
      </>}
    >
      <span ref={focusDialog} />
      <canvas ref={canvas} role="img" aria-label="Map of the drive being tidied" width={DEFRAG.cols * DEFRAG.cell + 1} height={DEFRAG.rows * (DEFRAG.cell + 2) + 1} className="utw-defrag win-sunken" />
      <p role="status" className="mt-2">{finished ? "Defragmentation of drive C is complete." : paused ? "Paused." : "Defragmenting file system…"}</p>
      <div className="mt-1 flex items-center gap-2">
        <div className="min-w-0 flex-1"><Progress label="Defragmentation progress" value={data ? tidy / data : 1} /></div>
        <span className="w-24 flex-none">{Math.round((data ? tidy / data : 1) * 100)}% Complete</span>
      </div>
      {legend && (
        <ul className="utw-legend">
          {defragLegend.map(([name, value]) => <li key={name}><i data-fixed={value === 5 || undefined} style={{ background: DEFRAG_COLORS[value] }} />{name}</li>)}
        </ul>
      )}
      <p className="mt-2">This is a picture of tidying up. Your browser already keeps its storage in order for you.</p>
    </WinDialog>
  );
}

/* --- Font Book: the Fonts folder ------------------------------------------- */

const fontType = (font: FontInfo) => (font.raster ? "Raster" : "TrueType");
const fontSizes = [12, 18, 24, 36, 48, 60, 72];

export function Fonts() {
  const { openApp, isMobile } = useDesktopActions();
  const { prefs, set } = useFontPrefs();
  const [view, setView] = useState<"large" | "details">("large");
  const [picked, setPicked] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const selected = FONTS.find((font) => font.id === picked);
  const font = FONTS.find((item) => item.id === opened);
  const text = prefs.sample.trim() || PANGRAM;
  useWindowTitle("fontbook", font ? `${font.name} (${fontType(font)})` : "Fonts");

  const exit = useExitItem("fontbook", "&Close");
  const help = useHelpMenu("Fonts");
  const target = font ?? selected;
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&Open", disabled: !selected || Boolean(font), action: () => setOpened(picked) },
        { label: "&Print", disabled: !target, action: () => target && printSpecimen(target, text) },
        WIN_SEP,
        exit,
      ],
    },
    {
      label: "&View",
      items: [
        { label: "Lar&ge Icons", radio: true, checked: view === "large", disabled: Boolean(font), action: () => setView("large") },
        { label: "&Details", radio: true, checked: view === "details", disabled: Boolean(font), action: () => setView("details") },
        WIN_SEP,
        { label: "&Sample Text…", action: () => setEditing(prefs.sample) },
      ],
    },
    help,
  ];
  const icon = (item: FontInfo) => <Bitmap name={item.raster ? "raster" : "truetype"} />;

  return (
    <WinApp
      menus={menus}
      className={font ? "flex-col" : undefined}
      toolbar={!font && <>
        <WinToolbar label="Standard buttons">
          <WinTool text icon="up" label="Up" onClick={() => openApp("settings")} />
          <WinToolSep />
          <WinTool text icon="open" label="Open" disabled={!selected} onClick={() => setOpened(picked)} />
          <WinTool text icon="print" label="Print" disabled={!selected} onClick={() => selected && printSpecimen(selected, text)} />
          <WinToolSep />
          <WinTool text icon="largeIcons" label="Icons" pressed={view === "large"} onClick={() => setView("large")} />
          <WinTool text icon="details" label="Details" pressed={view === "details"} onClick={() => setView("details")} />
        </WinToolbar>
        <WinToolbar label="Address bar">
          <div className="win-address"><span>Address</span><span className="win-sunken"><span className="size-4 flex-none"><PixelIcon name="folder" /></span>C:\WINDOWS\FONTS</span></div>
        </WinToolbar>
      </>}
      status={!font && <WinStatus><WinStatusField grow>{selected ? `${selected.name}, ${selected.kind}. ${selected.by}.` : `${FONTS.length} font(s)`}</WinStatusField></WinStatus>}
    >
      {font ? <>
        <div className="utw-viewer-bar">
          <WinButton primary onClick={() => setOpened(null)}>Done</WinButton>
          <WinButton onClick={() => setEditing(prefs.sample)}>Sample Text…</WinButton>
          <WinButton className="ml-auto" onClick={() => printSpecimen(font, text)}>Print</WinButton>
        </div>
        <article className="utw-viewer" style={{ "--viewer-font": font.family } as CSSProperties}>
          <h2>{font.name} ({fontType(font)})</h2>
          <hr />
          <p className="utw-viewer-facts">
            Typeface name: {font.name}<br />
            File size: {font.kb ? `${font.kb} KB` : "Built into your device"}<br />
            Version: Version {font.version}<br />
            {font.by}
          </p>
          <hr />
          {ALPHABET.map((line) => <p key={line} className="utw-viewer-letters">{line}</p>)}
          <hr />
          {fontSizes.map((size) => (
            <p key={size} className="utw-viewer-line"><span>{size}</span><span style={{ fontSize: size }}>{text}</span></p>
          ))}
        </article>
      </> : view === "large" ? (
        <div role="listbox" aria-label="Fonts" className="win-icons min-w-0 flex-1 overflow-auto" onPointerDown={(event) => event.target === event.currentTarget && setPicked(null)}>
          {FONTS.map((item) => (
            <button
              key={item.id} type="button" role="option" aria-selected={item.id === picked} className="win-icon"
              onClick={() => (isMobile ? setOpened(item.id) : setPicked(item.id))}
              onFocus={() => setPicked(item.id)}
              onDoubleClick={() => setOpened(item.id)}
              onKeyDown={(event) => { if (event.key === "Enter") setOpened(item.id); }}
            >
              <span className="win-icon-art">{icon(item)}</span>
              <span>{item.name}</span>
            </button>
          ))}
        </div>
      ) : (
        <WinDetails
          label="Fonts"
          rows={FONTS}
          rowKey={(row) => row.id}
          selected={picked}
          onSelect={(id) => (isMobile ? setOpened(id) : setPicked(id))}
          onOpen={setOpened}
          columns={[
            { id: "name", label: "Font Name", cell: (row) => <span className="flex items-center gap-1"><span className="size-4 flex-none">{icon(row)}</span>{row.name} ({fontType(row)})</span> },
            { id: "file", label: "Filename", width: 110, cell: (row) => row.file },
            { id: "size", label: "Size", width: 56, align: "right", cell: (row) => (row.kb ? `${row.kb}K` : "") },
            { id: "kind", label: "Style", width: 86, cell: (row) => row.kind },
          ]}
        />
      )}
      {editing !== null && (
        <WinDialog
          title="Sample Text" width={320} onClose={() => setEditing(null)}
          buttons={<>
            <WinButton primary onClick={() => { set({ sample: editing }); setEditing(null); }}>OK</WinButton>
            <WinButton onClick={() => setEditing(null)}>Cancel</WinButton>
            <WinButton disabled={!editing} onClick={() => setEditing("")}>Default</WinButton>
          </>}
        >
          <label className="grid gap-1">
            Text to show in every font:
            <input
              ref={(input) => input?.focus()} className="px-1" maxLength={120} value={editing} placeholder={PANGRAM}
              onChange={(event) => setEditing(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") { set({ sample: editing }); setEditing(null); } }}
            />
          </label>
        </WinDialog>
      )}
    </WinApp>
  );
}
