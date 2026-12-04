import { useCallback, useSyncExternalStore, type SetStateAction } from "react";

const PREFIX = "portfolio-library:";

/**
 * Checks a parsed value for an app whose fallback cannot describe its shape.
 * Returns the value to use (it may drop bad parts), or undefined to use the fallback.
 */
export type Reader<T> = (value: unknown) => T | undefined;

/** A reader for a saved list: keeps the items that are objects and pass `check`, and drops the rest. */
export function listOf<T>(check: (item: Record<string, unknown>) => boolean): Reader<T[]> {
  return (value) => (Array.isArray(value) ? value.filter((item) => isRecord(item) && check(item)) : undefined);
}

/** Values that could not be written (storage full or blocked). They last until the tab closes. */
const volatile = new Map<string, string>();
/** What storage holds for each key, read once and kept in step by writes and storage events. */
const raws = new Map<string, string | null>();
/** Parsed values for each key, one for every fallback it has been read with. */
const parsed = new Map<string, Map<unknown, unknown>>();
const listeners = new Map<string, Set<() => void>>();

function readRaw(key: string) {
  if (!raws.has(key)) {
    let raw = volatile.get(key) ?? null;
    if (raw === null) {
      try {
        raw = localStorage.getItem(key);
      } catch {
        // Storage is blocked. The fallback is used.
      }
    }
    raws.set(key, raw);
  }
  return raws.get(key) ?? null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const kind = (value: unknown) => (Array.isArray(value) ? "array" : value === null ? "null" : typeof value);

/**
 * Keeps a stored value only where it has the same shape as the fallback: arrays stay arrays
 * and primitives keep their type. Plain objects are laid over the defaults, so a key added
 * in a later release always exists, and a key of the wrong type goes back to its default.
 * A null fallback says nothing about the shape, so those callers pass a reader.
 */
function conform<T>(value: unknown, fallback: T): T {
  if (fallback === null || fallback === undefined) return value as T;
  if (Array.isArray(fallback)) {
    if (!Array.isArray(value)) return fallback;
    // No list here holds nothing-values, and one would crash the app that maps over it.
    // A default list with entries also says what kind its entries are. Lists of records pass a reader.
    const sample = fallback.length ? kind(fallback[0]) : null;
    const kept = value.filter((item) => item !== null && item !== undefined && (!sample || kind(item) === sample));
    return (kept.length === value.length ? value : kept) as T;
  }
  if (!isRecord(fallback)) return kind(value) === kind(fallback) ? (value as T) : fallback;
  if (!isRecord(value)) return fallback;
  const merged: Record<string, unknown> = { ...fallback, ...value };
  for (const [key, standard] of Object.entries(fallback)) {
    if (standard !== null && standard !== undefined && kind(merged[key]) !== kind(standard)) merged[key] = standard;
  }
  return merged as T;
}

function decode<T>(raw: string | null, fallback: T, reader?: Reader<T>): T {
  if (raw === null) return fallback;
  try {
    const value: unknown = JSON.parse(raw);
    if (value === null || value === undefined) return fallback;
    return reader ? reader(value) ?? fallback : conform(value, fallback);
  } catch {
    return fallback;
  }
}

/** The parsed value for a key. Parsing happens once per change, not once per render. */
function readValue<T>(key: string, fallback: T, reader?: Reader<T>): T {
  let values = parsed.get(key);
  if (!values) parsed.set(key, (values = new Map()));
  if (!values.has(fallback)) values.set(fallback, decode(readRaw(key), fallback, reader));
  return values.get(fallback) as T;
}

const notify = (key: string) => listeners.get(key)?.forEach((listener) => listener());

/** Drops what is remembered about a key (or every key) and tells the hooks reading it. */
function refresh(key: string | null) {
  if (key === null) {
    raws.clear();
    parsed.clear();
    [...listeners.keys()].forEach(notify);
  } else {
    raws.delete(key);
    parsed.delete(key);
    notify(key);
  }
}

// Another tab wrote, or Disk Utility erased items (its event carries no key, meaning all of them).
let watching = false;
function watchStorage() {
  if (watching) return;
  watching = true;
  window.addEventListener("storage", (event) => {
    if (event.key === null || event.key.startsWith(PREFIX)) refresh(event.key);
  });
}

function subscribe(key: string, listener: () => void) {
  watchStorage();
  let set = listeners.get(key);
  if (!set) listeners.set(key, (set = new Set()));
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}

/**
 * A value saved in this browser under `name`, shared by every component that reads it.
 * `fallback` must be a module-level constant: it is the default, the shape that stored
 * data is checked against, and part of the cache key. Pass `reader` (also a module-level
 * constant) when the fallback cannot describe the shape: a null fallback, or a list whose
 * items need checking. Every caller of one name should pass the same pair.
 */
export function useLibraryStorage<T>(name: string, fallback: T, reader?: Reader<T>) {
  const key = PREFIX + name;
  const value = useSyncExternalStore(
    useCallback((listener: () => void) => subscribe(key, listener), [key]),
    () => readValue(key, fallback, reader),
    () => fallback,
  );
  const setValue = useCallback((change: SetStateAction<T>) => {
    const next = typeof change === "function"
      ? (change as (value: T) => T)(readValue(key, fallback, reader))
      : change;
    const serialized = JSON.stringify(next);
    // Writing what is already there changes nothing, so readers keep the object they have.
    if (serialized === readRaw(key)) return;
    try {
      localStorage.setItem(key, serialized);
      volatile.delete(key);
    } catch {
      volatile.set(key, serialized);
    }
    raws.set(key, serialized);
    parsed.delete(key);
    notify(key);
  }, [key, fallback, reader]);

  return [value, setValue] as const;
}

const preferences = {
  /** "lab" is a gradient made in the Lab (see components/desktop/labWallpaper.ts). */
  wallpaper: "portrait" as "portrait" | "coast" | "lab",
  magnification: true,
  os: "mac" as "mac" | "win98",
  /** Hovering the portrait wallpaper shows a childhood photo beneath it. */
  timeMachine: true,
  showWidgets: true,
};

export function useDesktopPreferences() {
  return useLibraryStorage("desktop", preferences);
}
