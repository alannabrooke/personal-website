import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { appCatalog, libraryAppIds, type LibraryAppId } from "./appCatalog";
import type { AppDef, AppProps } from "./apps";
import { LibraryIcon } from "./libraryIcons";

const views: Record<LibraryAppId, ComponentType<AppProps>> = {
  safari: dynamic(() => import("@/components/apps/library/explore").then((module) => module.SafariApp)),
  maps: dynamic(() => import("@/components/apps/library/explore").then((module) => module.Maps)),
  weather: dynamic(() => import("@/components/apps/library/explore").then((module) => module.Weather)),
  stocks: dynamic(() => import("@/components/apps/library/explore").then((module) => module.Stocks)),
  messages: dynamic(() => import("@/components/apps/library/productivity").then((module) => module.Messages)),
  contacts: dynamic(() => import("@/components/apps/library/productivity").then((module) => module.Contacts)),
  facetime: dynamic(() => import("@/components/apps/library/media").then((module) => module.FaceTime)),
  calendar: dynamic(() => import("@/components/apps/library/productivity").then((module) => module.Calendar)),
  reminders: dynamic(() => import("@/components/apps/library/productivity").then((module) => module.Reminders)),
  freeform: dynamic(() => import("@/components/apps/library/productivity").then((module) => module.Freeform)),
  textedit: dynamic(() => import("@/components/apps/library/productivity").then((module) => module.TextEdit)),
  voice: dynamic(() => import("@/components/apps/library/media").then((module) => module.VoiceMemos)),
  music: dynamic(() => import("@/components/apps/library/media").then((module) => module.Music)),
  podcasts: dynamic(() => import("@/components/apps/library/media").then((module) => module.Podcasts)),
  tv: dynamic(() => import("@/components/apps/library/media").then((module) => module.TV)),
  books: dynamic(() => import("@/components/apps/library/media").then((module) => module.Books)),
  appstore: dynamic(() => import("@/components/apps/library/media").then((module) => module.AppStore)),
  clock: dynamic(() => import("@/components/apps/library/utilities").then((module) => module.ClockApp)),
  calculator: dynamic(() => import("@/components/apps/library/utilities").then((module) => module.Calculator)),
  settings: dynamic(() => import("@/components/apps/library/utilities").then((module) => module.SystemSettings)),
  activity: dynamic(() => import("@/components/apps/library/utilities").then((module) => module.ActivityMonitor)),
  diskutil: dynamic(() => import("@/components/apps/library/utilities").then((module) => module.DiskUtility)),
  fontbook: dynamic(() => import("@/components/apps/library/utilities").then((module) => module.FontBook)),
};

/** The Windows program for each app, shown on the Windows desktop (see Window.tsx). */
const winViews: Record<LibraryAppId, ComponentType<AppProps>> = {
  safari: dynamic(() => import("@/components/apps/win/explore").then((module) => module.InternetExplorer)),
  maps: dynamic(() => import("@/components/apps/win/explore").then((module) => module.Atlas)),
  weather: dynamic(() => import("@/components/apps/win/explore").then((module) => module.WeatherWin)),
  stocks: dynamic(() => import("@/components/apps/win/explore").then((module) => module.StockTicker)),
  messages: dynamic(() => import("@/components/apps/win/productivity").then((module) => module.Messenger)),
  contacts: dynamic(() => import("@/components/apps/win/productivity").then((module) => module.AddressBook)),
  calendar: dynamic(() => import("@/components/apps/win/productivity").then((module) => module.CalendarWin)),
  reminders: dynamic(() => import("@/components/apps/win/productivity").then((module) => module.ToDoList)),
  freeform: dynamic(() => import("@/components/apps/win/productivity").then((module) => module.Paint)),
  textedit: dynamic(() => import("@/components/apps/win/productivity").then((module) => module.WordPad)),
  facetime: dynamic(() => import("@/components/apps/win/media").then((module) => module.VideoCall)),
  voice: dynamic(() => import("@/components/apps/win/media").then((module) => module.SoundRecorder)),
  music: dynamic(() => import("@/components/apps/win/media").then((module) => module.MediaPlayer)),
  podcasts: dynamic(() => import("@/components/apps/win/media").then((module) => module.Radio)),
  tv: dynamic(() => import("@/components/apps/win/media").then((module) => module.TvWin)),
  books: dynamic(() => import("@/components/apps/win/media").then((module) => module.Bookshelf)),
  appstore: dynamic(() => import("@/components/apps/win/media").then((module) => module.SoftwareCatalog)),
  clock: dynamic(() => import("@/components/apps/win/utilities").then((module) => module.ClockWin)),
  calculator: dynamic(() => import("@/components/apps/win/utilities").then((module) => module.CalculatorWin)),
  settings: dynamic(() => import("@/components/apps/win/utilities").then((module) => module.ControlPanel)),
  activity: dynamic(() => import("@/components/apps/win/utilities").then((module) => module.SystemMonitor)),
  diskutil: dynamic(() => import("@/components/apps/win/utilities").then((module) => module.DiskTools)),
  fontbook: dynamic(() => import("@/components/apps/win/utilities").then((module) => module.Fonts)),
};

export const libraryApps = Object.fromEntries(libraryAppIds.map((id): [LibraryAppId, AppDef] => {
  const info = appCatalog[id];
  const [w, h] = info.size;
  return [id, {
    id,
    name: info.title,
    title: info.title,
    Icon: () => <LibraryIcon id={id} />,
    Component: views[id],
    Win: winViews[id],
    size: { w, h },
    minSize: { w: Math.min(w, 370), h: Math.min(h, 320) },
    chrome: "toolbar",
  }];
})) as Record<LibraryAppId, AppDef>;
