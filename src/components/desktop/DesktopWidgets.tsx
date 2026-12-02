"use client";

import { Cloud, CloudLightning, CloudRain, CloudSun, Moon, Snowflake, Sun } from "lucide-react";
import { memo, useEffect, useId, useState, useSyncExternalStore, type ReactNode } from "react";
import { conditions, dayKey, defaultWatchlist, noEvents, homePlace, readEvents, tickers } from "@/components/apps/library/shared";
import { useLibraryStorage } from "@/components/apps/library/storage";
import { cx } from "@/lib/cx";
import { preloadApp } from "./apps";
import { QuietBoundary } from "./Boundary";
import { useDesktopActions } from "./DesktopContext";
import { useMounted } from "./hooks";
import { MENU_BAR_H, type AppId } from "./types";

/** Today's date key, checked once a minute so the widgets roll over at midnight. */
function useToday() {
  const key = useSyncExternalStore(
    (onChange) => {
      const id = setInterval(onChange, 60_000);
      return () => clearInterval(id);
    },
    () => dayKey(new Date()),
    () => "",
  );
  return key ? new Date(`${key}T12:00:00`) : null;
}

export const DesktopWidgets = memo(function DesktopWidgets() {
  const mounted = useMounted();
  // Widgets read the clock and local storage, so they render in the browser only.
  if (!mounted) return null;
  return (
    <aside aria-label="Widgets" className="desktop-widgets" style={{ top: MENU_BAR_H + 14 }}>
      <QuietBoundary><CalendarWidget /></QuietBoundary>
      <QuietBoundary><WeatherWidget /></QuietBoundary>
      <QuietBoundary><StocksWidget /></QuietBoundary>
    </aside>
  );
});

function Widget({ app, label, className, children }: { app: AppId; label: string; className?: string; children: ReactNode }) {
  const { openApp } = useDesktopActions();
  return (
    <button type="button" aria-label={label} className={cx("widget", className)} onPointerEnter={() => preloadApp(app)} onFocus={() => preloadApp(app)} onClick={() => openApp(app)}>
      {children}
    </button>
  );
}

function CalendarWidget() {
  const today = useToday();
  const [events] = useLibraryStorage("calendar", noEvents, readEvents);
  if (!today) return null;
  const key = dayKey(today);
  const todays = events.filter((event) => event.date === key).sort((a, b) => a.time.localeCompare(b.time));
  const first = new Date(today.getFullYear(), today.getMonth(), 1);
  const days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const weekday = today.toLocaleDateString("en-US", { weekday: "long" });
  const month = today.toLocaleDateString("en-US", { month: "long" });

  return (
    <Widget app="calendar" label={`Calendar: ${weekday}, ${month} ${today.getDate()}. Open Calendar`} className="widget-calendar">
      <span className="widget-calendar-day">
        <span className="widget-calendar-dow">{weekday}</span>
        <span className="widget-calendar-num">{today.getDate()}</span>
        <span className="widget-calendar-events">
          {todays.length ? todays.slice(0, 2).map((event) => (
            <span key={event.id} className="widget-calendar-event">
              <b>{event.title}</b>
              {event.time && <span>{event.time}</span>}
            </span>
          )) : <span className="widget-muted">No events today</span>}
        </span>
      </span>
      <span className="widget-calendar-month" aria-hidden="true">
        <span className="widget-calendar-month-name">{month}</span>
        <span className="widget-calendar-grid">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} className="widget-muted">{d}</span>)}
          {cells.map((d, i) => <span key={i} className={cx(d === today.getDate() && "today")}>{d}</span>)}
        </span>
      </span>
    </Widget>
  );
}

type Forecast = {
  current: { time: string; temperature_2m: number; weather_code: number; is_day: number };
  hourly: { time: string[]; temperature_2m: number[]; weather_code: number[]; is_day: number[] };
  daily: { temperature_2m_max: number[]; temperature_2m_min: number[] };
};

function SkyIcon({ code, day = true, className }: { code: number; day?: boolean; className?: string }) {
  const props = { "aria-hidden": true, className };
  if (code === 0) return day ? <Sun {...props} /> : <Moon {...props} />;
  if (code <= 3) return <CloudSun {...props} />;
  if (code <= 48) return <Cloud {...props} />;
  if (code >= 71 && code <= 77) return <Snowflake {...props} />;
  if (code >= 95) return <CloudLightning {...props} />;
  return <CloudRain {...props} />;
}

function hourLabel(time: string) {
  const h = Number(time.slice(11, 13));
  return `${h % 12 || 12}${h < 12 ? "AM" : "PM"}`;
}

function WeatherWidget() {
  const [celsius] = useLibraryStorage("celsius", true);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const parameters = new URLSearchParams({
      latitude: String(homePlace.latitude), longitude: String(homePlace.longitude), timezone: "auto", forecast_days: "2",
      current: "temperature_2m,weather_code,is_day", hourly: "temperature_2m,weather_code,is_day", daily: "temperature_2m_max,temperature_2m_min",
    });
    fetch(`https://api.open-meteo.com/v1/forecast?${parameters}`, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]), referrerPolicy: "no-referrer",
    }).then(async (response) => {
      if (!response.ok) throw new Error("Forecast request failed");
      const data = await response.json() as Forecast;
      if (!data.current || !data.hourly || !data.daily) throw new Error("Forecast unavailable");
      setForecast(data);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);

  const temp = (value: number) => `${Math.round(celsius ? value : value * 1.8 + 32)}°`;
  const now = forecast?.current;
  const next = forecast ? forecast.hourly.time.findIndex((t) => t > forecast.current.time) : -1;
  const hours = forecast && next >= 0 ? forecast.hourly.time.slice(next, next + 5).map((t, i) => ({
    t, label: hourLabel(t), temp: forecast.hourly.temperature_2m[next + i], code: forecast.hourly.weather_code[next + i], day: forecast.hourly.is_day[next + i] === 1,
  })) : [];

  return (
    <Widget app="weather" label={now ? `Weather in ${homePlace.name}: ${temp(now.temperature_2m)}, ${conditions(now.weather_code)}. Open Weather` : "Open Weather"} className="widget-weather">
      <span className="widget-weather-head">
        <span>
          <span className="widget-title">{homePlace.name}</span>
          <span className="widget-weather-temp">{now ? temp(now.temperature_2m) : "--"}</span>
        </span>
        <SkyIcon code={now?.weather_code ?? 2} day={now ? now.is_day === 1 : true} className="widget-weather-icon" />
      </span>
      {now && forecast ? <>
        <span className="widget-weather-cond">{conditions(now.weather_code)}</span>
        <span className="widget-muted">H:{temp(forecast.daily.temperature_2m_max[0])} L:{temp(forecast.daily.temperature_2m_min[0])}</span>
        <span className="widget-weather-hours" aria-hidden="true">
          {hours.map((h) => <span key={h.t}><span>{h.label}</span><SkyIcon code={h.code} day={h.day} className="size-4" /><b>{temp(h.temp)}</b></span>)}
        </span>
      </> : <span className="widget-muted">{failed ? "Forecast unavailable" : "Loading forecast…"}</span>}
    </Widget>
  );
}

function Spark({ values, up }: { values: readonly number[]; up: boolean }) {
  const id = useId();
  const min = Math.min(...values), max = Math.max(...values);
  const points = values.map((v, i) => `${(i * 100) / (values.length - 1)},${28 - ((v - min) * 24) / Math.max(1, max - min)}`).join(" ");
  const color = up ? "#28a745" : "#e5483d";
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="widget-spark" aria-hidden="true">
      <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor={color} stopOpacity=".28" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <polygon points={`0,30 ${points} 100,30`} fill={`url(#${id})`} />
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function StocksWidget() {
  const [watchlist] = useLibraryStorage("stocks", defaultWatchlist);
  const rows = watchlist.filter((symbol) => Object.hasOwn(tickers, symbol)).slice(0, 3);
  return (
    <Widget app="stocks" label="Stocks watchlist, sample data. Open Stocks" className="widget-stocks">
      <span className="widget-stocks-head">
        <span className="widget-title">Stocks</span>
        <span className="widget-muted">Sample data</span>
      </span>
      {rows.length ? rows.map((symbol) => {
        const { name, values } = tickers[symbol];
        const last = values[values.length - 1], prev = values[values.length - 2];
        const change = ((last - prev) / prev) * 100;
        const up = change >= 0;
        return (
          <span key={symbol} className="widget-stock">
            <span className="widget-stock-sym"><b>{symbol}</b><span className="widget-muted">{name}</span></span>
            <Spark values={values} up={up} />
            <span className="widget-stock-num">
              <b>{last.toFixed(2)}</b>
              <span className={up ? "up" : "down"}>{up ? "+" : ""}{change.toFixed(2)}%</span>
            </span>
          </span>
        );
      }) : <span className="widget-muted">Add tickers in Stocks</span>}
    </Widget>
  );
}
