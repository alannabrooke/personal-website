"use client";

/**
 * The Mac versions of the utility apps: Clock, Calculator, System Settings,
 * Activity Monitor, Disk Utility and Font Book. Shared logic is in ./utilities-data.ts
 * (the Windows versions use it too); styles are in src/styles/apps/utilities.css.
 */

import "@/styles/apps/utilities.css";
import {
  Activity, AlarmClock, ArrowDown, ArrowUp, Bell, CaseSensitive, Check, ChevronLeft, ChevronRight, CircleCheck, Clock as ClockIcon, Database,
  Delete, Eraser, Flower2, Globe, HardDrive, History, Info, LayoutGrid, List, Mail, Monitor, OctagonX, PanelBottom, Plus, Printer,
  RefreshCw, Search, Settings, Sigma, Star, Stethoscope, Timer, TriangleAlert, Type, X,
} from "lucide-react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { APPS } from "@/components/desktop/apps";
import { useDesktop, useDesktopActions } from "@/components/desktop/DesktopContext";
import { useWallpaper } from "@/components/desktop/labWallpaper";
import { useSwitchOs } from "@/components/desktop/os";
import { useTimeMachine } from "@/components/desktop/portrait/timeMachine";
import type { AppId } from "@/components/desktop/types";
import { profile } from "@/data/content";
import { cx } from "@/lib/cx";
import { useDesktopPreferences } from "./storage";
import {
  ALPHABET, CITIES, FONTS, FONT_KINDS, GLYPH_SET, MAP_SIZE, PANGRAM, TIMER_PRESETS, WALLPAPERS, WORLD_PATH,
  aheadText, bytesText, eraseSavedItems, groupDigits, lapTimes, listProcesses, mapPoint, nightStrips, printSpecimen, readSavedItems,
  stopwatchText, systemFacts, timeText, timerText, useBattery, useCalcKeyboard, useCalculator, useClock, useFontPrefs,
  useStorageEstimate, useSystemStats, zoneTime,
  type FontInfo, type FontKind, type Proc, type SavedItem,
} from "./utilities-data";

/* --- Shared pieces --------------------------------------------------------- */

function Frame({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("app-ref ut @container", className)}>{children}</div>;
}

/** The window's toolbar. Drag the window by it; it leaves room for the traffic lights. */
function Bar({ className, children }: { className?: string; children: ReactNode }) {
  return <div data-drag-region className={cx("app-ref-toolbar ut-bar", className)}>{children}</div>;
}

function Segmented<T extends string>({ label, options, value, onChange, className }: { label: string; options: readonly T[]; value: T; onChange: (value: T) => void; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cx("ut-seg", className)}>
      {options.map((option) => <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>{option}</button>)}
    </div>
  );
}

function SearchField({ value, onChange, label, className }: { value: string; onChange: (value: string) => void; label: string; className?: string }) {
  return (
    <label className={cx("ut-search", className)}>
      <Search aria-hidden="true" className="size-3.5" />
      <input type="search" aria-label={label} placeholder="Search" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <span className="ut-switch">
      <input type="checkbox" role="switch" aria-label={label} checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span aria-hidden="true" />
    </span>
  );
}

function IconButton({ label, children, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" title={label} aria-label={label} {...props} className={cx("ut-icon-button", className)}>{children}</button>;
}

// Puts the keyboard in a sheet as it opens, so Escape closes it.
const focusSheet = (node: HTMLElement | null) => node?.focus();

/** A sheet that drops over the window, as macOS does for confirmations. */
function Sheet({ title, icon, children, actions, onClose }: { title: string; icon?: ReactNode; children: ReactNode; actions: ReactNode; onClose: () => void }) {
  return (
    <div className="ut-sheet-layer" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <section ref={focusSheet} tabIndex={-1} role="dialog" aria-label={title} className="ut-sheet" onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } }}>
        {icon && <span className="ut-sheet-icon" aria-hidden="true">{icon}</span>}
        <h2>{title}</h2>
        <div className="ut-sheet-body">{children}</div>
        <footer>{actions}</footer>
      </section>
    </div>
  );
}

function PushButton({ tone, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "primary" | "danger" }) {
  return <button type="button" {...props} data-tone={tone} className={cx("ut-button", className)} />;
}

/** An area graph of recent samples, newest on the right. */
function Spark({ values, max, color, label }: { values: number[]; max: number; color: string; label: string }) {
  const points = values.map((value, i) => `${100 - (values.length - 1 - i) * (100 / 59)},${40 - Math.min(1, value / (max || 1)) * 38}`);
  return (
    <svg role="img" aria-label={label} viewBox="0 0 100 40" preserveAspectRatio="none" className="ut-spark">
      {points.length > 1 && <>
        <polygon points={`${points[0].split(",")[0]},40 ${points.join(" ")} 100,40`} fill={color} opacity="0.22" />
        <polyline points={points.join(" ")} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </>}
    </svg>
  );
}

/* --- Calculator ------------------------------------------------------------ */

type MacKey = { label: ReactNode; key: string; kind?: "op" | "fn" | "sci"; name?: string };
const basicKeys: MacKey[] = [
  { label: <Delete aria-hidden="true" className="size-[1.1em]" />, key: "Backspace", kind: "fn", name: "Delete" }, { label: "AC", key: "AC", kind: "fn", name: "All clear" },
  { label: "%", key: "%", kind: "fn", name: "Percent" }, { label: "÷", key: "÷", kind: "op", name: "Divide" },
  { label: "7", key: "7" }, { label: "8", key: "8" }, { label: "9", key: "9" }, { label: "×", key: "×", kind: "op", name: "Multiply" },
  { label: "4", key: "4" }, { label: "5", key: "5" }, { label: "6", key: "6" }, { label: "−", key: "−", kind: "op", name: "Subtract" },
  { label: "1", key: "1" }, { label: "2", key: "2" }, { label: "3", key: "3" }, { label: "+", key: "+", kind: "op", name: "Add" },
  { label: "+/−", key: "±", name: "Change sign" }, { label: "0", key: "0" }, { label: ".", key: ".", name: "Decimal point" }, { label: "=", key: "=", kind: "op", name: "Equals" },
];
const scienceKeys: MacKey[] = [
  ["sin", "sin", "Sine"], ["cos", "cos", "Cosine"], ["tan", "tan", "Tangent"], ["π", "π", "Pi"], ["e", "e", "Euler's number"],
  ["x²", "x²", "Square"], ["xʸ", "^", "x to the power y"], ["√x", "√", "Square root"], ["1/x", "1/x", "Reciprocal"], ["x!", "n!", "Factorial"], ["ln", "ln", "Natural logarithm"],
  ["log", "log", "Logarithm, base 10"], ["mc", "MC", "Memory clear"], ["m+", "M+", "Memory add"], ["m−", "M-", "Memory subtract"], ["mr", "MR", "Memory recall"], ["Rand", "Rand", "Random number"],
].map(([label, key, name]) => ({ label, key, name, kind: "sci" as const }));

export function Calculator() {
  const { state } = useDesktop();
  const { calc, prefs, press, enter, copy, paste, set } = useCalculator();
  const [tape, setTape] = useState(false);
  useCalcKeyboard(state.focused === "calculator", press, copy, paste);
  const shown = groupDigits(calc.value);
  const key = (item: MacKey) => (
    <button key={item.key} type="button" aria-label={item.name} title={item.name} data-kind={item.kind} data-on={item.key === calc.op && calc.fresh || undefined} className="calc-key" onClick={() => press(item.key)}>{item.label}</button>
  );

  return (
    <Frame className="calc">
      <Bar className="calc-bar">
        <span className="ml-auto flex gap-1">
          <IconButton label={tape ? "Hide history" : "Show history"} aria-pressed={tape} onClick={() => setTape(!tape)}><History className="size-4" /></IconButton>
          <IconButton label={prefs.scientific ? "Basic keys" : "Scientific keys"} aria-pressed={prefs.scientific} onClick={() => set({ scientific: !prefs.scientific })}><Sigma className="size-4" /></IconButton>
        </span>
      </Bar>
      <div className="calc-screen">
        <span className="calc-line">{calc.op && calc.left !== null ? `${groupDigits(String(calc.left))} ${calc.op}` : calc.memory ? "M" : " "}</span>
        <output aria-label="Display" aria-live="polite" title="Click to copy" onClick={copy} style={{ fontSize: `min(3.4rem, ${Math.min(1, 9 / shown.length) * 17}cqw)` }}>{shown}</output>
      </div>
      {tape ? (
        <section aria-label="History" className="calc-tape">
          {prefs.tape.length === 0 ? <p className="calc-tape-empty">Your calculations will be listed here.</p> : (
            <ol>
              {prefs.tape.map((line, i) => {
                const [sum, answer] = line.split(" = ");
                return <li key={`${i}-${line}`}><button type="button" title="Use this answer" onClick={() => { enter(Number(answer)); setTape(false); }}><span>{sum}</span><b>{groupDigits(answer)}</b></button></li>;
              })}
            </ol>
          )}
          <footer>
            <button type="button" disabled={prefs.tape.length === 0} onClick={() => set({ tape: [] })}>Clear</button>
            <button type="button" onClick={() => setTape(false)}>Done</button>
          </footer>
        </section>
      ) : <>
        {prefs.scientific && (
          <div className="calc-science">
            <button type="button" data-kind="sci" className="calc-key" aria-label={prefs.radians ? "Angles in radians. Switch to degrees" : "Angles in degrees. Switch to radians"} onClick={() => set({ radians: !prefs.radians })}>{prefs.radians ? "Rad" : "Deg"}</button>
            {scienceKeys.map(key)}
          </div>
        )}
        <div className="calc-keys">{basicKeys.map(key)}</div>
      </>}
    </Frame>
  );
}

/* --- Clock ----------------------------------------------------------------- */

const clockTabs = ["World Clock", "Alarms", "Stopwatch", "Timers"] as const;
type ClockTab = (typeof clockTabs)[number];
type ClockApi = ReturnType<typeof useClock>;

function Face({ hour, minute, second, night }: { hour: number; minute: number; second: number; night: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="-50 -50 100 100" className="clk-face" data-night={night}>
      <circle r="49" className="clk-face-dial" />
      {Array.from({ length: 12 }, (_, i) => {
        const angle = ((i + 1) * Math.PI) / 6;
        return <text key={i} x={Math.sin(angle) * 37} y={-Math.cos(angle) * 37 + 4} textAnchor="middle" className="clk-face-number">{i + 1}</text>;
      })}
      <line y2="-23" className="clk-face-hand" strokeWidth="3.4" transform={`rotate(${hour * 30 + minute / 2})`} />
      <line y2="-35" className="clk-face-hand" strokeWidth="2.4" transform={`rotate(${minute * 6})`} />
      <line y1="8" y2="-40" stroke="#ff9f0a" strokeWidth="1" transform={`rotate(${second * 6})`} />
      <circle r="2.2" fill="#ff9f0a" />
    </svg>
  );
}

export function ClockApp() {
  const [tab, setTab] = useState<ClockTab>("World Clock");
  const clock = useClock(tab === "Stopwatch");
  const [adding, setAdding] = useState(false);
  const alarm = clock.ringing[0];
  const canAdd = tab === "World Clock" || tab === "Alarms";

  return (
    <Frame className="clk">
      <Bar className="clk-bar">
        <Segmented label="Clock sections" options={clockTabs} value={tab} onChange={(next) => { setTab(next); setAdding(false); }} className="mx-auto" />
        <IconButton label={tab === "Alarms" ? "Add alarm" : "Add city"} aria-pressed={adding} className={cx(!canAdd && "invisible")} onClick={() => setAdding(!adding)}><Plus className="size-4" /></IconButton>
      </Bar>
      {alarm && (
        <div role="alert" className="clk-banner">
          <Bell aria-hidden="true" className="size-4" />
          <span><b>{alarm.label || "Alarm"}</b> {timeText(Number(alarm.time.slice(0, 2)), Number(alarm.time.slice(3)))}</span>
          <button type="button" onClick={() => clock.dismissAlarm(alarm.id)}>Stop</button>
        </div>
      )}
      {clock.timer.state === "done" && tab !== "Timers" && (
        <div role="alert" className="clk-banner">
          <Timer aria-hidden="true" className="size-4" /><span><b>Timer</b> Time is up</span>
          <button type="button" onClick={clock.cancelTimer}>Dismiss</button>
        </div>
      )}
      <div className="clk-body">
        {tab === "World Clock" ? <WorldClock clock={clock} adding={adding} close={() => setAdding(false)} />
          : tab === "Alarms" ? <Alarms clock={clock} adding={adding} close={() => setAdding(false)} />
          : tab === "Stopwatch" ? <Stopwatch clock={clock} />
          : <Timers clock={clock} />}
      </div>
    </Frame>
  );
}

function WorldClock({ clock, adding, close }: { clock: ClockApi; adding: boolean; close: () => void }) {
  const [query, setQuery] = useState("");
  const spare = CITIES.filter((city) => !clock.cities.includes(city) && city.name.toLowerCase().includes(query.trim().toLowerCase()));
  const cards = [{ id: "local", name: "Local Time", zone: undefined as string | undefined }, ...clock.cities];
  return <>
    {adding && (
      <div className="clk-pop">
        <SearchField label="Search cities" value={query} onChange={setQuery} />
        <ul>
          {spare.map((city) => <li key={city.id}><button type="button" onClick={() => { clock.addCity(city.id); close(); setQuery(""); }}>{city.name}<span>{timeText(zoneTime(clock.now, city.zone).hour, zoneTime(clock.now, city.zone).minute)}</span></button></li>)}
          {spare.length === 0 && <li className="clk-pop-empty">No more cities to add.</li>}
        </ul>
      </div>
    )}
    <svg role="img" aria-label="World map showing where it is night" viewBox={`0 0 ${MAP_SIZE.w} ${MAP_SIZE.h}`} className="clk-map">
      <path d={WORLD_PATH} fill="#6e6e73" />
      {nightStrips(clock.now).map((strip) => <rect key={strip.x} x={strip.x} width={strip.w} height={MAP_SIZE.h} fill="#000000" opacity="0.5" />)}
      {clock.cities.map((city) => {
        const point = mapPoint(city.lon, city.lat);
        return <g key={city.id}><circle cx={point.x} cy={point.y} r="3.2" fill="#ff9f0a" stroke="#1c1c1e" strokeWidth="1" /><text x={point.x} y={point.y - 6} textAnchor="middle" className="clk-map-label">{city.name}</text></g>;
      })}
    </svg>
    <ul className="clk-cities">
      {cards.map((city) => {
        const time = zoneTime(clock.now, city.zone);
        return (
          <li key={city.id}>
            <Face {...time} />
            <h2>{city.name}</h2>
            <p>{city.zone ? `${time.day}, ${time.ahead ? aheadText(time.ahead) : "same time"}` : "Your own clock"}</p>
            <output>{timeText(time.hour, time.minute)}</output>
            {city.zone && <button type="button" aria-label={`Remove ${city.name}`} title="Remove" onClick={() => clock.removeCity(city.id)}><X className="size-3" /></button>}
          </li>
        );
      })}
    </ul>
    {clock.cities.length === 0 && <p className="clk-note">Press + to add a city.</p>}
  </>;
}

function Alarms({ clock, adding, close }: { clock: ClockApi; adding: boolean; close: () => void }) {
  const [time, setTime] = useState("08:00");
  const [label, setLabel] = useState("");
  return <>
    {adding && (
      <form className="clk-form" onSubmit={(event) => { event.preventDefault(); if (time) { clock.addAlarm(time, label.trim()); setLabel(""); close(); } }}>
        <input aria-label="Alarm time" type="time" required value={time} onChange={(event) => setTime(event.target.value)} />
        <input aria-label="Alarm label" placeholder="Label" maxLength={40} value={label} onChange={(event) => setLabel(event.target.value)} />
        <PushButton type="submit" tone="primary">Add</PushButton>
        <PushButton onClick={close}>Cancel</PushButton>
      </form>
    )}
    <ul className="clk-alarms">
      {clock.alarms.map((alarm) => {
        const [clockTime, half] = timeText(Number(alarm.time.slice(0, 2)), Number(alarm.time.slice(3))).split(" ");
        return (
          <li key={alarm.id} data-off={!alarm.on || undefined}>
            <div><output>{clockTime}<small>{half}</small></output><p>{alarm.label || "Alarm"}</p></div>
            <Switch label={`${alarm.label || "Alarm"} at ${clockTime} ${half}`} checked={alarm.on} onChange={() => clock.toggleAlarm(alarm.id)} />
            <button type="button" aria-label={`Delete alarm ${alarm.label || alarm.time}`} title="Delete" onClick={() => clock.removeAlarm(alarm.id)}><X className="size-3" /></button>
          </li>
        );
      })}
    </ul>
    {clock.alarms.length === 0 && !adding && <div className="clk-empty"><AlarmClock aria-hidden="true" className="size-9" /><p>No Alarms</p><span>Press + to set one.</span></div>}
    <p className="clk-note">Alarms ring while this page is open.</p>
  </>;
}

function Stopwatch({ clock }: { clock: ClockApi }) {
  const { stopwatch } = clock;
  const laps = lapTimes(stopwatch.laps);
  const current = stopwatch.elapsed - (stopwatch.laps.at(-1) ?? 0);
  return <>
    <output aria-label="Stopwatch" className="clk-digits">{stopwatchText(stopwatch.elapsed)}</output>
    <div className="clk-rounds">
      {stopwatch.running
        ? <button type="button" onClick={clock.lapStopwatch}>Lap</button>
        : <button type="button" disabled={stopwatch.elapsed === 0} onClick={clock.resetStopwatch}>Reset</button>}
      <button type="button" data-tone={stopwatch.running ? "stop" : "go"} onClick={clock.toggleStopwatch}>{stopwatch.running ? "Stop" : "Start"}</button>
    </div>
    <ol className="clk-laps">
      {stopwatch.elapsed > 0 && <li><span>Lap {laps.length + 1}</span><span>{stopwatchText(current)}</span></li>}
      {laps.map((lap) => <li key={lap.lap} data-mark={lap.best ? "best" : lap.worst ? "worst" : undefined}><span>Lap {lap.lap}</span><span>{stopwatchText(lap.time)}</span></li>)}
    </ol>
  </>;
}

function Timers({ clock }: { clock: ClockApi }) {
  const { timer } = clock;
  const idle = timer.state === "idle";
  const parts = [Math.floor(timer.seconds / 3600), Math.floor(timer.seconds / 60) % 60, timer.seconds % 60];
  const setPart = (index: number, value: number) => {
    const next = parts.map((part, i) => (i === index ? Math.max(0, value || 0) : part));
    clock.setTimer(next[0] * 3600 + next[1] * 60 + next[2]);
  };
  return <>
    <div className="clk-ring" data-state={timer.state}>
      <svg aria-hidden="true" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="46" />
        <circle cx="50" cy="50" r="46" pathLength="100" strokeDasharray={`${(idle ? 1 : timer.share) * 100} 100`} />
      </svg>
      <div>
        <output aria-label="Time left">{timer.state === "done" ? "Done" : timerText(timer.left)}</output>
        {timer.state === "running" && timer.ends && <span><Bell aria-hidden="true" className="size-3" />{new Date(timer.ends).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>}
        {timer.state === "paused" && <span>Paused</span>}
      </div>
    </div>
    {idle && <>
      <div className="clk-set">
        {["hr", "min", "sec"].map((name, i) => (
          <label key={name}><input type="number" min={0} max={i === 0 ? 23 : 59} value={parts[i]} onChange={(event) => setPart(i, Number(event.target.value))} />{name}</label>
        ))}
      </div>
      <div className="clk-presets">
        {TIMER_PRESETS.map((seconds) => <button key={seconds} type="button" aria-pressed={timer.seconds === seconds} onClick={() => clock.setTimer(seconds)}>{seconds >= 3600 ? "1 hr" : `${seconds / 60} min`}</button>)}
      </div>
    </>}
    <div className="clk-rounds">
      <button type="button" disabled={idle} onClick={clock.cancelTimer}>Cancel</button>
      {timer.state === "running"
        ? <button type="button" data-tone="pause" onClick={clock.pauseTimer}>Pause</button>
        : timer.state === "done"
          ? <button type="button" data-tone="go" onClick={clock.cancelTimer}>OK</button>
          : <button type="button" data-tone="go" onClick={clock.startTimer}>{timer.state === "paused" ? "Resume" : "Start"}</button>}
    </div>
  </>;
}

/* --- System Settings ------------------------------------------------------- */

const sections = [
  { id: "general", name: "General", color: "#8e8e93", icon: Settings, words: "about name storage fonts date time software contact" },
  { id: "wallpaper", name: "Wallpaper", color: "#32ade6", icon: Flower2, words: "picture background desktop photo" },
  { id: "dock", name: "Desktop & Dock", color: "#1c1c1e", icon: PanelBottom, words: "magnification windows 98 switch style" },
  { id: "displays", name: "Displays", color: "#007aff", icon: Monitor, words: "resolution screen retina appearance dark motion" },
  { id: "region", name: "Language & Region", color: "#007aff", icon: Globe, words: "time zone date number format locale" },
] as const;
type SectionId = (typeof sections)[number]["id"];

function Group({ title, note, children }: { title?: string; note?: string; children: ReactNode }) {
  return (
    <section className="set-group">
      {title && <h3>{title}</h3>}
      <div>{children}</div>
      {note && <p>{note}</p>}
    </section>
  );
}

function Row({ label, detail, children }: { label: ReactNode; detail?: string; children?: ReactNode }) {
  return <div className="set-row"><span>{label}{detail && <small>{detail}</small>}</span>{children}</div>;
}

function LinkRow({ icon, color, label, onClick }: { icon: ReactNode; color: string; label: string; onClick: () => void }) {
  return (
    <button type="button" className="set-row set-link" onClick={onClick}>
      <span className="set-tile" style={{ background: color }} aria-hidden="true">{icon}</span>
      <span>{label}</span>
      <ChevronRight aria-hidden="true" className="size-4" />
    </button>
  );
}

export function SystemSettings() {
  const { openApp } = useDesktopActions();
  const [prefs, setPrefs] = useDesktopPreferences();
  const switchOs = useSwitchOs();
  const [section, setSection] = useState<SectionId>("wallpaper");
  const [detail, setDetail] = useState(false);
  const [query, setQuery] = useState("");
  const facts = systemFacts();
  const needle = query.trim().toLowerCase();
  const found = sections.filter((item) => !needle || `${item.name} ${item.words}`.toLowerCase().includes(needle));
  const current = sections.find((item) => item.id === section) ?? sections[0];
  // A gradient made in the Lab joins the choices once one exists.
  const { wallpaper, lab } = useWallpaper();
  const papers = [...WALLPAPERS, ...(lab ? [{ id: "lab" as const, name: "Lab Gradient", src: lab }] : [])];
  const picture = papers.find((item) => item.id === wallpaper) ?? papers[0];
  const [timeMachine, setTimeMachine] = useTimeMachine();
  const go = (id: SectionId) => { setSection(id); setDetail(true); };
  const today = new Date();

  return (
    <Frame className="set" >
      <div className="set-layout" data-detail={detail || undefined}>
        <aside aria-label="Settings sections" className="set-side">
          <div data-drag-region className="set-side-top" />
          <form onSubmit={(event) => { event.preventDefault(); if (found[0]) go(found[0].id); }}><SearchField label="Search settings" value={query} onChange={setQuery} /></form>
          <button type="button" className="set-user" onClick={() => go("general")}>
            <span aria-hidden="true">{profile.initials}</span>
            <span><b>{profile.name}</b><small>{profile.title}</small></span>
          </button>
          <nav>
            {found.map((item) => (
              <button key={item.id} type="button" aria-pressed={item.id === section} onClick={() => go(item.id)}>
                <span className="set-tile" style={{ background: item.color }} aria-hidden="true"><item.icon className="size-3.5" /></span>
                {item.name}
              </button>
            ))}
            {found.length === 0 && <p>No results for “{query.trim()}”</p>}
          </nav>
        </aside>
        <section className="set-main" aria-label={current.name}>
          <header data-drag-region className="set-head">
            <button type="button" className="set-back" onClick={() => setDetail(false)}><ChevronLeft aria-hidden="true" className="size-4" />Settings</button>
            <h2>{current.name}</h2>
          </header>
          <div className="set-scroll">
            {section === "general" && <>
              <div className="set-about">
                <span aria-hidden="true">{profile.initials}</span>
                <h3>{profile.name}</h3>
                <p>{profile.tagline}</p>
              </div>
              <Group title="About">
                <Row label="Name">{profile.name}</Row>
                <Row label="Role">{profile.title}</Row>
                <Row label="Location">{profile.location}</Row>
                <Row label="Viewing with">{facts.browser} on {facts.system}</Row>
              </Group>
              <Group>
                <LinkRow icon={<HardDrive className="size-3.5" />} color="#8e8e93" label="Storage" onClick={() => openApp("diskutil")} />
                <LinkRow icon={<ClockIcon className="size-3.5" />} color="#007aff" label="Date & Time" onClick={() => openApp("clock")} />
                <LinkRow icon={<CaseSensitive className="size-3.5" />} color="#636366" label="Fonts" onClick={() => openApp("fontbook")} />
                <LinkRow icon={<Activity className="size-3.5" />} color="#34c759" label="Activity Monitor" onClick={() => openApp("activity")} />
              </Group>
              <Group>
                <LinkRow icon={<Info className="size-3.5" />} color="#8e8e93" label="About This Site" onClick={() => openApp("about")} />
                <LinkRow icon={<Mail className="size-3.5" />} color="#007aff" label="Contact Alanna" onClick={() => openApp("mail")} />
              </Group>
            </>}
            {section === "wallpaper" && <>
              <div className="set-preview">
                <span style={{ backgroundImage: `url(${picture.src})` }} aria-hidden="true" />
                <div><b>{picture.name}</b><small>Shows on the desktop and the lock screen.</small></div>
              </div>
              <Group title="Pictures">
                <div className="set-papers">
                  {papers.map((item) => (
                    <button key={item.id} type="button" aria-pressed={wallpaper === item.id} onClick={() => setPrefs((value) => ({ ...value, wallpaper: item.id }))}>
                      <span style={{ backgroundImage: `url(${item.src})` }} aria-hidden="true" />
                      {item.name}
                    </button>
                  ))}
                </div>
              </Group>
              <Group title="Time Machine" note="For the portrait wallpaper. Also in the menu bar, and in the menu a right click on the desktop opens.">
                <Row label="Look beneath the portrait" detail="Move the pointer over the portrait and a childhood photo shows through.">
                  <Switch label="Time Machine" checked={timeMachine} onChange={setTimeMachine} />
                </Row>
              </Group>
              <Group note={lab ? undefined : "Set as desktop wallpaper, in Mesh Gradient, adds your own picture to this list."}>
                <LinkRow icon={<Flower2 className="size-3.5" />} color="#8f6bf0" label="Make a wallpaper in the Lab" onClick={() => openApp("lab-gradient")} />
              </Group>
            </>}
            {section === "dock" && <>
              <Group title="Dock">
                <Row label="Magnification" detail="Icons grow as the pointer passes over them.">
                  <Switch label="Dock magnification" checked={prefs.magnification} onChange={(magnification) => setPrefs((value) => ({ ...value, magnification }))} />
                </Row>
              </Group>
              <Group title="Desktop" note="Your notes, events and other saved things come with you.">
                <Row label="Desktop style" detail="Swap the whole desktop for a Windows 98 one.">
                  <PushButton onClick={(event) => switchOs(event.currentTarget)}>Switch to Windows 98</PushButton>
                </Row>
              </Group>
            </>}
            {section === "displays" && (
              <Group note="Reported by your browser. These cannot be changed here.">
                <Row label="Resolution">{facts.screen}</Row>
                <Row label="Browser window">{facts.window}</Row>
                <Row label="Pixel density">{facts.ratio >= 2 ? `Retina (${facts.ratio}x)` : `Standard (${facts.ratio}x)`}</Row>
                <Row label="Colour">{facts.depth}-bit</Row>
                <Row label="Appearance">{facts.dark ? "Dark" : "Light"}</Row>
                <Row label="Reduce motion">{facts.reducedMotion ? "On" : "Off"}</Row>
              </Group>
            )}
            {section === "region" && <>
              <Group note="Taken from your browser's own settings.">
                <Row label="Language">{facts.language}</Row>
                <Row label="Time zone">{facts.zone.replace(/_/g, " ")}</Row>
                <Row label="Dates">{today.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</Row>
                <Row label="Numbers">{(1234567.89).toLocaleString()}</Row>
              </Group>
              <Group><LinkRow icon={<ClockIcon className="size-3.5" />} color="#007aff" label="Open Clock" onClick={() => openApp("clock")} /></Group>
            </>}
          </div>
        </section>
      </div>
    </Frame>
  );
}

/* --- Activity Monitor ------------------------------------------------------ */

const monitorTabs = ["CPU", "Memory", "Energy", "Disk", "Network"] as const;
type MonitorTab = (typeof monitorTabs)[number];
const MAC_SYSTEM = ["kernel_task", "WindowServer", "Dock", "Web Content"] as const;
type MacProc = Proc & { saved: number; received: number };
type Column = { id: string; label: string; value: (row: MacProc) => number | string; show?: (row: MacProc) => string };
const duration = (seconds: number) => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(2).padStart(5, "0")}`;
const nameColumn: Column = { id: "name", label: "Process Name", value: (row) => row.name.toLowerCase(), show: (row) => row.name };
const pidColumn: Column = { id: "pid", label: "PID", value: (row) => row.pid };
const threadsColumn: Column = { id: "threads", label: "Threads", value: (row) => row.threads };
const columns: Record<MonitorTab, Column[]> = {
  CPU: [nameColumn, { id: "cpu", label: "% CPU", value: (row) => row.cpu, show: (row) => row.cpu.toFixed(1) }, { id: "time", label: "CPU Time", value: (row) => row.seconds, show: (row) => duration(row.seconds) }, threadsColumn, pidColumn],
  Memory: [nameColumn, { id: "mem", label: "Memory", value: (row) => row.mem, show: (row) => bytesText(row.mem) }, threadsColumn, pidColumn],
  Energy: [nameColumn, { id: "energy", label: "Energy Impact", value: (row) => row.cpu * 1.4, show: (row) => (row.cpu * 1.4).toFixed(1) }, { id: "nap", label: "App Nap", value: (row) => (row.minimized ? "Yes" : "No") }, pidColumn],
  Disk: [nameColumn, { id: "saved", label: "Bytes Written", value: (row) => row.saved, show: (row) => bytesText(row.saved) }, pidColumn],
  Network: [nameColumn, { id: "received", label: "Rcvd Bytes", value: (row) => row.received, show: (row) => bytesText(row.received) }, pidColumn],
};
// Trash and About share the Finder's name, so their window titles tell them apart.
const macName = (id: AppId) => (id === "trash" || id === "about" || id === "linkedin" ? APPS[id].title : APPS[id].name);
const savedKey = (id: AppId) => (id === "notes" ? "portfolio.personal-notes.v1" : `portfolio-library:${id}`);

export function ActivityMonitor() {
  const desktop = useDesktop();
  const { openApp, closeApp } = desktop;
  const stats = useSystemStats();
  const battery = useBattery();
  const [estimate] = useStorageEstimate();
  const [saved] = useState(readSavedItems);
  const [tab, setTab] = useState<MonitorTab>("CPU");
  const [sort, setSort] = useState<{ id: string; down: boolean }>({ id: "cpu", down: true });
  const [picked, setPicked] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState<"quit" | "info" | null>(null);

  const savedTotal = saved.reduce((sum, item) => sum + item.bytes, 0);
  const rows: MacProc[] = listProcesses(desktop.state, stats, macName, MAC_SYSTEM).map((row) => ({
    ...row,
    saved: row.app ? saved.find((item) => item.key === savedKey(row.app as AppId))?.bytes ?? 0 : 0,
    // The page itself did all the downloading, so it is counted against the web content process.
    received: row.name === "Web Content" ? stats.transferred : 0,
  }));
  const shownColumns = columns[tab];
  const sorter = shownColumns.find((column) => column.id === sort.id) ?? shownColumns[1];
  const needle = query.trim().toLowerCase();
  const list = rows.filter((row) => row.name.toLowerCase().includes(needle)).sort((a, b) => {
    const [x, y] = [sorter.value(a), sorter.value(b)];
    const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
    return sort.down ? -order : order;
  });
  const selected = rows.find((row) => row.key === picked);
  const cpu = stats.cpu.at(-1) ?? 0;
  const mem = stats.mem.at(-1) ?? 0;
  const disk = estimate && estimate !== "unavailable" ? estimate : null;
  const pickTab = (next: MonitorTab) => { setTab(next); setSort({ id: columns[next][1].id, down: true }); };

  return (
    <Frame className="am">
      <Bar>
        <span className="am-title"><b>Activity Monitor</b><small>All Processes</small></span>
        <IconButton label="Quit the selected process" disabled={!selected} onClick={() => setSheet("quit")}><OctagonX className="size-4" /></IconButton>
        <IconButton label="Show information about the selected process" disabled={!selected} onClick={() => setSheet("info")}><Info className="size-4" /></IconButton>
        <Segmented label="Resource" options={monitorTabs} value={tab} onChange={pickTab} className="mx-auto" />
        <SearchField label="Search processes" value={query} onChange={setQuery} className="am-search" />
      </Bar>
      <div className="am-table">
        <table aria-label={`Processes by ${tab}`}>
          <thead>
            <tr>
              {shownColumns.map((column) => (
                <th key={column.id} scope="col" aria-sort={sort.id === column.id ? (sort.down ? "descending" : "ascending") : undefined}>
                  <button type="button" onClick={() => setSort({ id: column.id, down: sort.id === column.id ? !sort.down : column.id !== "name" })}>
                    {column.label}
                    {sort.id === column.id && (sort.down ? <ArrowDown aria-hidden="true" className="size-3" /> : <ArrowUp aria-hidden="true" className="size-3" />)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.map((row) => (
              <tr
                key={row.key} tabIndex={0} aria-selected={row.key === picked}
                onClick={() => setPicked(row.key)}
                onDoubleClick={() => row.app && openApp(row.app)}
                onKeyDown={(event) => { if (event.key === "Enter" && row.app) openApp(row.app); }}
              >
                {shownColumns.map((column, i) => (
                  <td key={column.id}>
                    {i === 0 ? <span className="am-name"><span aria-hidden="true">{row.app ? <ProcIcon id={row.app} /> : <i />}</span>{row.name}</span> : column.show ? column.show(row) : column.value(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p className="am-empty">No processes match “{query.trim()}”</p>}
      </div>
      <footer className="am-foot">
        {tab === "CPU" && <>
          <dl><dt>Main thread</dt><dd className="am-red">{cpu.toFixed(2)}%</dd><dt>Idle</dt><dd>{(100 - cpu).toFixed(2)}%</dd><dt>Cores</dt><dd>{navigator.hardwareConcurrency || "Unknown"}</dd></dl>
          <figure><figcaption>CPU LOAD</figcaption><Spark label="Main thread load over the last minute" values={stats.cpu} max={100} color="#007aff" /></figure>
          <dl><dt>Threads</dt><dd>{rows.reduce((sum, row) => sum + row.threads, 0)}</dd><dt>Processes</dt><dd>{rows.length}</dd><dt>Page elements</dt><dd>{stats.nodes.toLocaleString("en-US")}</dd></dl>
        </>}
        {tab === "Memory" && <>
          <figure><figcaption>MEMORY PRESSURE</figcaption><Spark label="Memory in use over the last minute" values={stats.mem} max={Math.max(...stats.mem, 1) * 1.6} color="#34c759" /></figure>
          <dl><dt>Memory Used</dt><dd>{bytesText(mem)}</dd><dt>Available</dt><dd>{bytesText(stats.memLimit)}</dd><dt>Source</dt><dd>{stats.memReal ? "Measured" : "Estimated"}</dd></dl>
          <dl><dt>App Memory</dt><dd>{bytesText(rows.filter((row) => row.app).reduce((sum, row) => sum + row.mem, 0))}</dd><dt>System</dt><dd>{bytesText(rows.filter((row) => !row.app).reduce((sum, row) => sum + row.mem, 0))}</dd><dt>Page elements</dt><dd>{stats.nodes.toLocaleString("en-US")}</dd></dl>
        </>}
        {tab === "Energy" && <>
          <figure><figcaption>ENERGY IMPACT</figcaption><Spark label="Energy impact over the last minute" values={stats.cpu} max={100} color="#ff9500" /></figure>
          <dl>
            <dt>Battery</dt><dd>{battery && battery !== "unavailable" ? `${Math.round(battery.level * 100)}%` : battery === null ? "Reading" : "Not shared"}</dd>
            <dt>Power</dt><dd>{battery && battery !== "unavailable" ? (battery.charging ? "Plugged in" : "On battery") : "Unknown"}</dd>
            <dt>Napping apps</dt><dd>{rows.filter((row) => row.minimized).length}</dd>
          </dl>
        </>}
        {tab === "Disk" && <>
          <dl><dt>Saved by apps</dt><dd>{bytesText(savedTotal)}</dd><dt>Saved items</dt><dd>{saved.length}</dd></dl>
          <dl><dt>Site storage used</dt><dd>{disk ? bytesText(disk.usage) : "Unknown"}</dd><dt>Available</dt><dd>{disk ? bytesText(disk.quota - disk.usage) : "Unknown"}</dd></dl>
          <dl><dt>Open Disk Utility</dt><dd><button type="button" className="am-link" onClick={() => openApp("diskutil")}>Show</button></dd></dl>
        </>}
        {tab === "Network" && <>
          <dl><dt>Requests</dt><dd>{stats.requests}</dd><dt>Data received</dt><dd>{bytesText(stats.transferred)}</dd></dl>
          <dl><dt>Status</dt><dd>{navigator.onLine ? "Online" : "Offline"}</dd><dt>Connection</dt><dd>{connectionText()}</dd></dl>
        </>}
      </footer>
      {sheet === "quit" && selected && (selected.app ? (
        <Sheet
          title={`Are you sure you want to quit “${selected.name}”?`} icon={<TriangleAlert className="size-7" />} onClose={() => setSheet(null)}
          actions={<><PushButton onClick={() => setSheet(null)}>Cancel</PushButton><PushButton tone="primary" onClick={() => { closeApp(selected.app as AppId); setSheet(null); setPicked(null); }}>Quit</PushButton></>}
        >Its window will close. Anything it saved stays saved.</Sheet>
      ) : (
        <Sheet title={`“${selected.name}” can’t be quit`} icon={<TriangleAlert className="size-7" />} onClose={() => setSheet(null)} actions={<PushButton tone="primary" onClick={() => setSheet(null)}>OK</PushButton>}>
          The desktop needs it to keep running.
        </Sheet>
      ))}
      {sheet === "info" && selected && (
        <Sheet title={selected.name} onClose={() => setSheet(null)} actions={<>{selected.app && <PushButton onClick={() => { openApp(selected.app as AppId); setSheet(null); }}>Show Window</PushButton>}<PushButton tone="primary" onClick={() => setSheet(null)}>Done</PushButton></>}>
          <dl className="am-info">
            <dt>Process ID</dt><dd>{selected.pid}</dd>
            <dt>Kind</dt><dd>{selected.app ? "App window" : "Part of the desktop"}</dd>
            <dt>State</dt><dd>{selected.minimized ? "Minimized (napping)" : selected.focused ? "Frontmost" : "Running"}</dd>
            <dt>% CPU</dt><dd>{selected.cpu.toFixed(1)}</dd>
            <dt>Memory</dt><dd>{bytesText(selected.mem)}</dd>
            <dt>Threads</dt><dd>{selected.threads}</dd>
          </dl>
          <p>Totals are measured from this page. The split between processes is an estimate.</p>
        </Sheet>
      )}
    </Frame>
  );
}

function connectionText() {
  const link = systemFacts().connection;
  if (!link?.effectiveType) return "Not shared";
  return `${link.effectiveType.toUpperCase()}${link.downlink ? `, ${link.downlink} Mbps` : ""}`;
}
function ProcIcon({ id }: { id: AppId }) {
  const Icon = APPS[id].Icon;
  return <Icon />;
}

/* --- Disk Utility ---------------------------------------------------------- */

function FirstAid({ items, onClose }: { items: SavedItem[]; onClose: () => void }) {
  const [step, setStep] = useState(-1);
  const running = step >= 0 && step < items.length;
  const finished = step >= items.length;
  const damaged = items.filter((item) => !item.ok);
  useEffect(() => {
    if (!running) return;
    const id = window.setTimeout(() => setStep((value) => value + 1), Math.max(80, 1200 / items.length));
    return () => window.clearTimeout(id);
  }, [running, step, items.length]);

  return (
    <Sheet
      title={finished ? (damaged.length ? "First Aid found problems" : "First Aid found no problems") : "Run First Aid on “Browser Storage”?"}
      icon={finished && !damaged.length ? <CircleCheck className="size-8 text-[#34c759]" /> : <Stethoscope className="size-7" />}
      onClose={onClose}
      actions={step < 0
        ? <><PushButton onClick={onClose}>Cancel</PushButton><PushButton tone="primary" onClick={() => setStep(0)}>Run</PushButton></>
        : <PushButton tone="primary" disabled={running} onClick={onClose}>Done</PushButton>}
    >
      {step < 0 ? "First Aid reads back everything this site has saved in your browser and checks that none of it is damaged." : <>
        <progress className="du-progress" aria-label="First Aid progress" value={Math.min(step, items.length)} max={items.length || 1} />
        <ol className="du-log">
          {items.slice(0, Math.max(0, step)).map((item) => <li key={item.key} data-bad={!item.ok || undefined}>{item.ok ? <Check aria-hidden="true" className="size-3" /> : <TriangleAlert aria-hidden="true" className="size-3" />}{item.name} <span>{bytesText(item.bytes)}</span></li>)}
          {running && <li>Checking {items[step].name}…</li>}
          {finished && <li><b>{items.length === 0 ? "Nothing is saved yet, so there was nothing to check." : damaged.length ? `${damaged.length} damaged. Use Erase to remove them.` : `All ${items.length} saved items read back correctly.`}</b></li>}
        </ol>
      </>}
    </Sheet>
  );
}

function EraseSheet({ items, onClose, onErase }: { items: SavedItem[]; onClose: () => void; onErase: (keys: string[]) => void }) {
  const open = items.filter((item) => !item.locked);
  const [chosen, setChosen] = useState<string[]>([]);
  return (
    <Sheet
      title="Erase saved data?" icon={<Eraser className="size-7" />} onClose={onClose}
      actions={<><PushButton onClick={onClose}>Cancel</PushButton><PushButton tone="danger" disabled={chosen.length === 0} onClick={() => onErase(chosen)}>Erase</PushButton></>}
    >
      Choose what to remove from this browser. This cannot be undone.
      {open.length === 0 ? <p className="du-none">Nothing is saved yet.</p> : (
        <ul className="du-erase">
          <li><label><input type="checkbox" checked={chosen.length === open.length} onChange={(event) => setChosen(event.target.checked ? open.map((item) => item.key) : [])} /><b>Everything</b></label></li>
          {open.map((item) => (
            <li key={item.key}>
              <label><input type="checkbox" checked={chosen.includes(item.key)} onChange={(event) => setChosen(event.target.checked ? [...chosen, item.key] : chosen.filter((key) => key !== item.key))} />{item.name}</label>
              <span>{bytesText(item.bytes)}</span>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

export function DiskUtility() {
  const [estimate, refresh] = useStorageEstimate();
  const [items, setItems] = useState(readSavedItems);
  const [volume, setVolume] = useState<"disk" | "saved">("disk");
  const [sheet, setSheet] = useState<"aid" | "erase" | null>(null);
  const reload = () => { setItems(readSavedItems()); refresh(); };
  const disk = estimate && estimate !== "unavailable" ? estimate : null;
  const saved = items.reduce((sum, item) => sum + item.bytes, 0);
  const facts = systemFacts();
  const free = disk ? Math.max(0, disk.quota - disk.usage - saved) : 0;
  const parts = disk ? [
    { name: "Databases and caches", bytes: disk.usage, color: "#007aff" },
    { name: "Saved data", bytes: saved, color: "#ff9500" },
    { name: "Free", bytes: free, color: "#e5e5ea" },
  ] : [];

  return (
    <Frame className="du">
      <Bar>
        <span className="am-title"><b>Disk Utility</b><small>{volume === "disk" ? "Browser Storage" : "Saved Data"}</small></span>
        <span className="du-tools">
          <button type="button" onClick={() => setSheet("aid")}><Stethoscope aria-hidden="true" className="size-4" />First Aid</button>
          <button type="button" onClick={() => setSheet("erase")}><Eraser aria-hidden="true" className="size-4" />Erase</button>
          <button type="button" onClick={reload}><RefreshCw aria-hidden="true" className="size-4" />Refresh</button>
        </span>
      </Bar>
      <div className="ut-split">
        <aside aria-label="Storage volumes" className="ut-side">
          <h3>Internal</h3>
          <button type="button" aria-pressed={volume === "disk"} onClick={() => setVolume("disk")}><HardDrive aria-hidden="true" className="size-4" />Browser Storage</button>
          <button type="button" aria-pressed={volume === "saved"} className="du-child" onClick={() => setVolume("saved")}><Database aria-hidden="true" className="size-4" />Saved Data</button>
        </aside>
        <section className="du-main">
          <header className="du-head">
            <span aria-hidden="true">{volume === "disk" ? <HardDrive className="size-8" /> : <Database className="size-8" />}</span>
            <div><h2>{volume === "disk" ? "Browser Storage" : "Saved Data"}</h2><p>{volume === "disk" ? `Space this site may use in ${facts.browser}` : "Things you have saved in the apps on this site"}</p></div>
            <output>{volume === "disk" ? (disk ? bytesText(disk.quota) : "") : bytesText(saved)}<small>{volume === "disk" ? "AVAILABLE TO THIS SITE" : `${items.length} ${items.length === 1 ? "ITEM" : "ITEMS"}`}</small></output>
          </header>
          {volume === "disk" ? <>
            {disk && <>
              <div className="du-meter" role="img" aria-label={`${bytesText(disk.usage + saved)} used of ${bytesText(disk.quota)}`}>
                {parts.map((part) => <span key={part.name} style={{ flexGrow: Math.max(part.bytes, 1), background: part.color }} />)}
              </div>
              <ul className="du-legend">
                {parts.map((part) => <li key={part.name}><i style={{ background: part.color }} /><span>{part.name}<small>{bytesText(part.bytes)}</small></span></li>)}
              </ul>
              <dl className="du-info">
                <div><dt>Mount Point</dt><dd>{window.location.origin}</dd></div>
                <div><dt>Type</dt><dd>Browser origin storage</dd></div>
                <div><dt>Capacity</dt><dd>{bytesText(disk.quota)}</dd></div>
                <div><dt>Owners</dt><dd>This site only</dd></div>
                <div><dt>Available</dt><dd>{bytesText(free)}</dd></div>
                <div><dt>Connection</dt><dd>{facts.browser} on {facts.system}</dd></div>
                <div><dt>Used</dt><dd>{bytesText(disk.usage + saved)}</dd></div>
                <div><dt>Kept for good</dt><dd>{disk.persisted === null ? "Unknown" : disk.persisted ? "Yes" : "Until the browser needs the space"}</dd></div>
              </dl>
            </>}
            {estimate === "unavailable" && <p className="du-none">This browser did not say how much space the site may use.</p>}
            {estimate === null && <p role="status" className="du-none">Reading storage…</p>}
          </> : items.length === 0 ? <p className="du-none">Nothing is saved yet. Notes, events, reminders and the like will show up here.</p> : (
            <table className="du-table" aria-label="Saved items">
              <thead><tr><th scope="col">Name</th><th scope="col">Size</th><th scope="col">Condition</th></tr></thead>
              <tbody>
                {items.map((item) => <tr key={item.key}><td>{item.name}</td><td>{bytesText(item.bytes)}</td><td data-bad={!item.ok || undefined}>{item.ok ? "Good" : "Damaged"}</td></tr>)}
              </tbody>
            </table>
          )}
        </section>
      </div>
      {sheet === "aid" && <FirstAid items={items} onClose={() => setSheet(null)} />}
      {sheet === "erase" && <EraseSheet items={items} onClose={() => setSheet(null)} onErase={(keys) => { eraseSavedItems(keys); setSheet(null); reload(); }} />}
    </Frame>
  );
}

/* --- Font Book ------------------------------------------------------------- */

type Collection = "All Fonts" | "Favourites" | FontKind;
const fontModes = ["Sample", "Repertoire", "Custom"] as const;

export function FontBook() {
  const { prefs, set, toggleFavourite } = useFontPrefs();
  const [collection, setCollection] = useState<Collection>("All Fonts");
  const [opened, setOpened] = useState<string | null>(null);
  const [mode, setMode] = useState<(typeof fontModes)[number]>("Sample");
  const [grid, setGrid] = useState(true);
  const [query, setQuery] = useState("");
  const [glyph, setGlyph] = useState("A");
  const font = FONTS.find((item) => item.id === opened);
  const needle = query.trim().toLowerCase();
  const list = FONTS.filter((item) => (collection === "All Fonts" || (collection === "Favourites" ? prefs.favourites.includes(item.id) : item.kind === collection)) && item.name.toLowerCase().includes(needle));
  const text = prefs.sample.trim() || PANGRAM;
  const face = (item: FontInfo) => ({ fontFamily: item.family }) as CSSProperties;
  const pick = (next: Collection) => { setCollection(next); setOpened(null); };
  const star = (item: FontInfo) => (
    <button type="button" className="fb-star" aria-label={prefs.favourites.includes(item.id) ? `Remove ${item.name} from Favourites` : `Add ${item.name} to Favourites`} aria-pressed={prefs.favourites.includes(item.id)} onClick={(event) => { event.stopPropagation(); toggleFavourite(item.id); }}>
      <Star className="size-3.5" />
    </button>
  );

  return (
    <Frame className="fb">
      <Bar>
        {font && <IconButton label="Back to all fonts" onClick={() => setOpened(null)}><ChevronLeft className="size-4" /></IconButton>}
        <span className="am-title"><b>{font ? font.name : collection}</b><small>{font ? font.kind : `${list.length} ${list.length === 1 ? "font" : "fonts"}`}</small></span>
        {font ? <>
          <Segmented label="Preview" options={fontModes} value={mode} onChange={setMode} className="mx-auto" />
          <IconButton label="Print a sample" onClick={() => printSpecimen(font, text)}><Printer className="size-4" /></IconButton>
        </> : <>
          <span className="ut-seg ml-auto" role="group" aria-label="View">
            <button type="button" aria-label="Grid" title="Grid" aria-pressed={grid} onClick={() => setGrid(true)}><LayoutGrid className="size-3.5" /></button>
            <button type="button" aria-label="List" title="List" aria-pressed={!grid} onClick={() => setGrid(false)}><List className="size-3.5" /></button>
          </span>
          <SearchField label="Search fonts" value={query} onChange={setQuery} className="am-search" />
        </>}
      </Bar>
      <div className="ut-split">
        <aside aria-label="Font collections" className="ut-side">
          <button type="button" aria-pressed={collection === "All Fonts"} onClick={() => pick("All Fonts")}><Type aria-hidden="true" className="size-4" />All Fonts</button>
          <button type="button" aria-pressed={collection === "Favourites"} onClick={() => pick("Favourites")}><Star aria-hidden="true" className="size-4" />Favourites</button>
          <h3>Styles</h3>
          {FONT_KINDS.map((kind) => <button key={kind} type="button" aria-pressed={collection === kind} onClick={() => pick(kind)}><CaseSensitive aria-hidden="true" className="size-4" />{kind}</button>)}
        </aside>
        {font ? (
          <section className="fb-detail" aria-label={font.name}>
            <div className="fb-controls">
              {star(font)}
              <label>Size<input type="range" aria-label="Font size" min={12} max={96} value={prefs.size} onChange={(event) => set({ size: Number(event.target.value) })} /><output>{prefs.size}</output></label>
            </div>
            {mode === "Sample" && (
              <div className="fb-sample" style={face(font)}>
                <h2>{font.name}</h2>
                {ALPHABET.map((line) => <p key={line} className="fb-letters">{line}</p>)}
                <p style={{ fontSize: prefs.size }}>{text}</p>
              </div>
            )}
            {mode === "Repertoire" && (
              <div className="fb-repertoire">
                <div className="fb-glyph" style={face(font)}><output aria-label="Selected character">{glyph}</output><p>U+{glyph.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}</p></div>
                <div className="fb-glyphs" style={{ ...face(font), fontSize: Math.max(16, prefs.size * 0.55) }}>
                  {GLYPH_SET.map((char) => <button key={char} type="button" aria-pressed={char === glyph} onClick={() => setGlyph(char)}>{char}</button>)}
                </div>
              </div>
            )}
            {mode === "Custom" && (
              <textarea aria-label="Custom preview text" className="fb-custom" style={{ ...face(font), fontSize: prefs.size }} placeholder={PANGRAM} value={prefs.sample} onChange={(event) => set({ sample: event.target.value })} />
            )}
            <footer className="fb-facts"><span>{font.kind}</span><span>{font.by}</span></footer>
          </section>
        ) : list.length === 0 ? (
          <div className="fb-empty">
            <Star aria-hidden="true" className="size-9" />
            <p>{needle ? "No Fonts Found" : "No Favourites Yet"}</p>
            <span>{needle ? `Nothing matches “${query.trim()}”.` : "Click the star on a font to keep it here."}</span>
          </div>
        ) : grid ? (
          <ul className="fb-grid">
            {list.map((item) => (
              <li key={item.id}>
                <button type="button" className="fb-tile" onClick={() => setOpened(item.id)}>
                  <span style={face(item)} aria-hidden="true">Ag</span>
                  <b>{item.name}</b>
                  <small>{item.kind}</small>
                </button>
                {star(item)}
              </li>
            ))}
          </ul>
        ) : (
          <ul className="fb-list">
            {list.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => setOpened(item.id)}><small>{item.name}</small><span style={face(item)}>{text}</span></button>
                {star(item)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Frame>
  );
}
