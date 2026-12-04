"use client";

import { Cloud, CloudLightning, CloudRain, CloudSun, Moon, Snowflake, Sun } from "lucide-react";
import { memo, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { conditions, dayKey, homePlace, noEvents, readEvents } from "@/components/apps/library/shared";
import { useDesktopPreferences, useLibraryStorage } from "@/components/apps/library/storage";
import { LocalTime } from "@/components/site/LocalTime";
import { profile } from "@/data/content";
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
  const [preferences] = useDesktopPreferences();
  // Widgets read the clock and local storage, so they render in the browser only.
  if (!mounted || !preferences.showWidgets) return null;
  return (
    <aside aria-label="Widgets" className="desktop-widgets" style={{ top: MENU_BAR_H + 14 }}>
      <QuietBoundary><CalendarWidget /></QuietBoundary>
      <QuietBoundary><WeatherWidget /></QuietBoundary>
      <QuietBoundary><NowWidget /></QuietBoundary>
    </aside>
  );
});

function Widget({ app, payload, label, className, children }: { app: AppId; payload?: string; label: string; className?: string; children: ReactNode }) {
  const { openApp } = useDesktopActions();
  return (
    <button type="button" aria-label={label} className={cx("widget", className)} onPointerEnter={() => preloadApp(app)} onFocus={() => preloadApp(app)} onClick={() => openApp(app, payload)}>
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

function splitNowItem(item: string): [string | null, string] {
  const separator = item.indexOf(": ");
  if (separator <= 0) return [null, item];
  return [item.slice(0, separator), item.slice(separator + 2)];
}

function NowWidget() {
  const items = (profile.now ?? []).slice(0, 3);
  return (
    <Widget app="notes" payload="about" label="Availability and current focus. Open About Me in Notes" className="widget-now">
      <span className="widget-now-head">
        <span className="widget-title">Now</span>
        <span className="widget-muted">São Paulo · <LocalTime timeZone="America/Sao_Paulo" /></span>
      </span>
      <span className="widget-now-status">
        <span className="widget-now-dot" aria-hidden="true" />
        <span>{profile.availability}</span>
      </span>
      {items.length > 0 && (
        <span className="widget-now-list">
          {items.map((item) => {
            const [topic, detail] = splitNowItem(item);
            return (
              <span key={item} className="widget-now-item">
                {topic ? <><b>{topic}:</b> {detail}</> : item}
              </span>
            );
          })}
        </span>
      )}
    </Widget>
  );
}
