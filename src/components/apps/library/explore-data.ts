// Shared logic and data for the Explore apps: the browser, maps, weather and stocks.
// The Mac apps (library/explore.tsx) and the Windows programs (win/explore.tsx) both
// build on this file, so a visitor's data follows them from one desktop to the other.

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { githubLink, linkedinLink, projects, type Project } from "@/data/content";
import { conditions, dayKey, defaultWatchlist, homePlace, tickers, type Place } from "./shared";
import { listOf, useLibraryStorage } from "./storage";

/* --- Browser --------------------------------------------------------------- */

/**
 * Everything the browser can show. "home", "favorites" and "project" are the
 * site's own pages, drawn by each browser in its own style. To add another
 * internal page: add a kind here, give it an address in `addressPage` and
 * `pageAddress`, a name in `pageName`, and draw it in both browsers.
 */
export type Page =
  | { kind: "home" }
  | { kind: "favorites" }
  | { kind: "project"; id: string }
  | { kind: "web"; url: string }
  | { kind: "search"; query: string }
  | { kind: "article"; title: string };

export const homePage: Page = { kind: "home" };

/** Internal pages live under this made-up scheme, e.g. alanna://projects/project-one. */
const SCHEME = "alanna://";

/**
 * Hosts that are always shown inside the browser window without asking the
 * server first (see `useFrameCheck`). Every other site is checked, and the ones
 * that refuse to load inside another page get an "open in a new tab" page.
 * Alanna's own project domains can go here so they open instantly.
 */
export const framableHosts: string[] = [];

export { projects };
export const findProject = (id: string): Project | undefined => projects.find((project) => project.id === id);
export const projectPage = (project: Project): Page => ({ kind: "project", id: project.id });

/** Wikipedia articles offered as light reading on the start pages. */
export const readingList = [
  { title: "Graphic design", note: "The craft of visual communication" },
  { title: "Typography", note: "Arranging type so it reads well" },
  { title: "World Wide Web", note: "How this whole thing started" },
  { title: "São Paulo", note: "Where this site is made" },
];

const wikiArticle = (title: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;
const wikiSearch = (query: string) => `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(query)}`;

/** Turns what was typed in the address bar into a page. Anything that is not an address is a search. */
export function addressPage(input: string): Page {
  const value = input.trim();
  if (!value) return homePage;
  if (value.toLowerCase().startsWith(SCHEME)) {
    const [section, id] = value.slice(SCHEME.length).split("/").filter(Boolean);
    if (section === "favorites") return { kind: "favorites" };
    if (section === "projects" && id && findProject(id)) return { kind: "project", id };
    return homePage;
  }
  if (/^https?:\/\//i.test(value) || /^[^\s/:]+\.[^\s/]+(?:\/\S*)?$/.test(value)) {
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      if (url.hostname && !url.username && !url.password) {
        if (url.hostname === "en.wikipedia.org" && url.pathname.startsWith("/wiki/")) {
          return { kind: "article", title: decodeURIComponent(url.pathname.slice(6)).replaceAll("_", " ") };
        }
        const query = url.hostname === "en.wikipedia.org" ? url.searchParams.get("search") : null;
        if (query) return { kind: "search", query };
        return { kind: "web", url: url.href };
      }
    } catch {
      // Treat malformed addresses as search text.
    }
  }
  return { kind: "search", query: value };
}

export function pageAddress(page: Page) {
  if (page.kind === "home") return `${SCHEME}home`;
  if (page.kind === "favorites") return `${SCHEME}favorites`;
  if (page.kind === "project") return `${SCHEME}projects/${page.id}`;
  if (page.kind === "search") return wikiSearch(page.query);
  if (page.kind === "article") return wikiArticle(page.title);
  return page.url;
}

/** A short name for tabs, favourites and history. */
export function pageName(page: Page, home = "Start Page") {
  if (page.kind === "home") return home;
  if (page.kind === "favorites") return "Favorites";
  if (page.kind === "project") return findProject(page.id)?.name ?? "Project";
  if (page.kind === "search") return page.query;
  if (page.kind === "article") return page.title;
  return new URL(page.url).hostname.replace(/^www\./, "");
}

/** Pages that are part of this site rather than the wider web. */
export const isInternal = (page: Page) => page.kind === "home" || page.kind === "favorites" || page.kind === "project";

/** The real web address to offer in a new browser tab, when the page has one. */
export function externalHref(page: Page) {
  if (page.kind === "project") return findProject(page.id)?.href ?? null;
  return isInternal(page) ? null : pageAddress(page);
}

/** The video id when the address is a YouTube video, which can be played in the window. */
export function youtubeId(address: string) {
  const url = new URL(address);
  const id = url.hostname === "youtu.be" ? url.pathname.slice(1) : ["www.youtube.com", "youtube.com"].includes(url.hostname) ? url.searchParams.get("v") : null;
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

export function canFrame(address: string) {
  const url = new URL(address);
  // The site's own pages, such as /work, always load in the window.
  return framableHosts.includes(url.hostname) || (typeof window !== "undefined" && url.origin === window.location.origin);
}

/** The website a project links to, as a page the browser can open. Links that are not web addresses stay ordinary links. */
export const projectSite = (project: Project): Page | null => project.href && /^https?:\/\//i.test(project.href) ? addressPage(project.href) : null;

/**
 * The page to start on when the browser is opened from outside it: a link to the
 * portfolio (/?open=safari&doc=...) or another app. Outside websites only open
 * this way when they are Alanna's own (project sites and `framableHosts`), so a
 * link to the portfolio cannot make it show someone else's website.
 */
export function linkedPage(payload?: string): Page | undefined {
  if (!payload) return undefined;
  const page = addressPage(payload);
  if (page.kind !== "web") return page;
  const host = new URL(page.url).hostname;
  const own = canFrame(page.url) || projects.some((project) => {
    const site = projectSite(project);
    return site?.kind === "web" && new URL(site.url).hostname === host;
  });
  return own ? page : undefined;
}

/**
 * What the browser does with a web address: "frame" shows the site in the window,
 * "blocked" offers a new tab because the site refused or could not be reached.
 */
export type FrameState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "frame"; src: string }
  | { status: "blocked"; reason: "refused" | "unreachable" };

/**
 * What framed sites may do. Scripts, forms and their own pop-ups work, but a
 * site cannot steer the whole portfolio away to another address.
 */
export const frameSandbox = "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox";

type FrameVerdict = { frame: boolean; src?: string; reason?: string };

/**
 * Asks the site's own server (/api/frame-check) whether a web page allows being
 * shown in the window. `loadKey` asks again (Refresh); `enabled` false cancels it (Stop).
 */
export function useFrameCheck(page: Page, loadKey = "", enabled = true): FrameState {
  const [loaded, setLoaded] = useState<{ key: string; state: FrameState } | null>(null);
  const url = enabled && page.kind === "web" && !youtubeId(page.url) ? page.url : "";
  const known = url && canFrame(url);
  const key = `${url} ${loadKey}`;

  // The address asked about last time. The same one again under a new load key is a Refresh.
  const asked = useRef({ url: "", key: "" });
  useEffect(() => {
    if (!url || known) return;
    const again = asked.current.url === url && asked.current.key !== key;
    asked.current = { url, key };
    const controller = new AbortController();
    // Refresh asks the site again, past what the server remembers and what the browser has cached.
    fetch(`/api/frame-check?url=${encodeURIComponent(url)}${again ? "&fresh=1" : ""}`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) })
      .then(async (response) => {
        const verdict = await response.json() as FrameVerdict;
        setLoaded({
          key,
          state: verdict.frame && verdict.src ? { status: "frame", src: verdict.src } : { status: "blocked", reason: verdict.reason === "refused" ? "refused" : "unreachable" },
        });
      })
      .catch(() => { if (!controller.signal.aborted) setLoaded({ key, state: { status: "blocked", reason: "unreachable" } }); });
    return () => controller.abort();
  }, [url, known, key]);

  if (!url) return { status: "idle" };
  if (known) return { status: "frame", src: url };
  return loaded?.key === key ? loaded.state : { status: "checking" };
}

export type Favorite = { title: string; address: string };
type Visit = Favorite & { at: number };

// GitHub and LinkedIn refuse to load inside another page, so they open in a new
// tab. The rest were picked because they do load in the window.
const defaultFavorites: Favorite[] = [
  { title: "GitHub", address: githubLink.href },
  { title: "LinkedIn", address: linkedinLink.href },
  { title: "Wikipedia", address: "https://en.wikipedia.org/" },
  { title: "CSS-Tricks", address: "https://css-tricks.com/" },
  { title: "Typewolf", address: "https://www.typewolf.com/" },
  { title: "Siteinspire", address: "https://www.siteinspire.com/" },
];
const noVisits: Visit[] = [];
const isFavorite = (item: Record<string, unknown>) => typeof item.title === "string" && typeof item.address === "string";
const readFavorites = listOf<Favorite>(isFavorite);
const readVisits = listOf<Visit>((item) => isFavorite(item) && typeof item.at === "number");

/** Favourites and history, kept in the browser and shared by Safari and Internet Explorer. */
export function useBrowserShelf() {
  const [favorites, setFavorites] = useLibraryStorage("browser-favorites", defaultFavorites, readFavorites);
  const [history, setHistory] = useLibraryStorage("browser-history", noVisits, readVisits);
  return {
    favorites,
    history,
    isFavorite: (page: Page) => favorites.some((item) => item.address === pageAddress(page)),
    addFavorite: (page: Page, title = pageName(page, "Alanna's Home Page")) => {
      const address = pageAddress(page);
      setFavorites((items) => [...items.filter((item) => item.address !== address), { title: title.trim() || pageName(page), address }]);
    },
    removeFavorite: (address: string) => setFavorites((items) => items.filter((item) => item.address !== address)),
    restoreFavorites: () => setFavorites(defaultFavorites),
    record: (page: Page) => {
      if (page.kind === "home") return;
      const address = pageAddress(page);
      setHistory((items) => [{ title: pageName(page), address, at: Date.now() }, ...items.filter((item) => item.address !== address)].slice(0, 40));
    },
    clearHistory: () => setHistory(noVisits),
  };
}

/** `loads` counts every visit the tab makes: a new page, back, forward or reload. */
type Tab = { id: string; pages: Page[]; cursor: number; loads: number };
const firstTab: Tab = { id: "first", pages: [homePage], cursor: 0, loads: 0 };
/** Different for every visit, so a page is fetched again each time the tab arrives at it. */
const tabKey = (tab: Tab) => `${tab.id}:${tab.loads}`;

/**
 * The browser's documents: each tab keeps its own back and forward history.
 * Internet Explorer only ever uses the first tab. `start` opens on a page other than home.
 */
export function useBrowser(start?: Page) {
  const { record } = useBrowserShelf();
  const [tabs, setTabs] = useState<Tab[]>(() => [start ? { ...firstTab, pages: [start] } : firstTab]);
  const [activeId, setActiveId] = useState(firstTab.id);
  const tab = tabs.find((item) => item.id === activeId) ?? tabs[0];
  const page = tab.pages[tab.cursor];
  const change = (update: (tab: Tab) => Tab) => setTabs((items) => items.map((item) => item.id === tab.id ? update(item) : item));
  const move = (step: number) => change((item) => {
    const cursor = Math.min(item.pages.length - 1, Math.max(0, item.cursor + step));
    return cursor === item.cursor ? item : { ...item, cursor, loads: item.loads + 1 };
  });
  const reload = () => change((item) => ({ ...item, loads: item.loads + 1 }));

  return {
    tabs: tabs.map((item) => ({ id: item.id, page: item.pages[item.cursor], loadKey: tabKey(item) })),
    activeId: tab.id,
    page,
    /** Changes whenever the page should be fetched again. */
    loadKey: tabKey(tab),
    canBack: tab.cursor > 0,
    canForward: tab.cursor < tab.pages.length - 1,
    go: (next: Page) => {
      record(next);
      if (pageAddress(next) === pageAddress(page)) return reload();
      change((item) => ({ ...item, pages: [...item.pages.slice(0, item.cursor + 1), next], cursor: item.cursor + 1, loads: item.loads + 1 }));
    },
    back: () => move(-1),
    forward: () => move(1),
    reload,
    selectTab: setActiveId,
    newTab: (first: Page = homePage) => {
      const id = crypto.randomUUID();
      setTabs((items) => [...items, { id, pages: [first], cursor: 0, loads: 0 }]);
      setActiveId(id);
    },
    closeTab: (id: string) => {
      if (tabs.length < 2) return;
      const at = tabs.findIndex((item) => item.id === id);
      const next = tabs.filter((item) => item.id !== id);
      setTabs(next);
      if (id === tab.id) setActiveId(next[Math.min(at, next.length - 1)].id);
    },
  };
}

export type WikiHit = { id: number; title: string; snippet: string };
export type WikiState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "done"; extract?: string; description?: string; hits?: WikiHit[] };

type WikiJson = { extract?: string; description?: string; query?: { search: { pageid: number; title: string; snippet?: string }[] } };
const entities: Record<string, string> = { "&quot;": "\"", "&amp;": "&", "&#039;": "'", "&lt;": "<", "&gt;": ">", "&nbsp;": " " };
const plainText = (html = "") => html.replace(/<[^>]+>/g, "").replace(/&(?:quot|amp|#039|lt|gt|nbsp);/g, (entity) => entities[entity]);

/**
 * Loads a Wikipedia article summary or search results for the page.
 * `loadKey` forces a fresh request (Refresh); `enabled` false cancels it (Stop).
 */
export function useWikipedia(page: Page, loadKey = "", enabled = true): WikiState {
  const [loaded, setLoaded] = useState<{ key: string; state: WikiState } | null>(null);
  const endpoint = !enabled ? ""
    : page.kind === "article" ? `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page.title.replaceAll(" ", "_"))}`
    : page.kind === "search" ? `https://en.wikipedia.org/w/api.php?origin=*&action=query&list=search&srnamespace=0&srlimit=8&format=json&srsearch=${encodeURIComponent(page.query)}`
    : "";
  const key = `${endpoint} ${loadKey}`;

  useEffect(() => {
    if (!endpoint) return;
    const controller = new AbortController();
    fetch(endpoint, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]), referrerPolicy: "no-referrer" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Wikipedia request failed");
        const json = await response.json() as WikiJson;
        setLoaded({
          key,
          state: {
            status: "done",
            extract: json.extract,
            description: json.description,
            hits: json.query?.search.map((hit) => ({ id: hit.pageid, title: hit.title, snippet: plainText(hit.snippet) })),
          },
        });
      })
      .catch(() => { if (!controller.signal.aborted) setLoaded({ key, state: { status: "error" } }); });
    return () => controller.abort();
  }, [endpoint, key]);

  if (!endpoint) return { status: "idle" };
  return loaded?.key === key ? loaded.state : { status: "loading" };
}

/* --- Places (Maps and Weather) --------------------------------------------- */

export type { Place };
export { homePlace };

export const placeName = (place: Place) => [place.name, place.admin1 && place.admin1 !== place.name ? place.admin1 : "", place.country].filter(Boolean).join(", ");
export const placeRegion = (place: Place) => [place.admin1 && place.admin1 !== place.name ? place.admin1 : "", place.country].filter(Boolean).join(", ");

const degrees = (value: number, positive: string, negative: string) => `${Math.abs(value).toFixed(2)}° ${value >= 0 ? positive : negative}`;
export const placeLatitude = (place: Place) => degrees(place.latitude, "N", "S");
export const placeLongitude = (place: Place) => degrees(place.longitude, "E", "W");
export const placeCoordinates = (place: Place) => `${placeLatitude(place)}, ${placeLongitude(place)}`;

const defaultPlaces: Place[] = [
  homePlace,
  { id: 5128581, name: "New York", admin1: "New York", country: "United States", latitude: 40.71427, longitude: -74.00597 },
  { id: 2643743, name: "London", admin1: "England", country: "United Kingdom", latitude: 51.50853, longitude: -0.12574 },
  { id: 1850147, name: "Tokyo", admin1: "Tokyo", country: "Japan", latitude: 35.6895, longitude: 139.69171 },
];
const noPlaces: Place[] = [];
const readPlaces = listOf<Place>((item) => typeof item.id === "number" && typeof item.name === "string" && Number.isFinite(item.latitude) && Number.isFinite(item.longitude));

/** The visitor's saved places: the city list in Weather and the favourites in Maps. */
export function usePlaces() {
  const [places, setPlaces] = useLibraryStorage("places", defaultPlaces, readPlaces);
  return {
    places,
    isSaved: (place: Place) => places.some((item) => item.id === place.id),
    save: (place: Place) => setPlaces((items) => items.some((item) => item.id === place.id) ? items : [...items, place]),
    remove: (place: Place) => setPlaces((items) => items.filter((item) => item.id !== place.id)),
    restore: () => setPlaces(defaultPlaces),
  };
}

/** Maps and Weather can open each other on a place: it travels as the window's payload. */
export const placePayload = (place: Place) => JSON.stringify(place);
export function parsePlace(payload?: string): Place | null {
  if (!payload) return null;
  try {
    const place = JSON.parse(payload) as Partial<Place>;
    return typeof place.id === "number" && typeof place.name === "string" && Number.isFinite(place.latitude) && Number.isFinite(place.longitude) ? place as Place : null;
  } catch {
    return null;
  }
}

export type PlaceSearch = ReturnType<typeof usePlaceSearch>;

/** City search by name (Open-Meteo geocoding). Runs when the form is submitted. */
export function usePlaceSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [status, setStatus] = useState<"idle" | "pending" | "done" | "empty" | "error">("idle");
  const request = useRef<AbortController | null>(null);
  const ready = query.trim().length >= 2;

  const reset = () => {
    request.current?.abort();
    setQuery("");
    setResults([]);
    setStatus("idle");
  };
  const search = async () => {
    if (!ready) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setResults([]);
    setStatus("pending");
    try {
      const endpoint = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=6&language=en`;
      const response = await fetch(endpoint, { referrerPolicy: "no-referrer", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]) });
      if (!response.ok) throw new Error("Place lookup failed");
      const data = await response.json() as { results?: Place[] };
      const found = (data.results ?? []).map(({ id, name, admin1, country, latitude, longitude }) => ({ id, name, admin1, country, latitude, longitude }));
      setResults(found);
      setStatus(found.length ? "done" : "empty");
    } catch {
      if (!controller.signal.aborted) setStatus("error");
    }
  };
  const message = status === "pending" ? "Finding places…" : status === "empty" ? "No matching places." : status === "error" ? "Place search is unavailable." : "";

  return { query, setQuery, results, status, message, ready, search, reset };
}

/* --- Maps ------------------------------------------------------------------ */

export const mapLayers = [
  { id: "mapnik", label: "Standard" },
  { id: "cyclosm", label: "Cycling" },
  { id: "transportmap", label: "Transit" },
  { id: "hot", label: "Humanitarian" },
] as const;
export type MapLayer = typeof mapLayers[number]["id"];

const ZOOM_MIN = 3, ZOOM_MAX = 17, ZOOM_START = 12;

/** Addresses and facts for the map of a place at a zoom level. */
export function mapView(place: Place, zoom: number, layer: MapLayer) {
  const { latitude: lat, longitude: lng } = place;
  const scale = 2 ** (ZOOM_START - zoom);
  const dLng = Math.min(170, 0.072 * scale), dLat = Math.min(80, 0.043 * scale);
  const bbox = [Math.max(-180, lng - dLng), Math.max(-85, lat - dLat), Math.min(180, lng + dLng), Math.min(85, lat + dLat)];
  const widthKm = (bbox[2] - bbox[0]) * 111.32 * Math.cos(lat * Math.PI / 180);
  return {
    embed: `https://www.openstreetmap.org/export/embed.html?bbox=${bbox.join(",")}&layer=${layer}&marker=${lat},${lng}`,
    link: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=${zoom}/${lat}/${lng}`,
    /** Roughly how much ground the map shows from left to right. */
    width: widthKm >= 10 ? `${Math.round(widthKm).toLocaleString("en-US")} km` : widthKm >= 1 ? `${widthKm.toFixed(1)} km` : `${Math.round(widthKm * 1000)} m`,
  };
}

/** Everything the two map programs share: the place on show, zoom, map style, pins and recent places. */
export function useAtlas(payload?: string) {
  const saved = usePlaces();
  const [recents, setRecents] = useLibraryStorage("map-recents", noPlaces, readPlaces);
  const [place, setPlace] = useState(() => parsePlace(payload) ?? homePlace);
  const [zoom, setZoom] = useState(ZOOM_START);
  const [layer, setLayer] = useState<MapLayer>("mapnik");
  const pinned = saved.isSaved(place);

  return {
    place,
    zoom,
    layer,
    setLayer,
    view: mapView(place, zoom, layer),
    pins: saved.places,
    recents,
    pinned,
    canZoomIn: zoom < ZOOM_MAX,
    canZoomOut: zoom > ZOOM_MIN,
    zoomIn: () => setZoom((value) => Math.min(ZOOM_MAX, value + 1)),
    zoomOut: () => setZoom((value) => Math.max(ZOOM_MIN, value - 1)),
    /** Shows a place. Places found by searching are remembered under Recents. */
    show: (next: Place, remember = false) => {
      setPlace(next);
      setZoom(ZOOM_START);
      if (remember) setRecents((items) => [next, ...items.filter((item) => item.id !== next.id)].slice(0, 5));
    },
    togglePin: () => pinned ? saved.remove(place) : saved.save(place),
    removePin: saved.remove,
    clearRecents: () => setRecents(noPlaces),
  };
}

/* --- Weather --------------------------------------------------------------- */

export type Forecast = {
  /** When this forecast was fetched. */
  at: number;
  current: {
    time: string; temperature_2m: number; apparent_temperature: number; weather_code: number; is_day: number;
    relative_humidity_2m: number; wind_speed_10m: number; wind_direction_10m: number; precipitation: number; pressure_msl: number;
  };
  hourly: { time: string[]; temperature_2m: number[]; weather_code: number[]; is_day: number[]; precipitation_probability: number[] };
  daily: {
    time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[];
    sunrise: string[]; sunset: string[]; precipitation_probability_max: number[]; uv_index_max: number[];
  };
};
export type ForecastEntry = { status: "loading" | "ready" | "failed"; forecast?: Forecast };

// Forecasts are kept for the visit, so switching city or desktop does not fetch again.
let forecasts: Record<number, ForecastEntry> = {};
const noForecasts: Record<number, ForecastEntry> = {};
const watchers = new Set<() => void>();
const FRESH_MS = 10 * 60_000;

function putForecasts(places: Place[], entry: (place: Place, index: number) => ForecastEntry) {
  forecasts = { ...forecasts, ...Object.fromEntries(places.map((place, index) => [place.id, entry(place, index)])) };
  watchers.forEach((watcher) => watcher());
}

/** Fetches the forecast for every place that needs one, in a single request. `force` is the Refresh button. */
export function loadForecasts(places: Place[], force = false) {
  const now = Date.now();
  const wanted = places.filter((place, index) => {
    if (places.findIndex((item) => item.id === place.id) !== index) return false;
    const entry = forecasts[place.id];
    if (entry?.status === "loading") return false;
    return force || !entry || (entry.forecast ? now - entry.forecast.at > FRESH_MS : false);
  }).slice(0, 12);
  if (!wanted.length) return;
  putForecasts(wanted, (place) => ({ status: "loading", forecast: forecasts[place.id]?.forecast }));

  const parameters = new URLSearchParams({
    latitude: wanted.map((place) => place.latitude).join(","),
    longitude: wanted.map((place) => place.longitude).join(","),
    timezone: "auto",
    forecast_days: "10",
    current: "temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation,pressure_msl",
    hourly: "temperature_2m,weather_code,is_day,precipitation_probability",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max",
  });
  fetch(`https://api.open-meteo.com/v1/forecast?${parameters}`, { signal: AbortSignal.timeout(10000), referrerPolicy: "no-referrer" })
    .then(async (response) => {
      if (!response.ok) throw new Error("Forecast request failed");
      const json = await response.json() as Forecast | Forecast[];
      const list = Array.isArray(json) ? json : [json];
      if (list.length !== wanted.length || list.some((item) => !item.current || !item.hourly || !item.daily)) throw new Error("Forecast unavailable");
      const at = Date.now();
      putForecasts(wanted, (_, index) => ({ status: "ready", forecast: { ...list[index], at } }));
    })
    .catch(() => putForecasts(wanted, (place) => ({ status: "failed", forecast: forecasts[place.id]?.forecast })));
}

const watchForecasts = (watcher: () => void) => {
  watchers.add(watcher);
  return () => { watchers.delete(watcher); };
};

/** Live forecasts by place id, loading any that are missing. */
export function useForecasts(places: Place[]) {
  const all = useSyncExternalStore(watchForecasts, () => forecasts, () => noForecasts);
  useEffect(() => loadForecasts(places), [places]);
  return all;
}

export type Sky = "clear" | "partly" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "thunder";

/** Which weather picture fits a WMO weather code. */
export function skyOf(code: number): Sky {
  if (code <= 1) return "clear";
  if (code === 2) return "partly";
  if (code === 3) return "cloudy";
  if (code <= 48) return "fog";
  if (code <= 57) return "drizzle";
  if (code <= 67 || (code >= 80 && code <= 82)) return "rain";
  if (code <= 86) return "snow";
  return "thunder";
}

export const conditionText = (code: number) => code === 1 ? "Mostly Clear" : code === 2 ? "Partly Cloudy" : conditions(code);

export const toUnit = (celsiusValue: number, celsius: boolean) => Math.round(celsius ? celsiusValue : celsiusValue * 1.8 + 32);
export const windText = (kmh: number, celsius: boolean) => celsius ? `${Math.round(kmh)} km/h` : `${Math.round(kmh * 0.6214)} mph`;
export const compass = (degreesFrom: number) => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(degreesFrom / 45) % 8];
export const uvText = (index: number) => index < 3 ? "Low" : index < 6 ? "Moderate" : index < 8 ? "High" : index < 11 ? "Very High" : "Extreme";

/** "2026-12-01T17:00" as "5 PM", or "5:12 PM" with minutes. Forecast times are already local to the place. */
export function clockText(iso: string, minutes = false) {
  const hour = Number(iso.slice(11, 13));
  return `${hour % 12 || 12}${minutes ? `:${iso.slice(14, 16)}` : ""} ${hour < 12 ? "AM" : "PM"}`;
}

export const timeText = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** The coming hours, starting with the current one. */
export function comingHours(forecast: Forecast, count = 24) {
  const { hourly, current } = forecast;
  const start = Math.max(0, hourly.time.findIndex((time) => time.slice(0, 13) >= current.time.slice(0, 13)));
  return hourly.time.slice(start, start + count).map((time, offset) => {
    const index = start + offset;
    return {
      time,
      label: offset === 0 ? "Now" : clockText(time),
      temperature: offset === 0 ? current.temperature_2m : hourly.temperature_2m[index],
      code: offset === 0 ? current.weather_code : hourly.weather_code[index],
      day: (offset === 0 ? current.is_day : hourly.is_day[index]) === 1,
      rain: hourly.precipitation_probability?.[index] ?? 0,
    };
  });
}

/** One row per forecast day. */
export function comingDays(forecast: Forecast) {
  const { daily } = forecast;
  return daily.time.map((date, index) => ({
    date,
    label: index === 0 ? "Today" : new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" }),
    long: new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }),
    code: daily.weather_code[index],
    low: daily.temperature_2m_min[index],
    high: daily.temperature_2m_max[index],
    rain: daily.precipitation_probability_max?.[index] ?? 0,
    sunrise: daily.sunrise[index],
    sunset: daily.sunset[index],
    uv: daily.uv_index_max?.[index] ?? 0,
  }));
}

/** Everything the two weather programs share: the city list, the city on show, units and forecasts. */
export function useWeather(payload?: string) {
  const saved = usePlaces();
  const [celsius, setCelsius] = useLibraryStorage("celsius", true);
  const [place, setPlace] = useState(() => parsePlace(payload) ?? homePlace);
  // The city on show is fetched together with the saved ones.
  const wanted = useMemo(() => saved.places.some((item) => item.id === place.id) ? saved.places : [place, ...saved.places], [saved.places, place]);
  const all = useForecasts(wanted);
  const entry = all[place.id];

  return {
    place,
    setPlace,
    places: saved.places,
    isSaved: saved.isSaved(place),
    save: () => saved.save(place),
    savePlace: saved.save,
    remove: (target: Place) => {
      saved.remove(target);
      if (target.id === place.id) setPlace(saved.places.find((item) => item.id !== target.id) ?? homePlace);
    },
    celsius,
    setCelsius,
    unit: celsius ? "°C" : "°F",
    degrees: (value: number) => `${toUnit(value, celsius)}°`,
    all,
    forecast: entry?.forecast ?? null,
    loading: !entry || entry.status === "loading",
    failed: entry?.status === "failed",
    refresh: () => loadForecasts(wanted, true),
  };
}

/* --- Stocks ---------------------------------------------------------------- */

// Sample prices only: twelve month-end values per company, shared with the desktop widget.
const market: Record<string, { name: string; values: readonly number[] }> = tickers;
export const allSymbols = Object.keys(market);

export const stockRanges = [
  { id: "1M", label: "1 Month", months: 1 },
  { id: "3M", label: "3 Months", months: 3 },
  { id: "6M", label: "6 Months", months: 6 },
  { id: "1Y", label: "1 Year", months: 11 },
] as const;
export type StockRange = typeof stockRanges[number]["id"];

const STEPS = 20; // sample "trading days" drawn between two month-end values
const detailed = new Map<string, number[]>();

/** The month-end values with a steady, made-up daily wiggle between them, so charts look like charts. */
function detail(symbol: string) {
  const cached = detailed.get(symbol);
  if (cached) return cached;
  const { values } = market[symbol];
  let seed = [...symbol].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) >>> 0;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32 - 0.5;
  };
  const points = [values[0]];
  for (let month = 1; month < values.length; month++) {
    const from = values[month - 1], to = values[month];
    const steps = Array.from({ length: STEPS }, random);
    const drift = steps.reduce((sum, value) => sum + value, 0);
    let walk = 0;
    for (let step = 1; step <= STEPS; step++) {
      walk += steps[step - 1];
      // Subtracting the drift brings the wiggle back to zero at each month end.
      const wiggle = (walk - drift * step / STEPS) * 0.016 * (from + to) / 2;
      points.push(Math.round((from + (to - from) * step / STEPS + wiggle) * 100) / 100);
    }
  }
  detailed.set(symbol, points);
  return points;
}

/** Chart points for a symbol over a range. The last point is the latest price. */
export function stockSeries(symbol: string, range: StockRange) {
  const months = stockRanges.find((item) => item.id === range)?.months ?? 11;
  return market[symbol] ? detail(symbol).slice(-(months * STEPS + 1)) : [];
}

/** The date a chart point stands for, counting back from today. */
export function seriesDate(today: string, fromEnd: number, long = false) {
  const date = new Date(`${today}T12:00:00`);
  date.setDate(date.getDate() - Math.round(fromEnd * 365 / (12 * STEPS)));
  return date.toLocaleDateString("en-US", long ? { month: "short", day: "numeric", year: "numeric" } : { month: "short", day: "numeric" });
}

export type Quote = ReturnType<typeof makeQuote>;

function makeQuote(symbol: string) {
  const { name, values } = market[symbol];
  const last = values[values.length - 1], previous = values[values.length - 2];
  const year = detail(symbol);
  return {
    symbol,
    name,
    values,
    last,
    previous,
    change: last - previous,
    percent: (last - previous) / previous * 100,
    up: last >= previous,
    yearHigh: Math.max(...year),
    yearLow: Math.min(...year),
  };
}

export const quoteOf = (symbol: string) => market[symbol] ? makeQuote(symbol) : null;
export const price = (value: number) => value.toFixed(2);
export const signed = (value: number, suffix = "") => `${value >= 0 ? "+" : "−"}${Math.abs(value).toFixed(2)}${suffix}`;

/** Today's date as a key, read in the browser only. Empty on the server. */
export function useTodayKey() {
  return useSyncExternalStore(watchDay, () => dayKey(new Date()), () => "");
}
const watchDay = (onChange: () => void) => {
  const id = setInterval(onChange, 60_000);
  return () => clearInterval(id);
};

/** The watchlist, shared by both stock programs and the desktop widget. */
export function useWatchlist() {
  const [stored, setStored] = useLibraryStorage<string[]>("stocks", defaultWatchlist);
  const watchlist = useMemo(() => stored.filter((symbol) => Object.hasOwn(market, symbol)), [stored]);
  return {
    watchlist,
    quotes: useMemo(() => watchlist.map(makeQuote), [watchlist]),
    available: allSymbols.filter((symbol) => !watchlist.includes(symbol)),
    add: (symbol: string) => setStored((items) => items.includes(symbol) || !Object.hasOwn(market, symbol) ? items : [...items, symbol]),
    remove: (symbol: string) => setStored((items) => items.filter((item) => item !== symbol)),
    /** Moves a symbol one place up (-1) or down (1). */
    move: (symbol: string, by: -1 | 1) => setStored((items) => {
      const from = items.indexOf(symbol), to = from + by;
      if (from < 0 || to < 0 || to >= items.length) return items;
      const next = [...items];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    }),
    restore: () => setStored(defaultWatchlist),
  };
}

/** Where to draw a line chart of `values` in a 100 by 100 box, with tidy axis values. */
export function chartShape(values: number[]) {
  const min = Math.min(...values), max = Math.max(...values);
  const span = Math.max(max - min, 0.5);
  const rough = span / 4, power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((size) => size >= rough) ?? rough;
  const low = Math.floor((min - span * 0.06) / step) * step, high = Math.ceil((max + span * 0.06) / step) * step;
  const x = (index: number) => values.length > 1 ? index / (values.length - 1) * 100 : 50;
  const y = (value: number) => (high - value) / (high - low) * 100;
  const ticks: number[] = [];
  for (let value = low; value <= high + step / 2; value += step) ticks.push(value);
  return { min, max, low, high, x, y, ticks, line: values.map((value, index) => `${x(index).toFixed(2)},${y(value).toFixed(2)}`).join(" ") };
}
