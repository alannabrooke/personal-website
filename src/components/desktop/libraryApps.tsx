import { labSlugs, type LabSlug } from "@/lab/registry";
import { appCatalog, libraryAppIds, type LabAppId, type LibraryAppId } from "./appCatalog";
import type { AppDef, AppView } from "./apps";
import { lazyView } from "./lazy";
import { LibraryIcon } from "./libraryIcons";

/** The Lab tools share one window (apps/LabWindow.tsx), which looks the same on both desktops. */
const labView = (slug: LabSlug) => lazyView(() => import("@/components/apps/LabWindow").then((module) => module.labWindows[slug]));
const labViews = Object.fromEntries(labSlugs.map((slug) => [`lab-${slug}`, labView(slug)])) as Record<LabAppId, AppView>;

const views: Record<LibraryAppId, AppView> = {
  ...labViews,
  safari: lazyView(() => import("@/components/apps/library/explore").then((module) => module.SafariApp)),
  maps: lazyView(() => import("@/components/apps/library/explore").then((module) => module.Maps)),
  weather: lazyView(() => import("@/components/apps/library/explore").then((module) => module.Weather)),
  stocks: lazyView(() => import("@/components/apps/library/explore").then((module) => module.Stocks)),
  messages: lazyView(() => import("@/components/apps/library/productivity").then((module) => module.Messages)),
  contacts: lazyView(() => import("@/components/apps/library/productivity").then((module) => module.Contacts)),
  facetime: lazyView(() => import("@/components/apps/library/media").then((module) => module.FaceTime)),
  calendar: lazyView(() => import("@/components/apps/library/productivity").then((module) => module.Calendar)),
  reminders: lazyView(() => import("@/components/apps/library/productivity").then((module) => module.Reminders)),
  freeform: lazyView(() => import("@/components/apps/library/productivity").then((module) => module.Freeform)),
  textedit: lazyView(() => import("@/components/apps/library/productivity").then((module) => module.TextEdit)),
  voice: lazyView(() => import("@/components/apps/library/media").then((module) => module.VoiceMemos)),
  music: lazyView(() => import("@/components/apps/library/media").then((module) => module.Music)),
  podcasts: lazyView(() => import("@/components/apps/library/media").then((module) => module.Podcasts)),
  tv: lazyView(() => import("@/components/apps/library/media").then((module) => module.TV)),
  books: lazyView(() => import("@/components/apps/library/media").then((module) => module.Books)),
  appstore: lazyView(() => import("@/components/apps/library/media").then((module) => module.AppStore)),
  clock: lazyView(() => import("@/components/apps/library/utilities").then((module) => module.ClockApp)),
  calculator: lazyView(() => import("@/components/apps/library/utilities").then((module) => module.Calculator)),
  settings: lazyView(() => import("@/components/apps/library/utilities").then((module) => module.SystemSettings)),
  activity: lazyView(() => import("@/components/apps/library/utilities").then((module) => module.ActivityMonitor)),
  diskutil: lazyView(() => import("@/components/apps/library/utilities").then((module) => module.DiskUtility)),
  fontbook: lazyView(() => import("@/components/apps/library/utilities").then((module) => module.FontBook)),
};

/** The Windows program for each app, shown on the Windows desktop (see Window.tsx). */
const winViews: Record<LibraryAppId, AppView> = {
  ...labViews,
  safari: lazyView(() => import("@/components/apps/win/explore").then((module) => module.InternetExplorer)),
  maps: lazyView(() => import("@/components/apps/win/explore").then((module) => module.Atlas)),
  weather: lazyView(() => import("@/components/apps/win/explore").then((module) => module.WeatherWin)),
  stocks: lazyView(() => import("@/components/apps/win/explore").then((module) => module.StockTicker)),
  messages: lazyView(() => import("@/components/apps/win/productivity").then((module) => module.Messenger)),
  contacts: lazyView(() => import("@/components/apps/win/productivity").then((module) => module.AddressBook)),
  calendar: lazyView(() => import("@/components/apps/win/productivity").then((module) => module.CalendarWin)),
  reminders: lazyView(() => import("@/components/apps/win/productivity").then((module) => module.ToDoList)),
  freeform: lazyView(() => import("@/components/apps/win/productivity").then((module) => module.Paint)),
  textedit: lazyView(() => import("@/components/apps/win/productivity").then((module) => module.WordPad)),
  facetime: lazyView(() => import("@/components/apps/win/media").then((module) => module.VideoCall)),
  voice: lazyView(() => import("@/components/apps/win/media").then((module) => module.SoundRecorder)),
  music: lazyView(() => import("@/components/apps/win/media").then((module) => module.MediaPlayer)),
  podcasts: lazyView(() => import("@/components/apps/win/media").then((module) => module.Radio)),
  tv: lazyView(() => import("@/components/apps/win/media").then((module) => module.TvWin)),
  books: lazyView(() => import("@/components/apps/win/media").then((module) => module.Bookshelf)),
  appstore: lazyView(() => import("@/components/apps/win/media").then((module) => module.SoftwareCatalog)),
  clock: lazyView(() => import("@/components/apps/win/utilities").then((module) => module.ClockWin)),
  calculator: lazyView(() => import("@/components/apps/win/utilities").then((module) => module.CalculatorWin)),
  settings: lazyView(() => import("@/components/apps/win/utilities").then((module) => module.ControlPanel)),
  activity: lazyView(() => import("@/components/apps/win/utilities").then((module) => module.SystemMonitor)),
  diskutil: lazyView(() => import("@/components/apps/win/utilities").then((module) => module.DiskTools)),
  fontbook: lazyView(() => import("@/components/apps/win/utilities").then((module) => module.Fonts)),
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
    // The Lab tools are dark instrument panels.
    dark: info.group === "Lab",
  }];
})) as Record<LibraryAppId, AppDef>;
