import { useId, type ReactNode } from "react";
import { customIcons } from "@/data/content";
import { labToolOf, type LibraryAppId } from "./appCatalog";
import { useNowMinutes, useNowSeconds } from "./hooks";
import { DockIcon } from "./icons";
import { useWin98 } from "./os";

/** "lab" is the Lab stack in the dock. */
type LibraryIconId = LibraryAppId | "launchpad" | "lab";
/** `u` makes a gradient id unique to this icon instance. */
type Tile = { top: string; bottom: string; art: (u: (name: string) => string) => ReactNode };

// Colours are tuned to sit beside the Dock artwork: bright, saturated
// gradients with large, clean white glyphs.

function gearPath(teeth: number, outer: number, inner: number) {
  const step = (Math.PI * 2) / teeth;
  const at = (r: number, a: number) => `${(32 + r * Math.sin(a)).toFixed(2)} ${(32 - r * Math.cos(a)).toFixed(2)}`;
  const points = Array.from({ length: teeth }, (_, i) => {
    const a = i * step;
    return [at(inner, a - step * 0.3), at(outer, a - step * 0.16), at(outer, a + step * 0.16), at(inner, a + step * 0.3)].join("L");
  });
  return `M${points.join("L")}Z`;
}

const GEAR = gearPath(12, 25, 20.5);

function CalendarDate() {
  const minutes = useNowMinutes();
  const date = minutes === null ? null : new Date(minutes * 60_000);
  return <>
    <text x="32" y="19" textAnchor="middle" fontSize="9.5" fontWeight="700" letterSpacing=".4" fill="#ff3b30">{date?.toLocaleDateString("en", { weekday: "short" }).toUpperCase()}</text>
    <text x="32" y="50" textAnchor="middle" fontSize="31" fontWeight="500" letterSpacing="-1" fill="#1d1d1f">{date?.getDate()}</text>
  </>;
}

function ClockHands() {
  const seconds = useNowSeconds();
  const date = seconds === null ? null : new Date(seconds * 1000);
  const hour = ((date?.getHours() ?? 10) % 12) * 30 + (date?.getMinutes() ?? 0) * 0.5;
  const minute = (date?.getMinutes() ?? 8) * 6;
  const second = (date?.getSeconds() ?? 30) * 6;
  return <>
    <circle cx="32" cy="32" r="25" fill="#fff" />
    {Array.from({ length: 12 }, (_, index) => <path key={index} d={index % 3 === 0 ? "M32 9.5v4.5" : "M32 9.5v2.5"} transform={`rotate(${index * 30} 32 32)`} stroke="#1d1d1f" strokeWidth={index % 3 === 0 ? 2 : 1.4} strokeLinecap="round" />)}
    <path d="M32 33V19" transform={`rotate(${hour} 32 32)`} stroke="#1d1d1f" strokeWidth="3" strokeLinecap="round" />
    <path d="M32 34V13" transform={`rotate(${minute} 32 32)`} stroke="#1d1d1f" strokeWidth="2" strokeLinecap="round" />
    <path d="M32 37V12" transform={`rotate(${second} 32 32)`} stroke="#ff9500" strokeWidth="1.1" strokeLinecap="round" />
    <circle cx="32" cy="32" r="2.2" fill="#ff9500" />
  </>;
}

/** A soft white-to-tint fill for glyphs, so they read as lit from above. */
function Glyph({ id, tint }: { id: string; tint: string }) {
  return (
    <linearGradient id={id} x2="0" y2="1">
      <stop stopColor="#fff" />
      <stop offset="1" stopColor={tint} />
    </linearGradient>
  );
}

const tiles: Record<LibraryIconId, Tile> = {
  launchpad: { top: "#f3f6ff", bottom: "#9faed1", art: () => <>
    {["#66a5f7", "#86ceaa", "#9478e8", "#f6bb69", "#737eea", "#f78596", "#7897d2", "#aacdff", "#667baf"].map((color, index) => <rect key={color} x={14 + index % 3 * 13} y={14 + Math.floor(index / 3) * 13} width="10" height="10" rx="3" fill={color} />)}
  </> },
  safari: { top: "#ffffff", bottom: "#dfe6f2", art: (u) => <>
    <defs><linearGradient id={u("dial")} x2="0" y2="1"><stop stopColor="#2fc0ff" /><stop offset="1" stopColor="#0a5ff0" /></linearGradient></defs>
    <circle cx="32" cy="32" r="25" fill={`url(#${u("dial")})`} />
    <circle cx="32" cy="32" r="21.5" fill="none" stroke="#fff" strokeWidth="2.2" strokeDasharray="1 3.2" opacity=".8" />
    <path d="m45 19-9.5 17.5L27.5 28Z" fill="#ff3347" /><path d="m19 45 8.5-17 8 8.5Z" fill="#fff" />
    <circle cx="32" cy="32" r="2" fill="#fff" />
  </> },
  maps: { top: "#e9f9de", bottom: "#a0e0a8", art: () => <>
    <path d="M0 13 16 6l16 7 16-7 16 7v51H0Z" fill="#c2f0a0" />
    <path d="M0 48 18 32l17 8 29-17v41H0Z" fill="#55c8f5" />
    <path d="M0 21 19 34l19-10 26 12M16 0l9 23-9 41M47 0 34 24l14 40" stroke="#fff" strokeWidth="4" fill="none" />
    <path d="M7 60 23 34l41-14" stroke="#ffc52e" strokeWidth="4" fill="none" />
    <path d="M48 22c0 6-7 13-7 13s-7-7-7-13a7 7 0 1 1 14 0Z" fill="#ff3347" /><circle cx="41" cy="22" r="2.7" fill="white" />
  </> },
  weather: { top: "#3ab8ff", bottom: "#0f62ee", art: (u) => <>
    <defs><linearGradient id={u("sun")} x2="0" y2="1"><stop stopColor="#ffe45c" /><stop offset="1" stopColor="#ffb800" /></linearGradient><Glyph id={u("cloud")} tint="#e2efff" /></defs>
    <circle cx="38.5" cy="25" r="13" fill={`url(#${u("sun")})`} />
    <path d="M10 41a8 8 0 0 1 8-8h1.5a10 10 0 0 1 18-3.5A8 8 0 1 1 42 49H18a8 8 0 0 1-8-8Z" fill={`url(#${u("cloud")})`} />
  </> },
  stocks: { top: "#2b2e37", bottom: "#0b0c10", art: (u) => <>
    <defs><linearGradient id={u("fill")} x2="0" y2="1"><stop stopColor="#30d158" stopOpacity=".35" /><stop offset="1" stopColor="#30d158" stopOpacity="0" /></linearGradient></defs>
    <path d="M9 18h46M9 31h46M9 44h46" fill="none" stroke="#fff" strokeWidth="1" opacity=".14" />
    <path d="m9 46 10-11 8 4 7-14 9 5 12-12v34H9Z" fill={`url(#${u("fill")})`} />
    <path d="m9 46 10-11 8 4 7-14 9 5 12-12" fill="none" stroke="#34e06a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="55" cy="18" r="3.2" fill="#9dffb9" />
  </> },
  messages: { top: "#62f27a", bottom: "#0dbf3f", art: (u) => <>
    <defs><Glyph id={u("g")} tint="#e5fbe9" /></defs>
    <path d="M32 13c12.7 0 23 7.6 23 17s-10.3 17-23 17c-2.6 0-5.2-.3-7.6-1-2.5 2.3-6.1 3.9-10.4 4.2 1.9-1.9 3.2-4.1 3.6-6.6C12.5 40.6 9 35.6 9 30c0-9.4 10.3-17 23-17Z" fill={`url(#${u("g")})`} />
  </> },
  contacts: { top: "#f0aa74", bottom: "#c4642f", art: () => <>
    <rect x="13" y="10" width="34" height="45" rx="5" fill="#fff6ea" />
    <path d="M45 17h7a1.5 1.5 0 0 1 0 8h-7zm0 12h7a1.5 1.5 0 0 1 0 8h-7zm0 12h7a1.5 1.5 0 0 1 0 8h-7z" fill="#8a3f1c" />
    <circle cx="30" cy="27" r="6.5" fill="#e0895a" /><path d="M18.5 44a11.5 9.5 0 0 1 23 0Z" fill="#e0895a" />
  </> },
  facetime: { top: "#4ee87a", bottom: "#07b043", art: (u) => <>
    <defs><Glyph id={u("g")} tint="#dcf9e4" /></defs>
    <rect x="9" y="19" width="32" height="26" rx="7.5" fill={`url(#${u("g")})`} />
    <path d="M43.5 28.6 51.8 22.7c1.7-1.2 4.2 0 4.2 2.1v14.4c0 2.1-2.5 3.3-4.2 2.1l-8.3-5.9Z" fill={`url(#${u("g")})`} />
  </> },
  calendar: { top: "#ffffff", bottom: "#eceff5", art: () => <CalendarDate /> },
  reminders: { top: "#ffffff", bottom: "#e6ebf4", art: () => <>
    {["#ff9500", "#0a84ff", "#ff3b30"].map((color, i) => <g key={color}>
      <circle cx="16" cy={19 + i * 13} r="5" fill={color} /><circle cx="16" cy={19 + i * 13} r="2.6" fill="#fff" />
      <path d={`M26 ${19 + i * 13}h24`} stroke="#c3cad6" strokeWidth="2.5" strokeLinecap="round" />
    </g>)}
  </> },
  freeform: { top: "#ffffff", bottom: "#dfe9fb", art: () => <>
    <path d="M14 42c2-14 9-20 19-20 9 0 10 12 1 14-8 2-10-10-1-15 10-6 17-2 19 4" fill="none" stroke="#3d8bff" strokeWidth="5" strokeLinecap="round" />
    <path d="m20 45 25-25 6 6-25 25-9 2Z" fill="#ff4f9a" /><path d="m43 22 5-5q2-2 4 0l3 3q2 2 0 4l-6 4Z" fill="#b445e0" />
  </> },
  textedit: { top: "#ffffff", bottom: "#cddcf0", art: () => <>
    <rect x="14" y="9" width="33" height="45" rx="4" fill="#fff" stroke="#d9e2ee" strokeWidth="1" />
    <path d="M20 18h20m-20 8h20m-20 8h20m-20 8h13" stroke="#aebdd2" strokeWidth="2" strokeLinecap="round" />
    <path d="m33 43 16-17 5 5-16 17-8 3Z" fill="#1f6fe6" /><path d="m46 28 4-4q2-2 4 0l2 2q2 2 0 4l-4 4Z" fill="#62b5ff" />
  </> },
  voice: { top: "#2f3546", bottom: "#101219", art: () => <>
    <path d="M7 32h50" stroke="#ff5f87" strokeWidth="1" opacity=".55" />
    {[7, 15, 28, 39, 18, 32, 23, 10, 5].map((height, index) => <path key={index} d={`M${12 + index * 5} ${32 - height / 2}v${height}`} stroke={index < 5 ? "#ff4f7b" : "#b77bff"} strokeWidth="2.6" strokeLinecap="round" />)}
  </> },
  music: { top: "#ff6c8a", bottom: "#f5214c", art: (u) => <>
    <defs><Glyph id={u("g")} tint="#ffe3ea" /></defs>
    <g fill={`url(#${u("g")})`}>
      <path d="M26 17.5 48 12.6v6.2L26 23.7Z" />
      <rect x="26" y="17.5" width="3.2" height="27" rx="1" />
      <rect x="44.8" y="13" width="3.2" height="26" rx="1" />
      <ellipse cx="22.6" cy="44.3" rx="6.8" ry="5.2" transform="rotate(-20 22.6 44.3)" />
      <ellipse cx="41.4" cy="39.4" rx="6.8" ry="5.2" transform="rotate(-20 41.4 39.4)" />
    </g>
  </> },
  podcasts: { top: "#d48bff", bottom: "#8836ee", art: () => <>
    <path d="M21 46a18 18 0 1 1 22 0m-17-6a11 11 0 1 1 12 0" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
    <circle cx="32" cy="25" r="4.2" fill="#fff" /><path d="M27 35q5-4 10 0l-2 15q-3 3-6 0Z" fill="#fff" />
  </> },
  tv: { top: "#2b2e37", bottom: "#0b0c10", art: (u) => <>
    <defs><linearGradient id={u("screen")} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#3d8bff" /><stop offset="1" stopColor="#8a4dff" /></linearGradient></defs>
    <rect x="10" y="13" width="44" height="32" rx="6" fill={`url(#${u("screen")})`} stroke="#fff" strokeWidth="2.4" />
    <path d="m28.5 22.5 12.5 6.5-12.5 6.5Z" fill="#fff" /><path d="M24 52h16" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
  </> },
  books: { top: "#ffb02e", bottom: "#ff6a00", art: () => <>
    <path d="M11 15q12-4 21 5 9-9 21-5v31q-12-4-21 4-9-8-21-4Z" fill="#fff" />
    <path d="M32 21v27m-16-25 10 2m-10 5 10 2m12-6 10-2m-10 9 10-2" stroke="#ffb35c" strokeWidth="1.6" strokeLinecap="round" />
  </> },
  appstore: { top: "#36b6ff", bottom: "#0a5ff0", art: () => <>
    <g fill="none" stroke="#fff" strokeWidth="5.4" strokeLinecap="round">
      <path d="M21.5 46.5 34.5 22" />
      <path d="M29.5 22 37 36m3.5 6.5 2 4" />
      <path d="M15.5 38.5h21m6 0h6" />
    </g>
  </> },
  clock: { top: "#2b2e37", bottom: "#0b0c10", art: () => <ClockHands /> },
  calculator: { top: "#3b3f4a", bottom: "#15171c", art: () => <>
    <rect x="13" y="8" width="38" height="48" rx="8" fill="#22252d" stroke="#fff" strokeOpacity=".08" />
    <rect x="18" y="13" width="28" height="10" rx="3" fill="#bfe0ff" />
    {Array.from({ length: 9 }, (_, i) => <rect key={i} x={18 + i % 3 * 10} y={28 + Math.floor(i / 3) * 8} width="7" height="5.5" rx="1.8" fill={i % 3 === 2 ? "#ff9f0a" : "#eef1f6"} />)}
  </> },
  settings: { top: "#c3c8d1", bottom: "#6c7381", art: (u) => <>
    <defs>
      <linearGradient id={u("gear")} x2="0" y2="1"><stop stopColor="#fafbfc" /><stop offset="1" stopColor="#c6cbd4" /></linearGradient>
      <linearGradient id={u("hub")} x2="0" y2="1"><stop stopColor="#4d5361" /><stop offset="1" stopColor="#6e7584" /></linearGradient>
    </defs>
    <path d={GEAR} fill={`url(#${u("gear")})`} />
    <circle cx="32" cy="32" r="14" fill={`url(#${u("hub")})`} />
    <circle cx="32" cy="32" r="9.5" fill={`url(#${u("gear")})`} />
    {Array.from({ length: 6 }, (_, i) => <path key={i} d="M32 23.5v3.5" transform={`rotate(${i * 60} 32 32)`} stroke="#6e7584" strokeWidth="2" strokeLinecap="round" />)}
    <circle cx="32" cy="32" r="3.5" fill="#4d5361" />
  </> },
  activity: { top: "#2b2e37", bottom: "#0b0c10", art: () => <>
    <path d="M10 16h44M10 26h44M10 36h44M10 46h44M18 12v40m10-40v40m10-40v40m10-40v40" fill="none" stroke="#fff" opacity=".12" />
    <path d="M8 37h10l6-8 5 11 7-19 6 11h14" fill="none" stroke="#34e06a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
  </> },
  diskutil: { top: "#f6f9fd", bottom: "#97b0d4", art: () => <>
    <path d="M12 29 20 17h24l8 12v15q0 4-4 4H16q-4 0-4-4Z" fill="#dbe6f4" stroke="#5f7ca4" strokeWidth="1.5" />
    <path d="M13 31h38v13q0 3-4 3H17q-4 0-4-3Z" fill="#fff" /><path d="M20 39h17" stroke="#6f88ad" strokeWidth="2" strokeLinecap="round" /><circle cx="45" cy="39" r="2.5" fill="#30d158" />
  </> },
  fontbook: { top: "#f5ecff", bottom: "#b98cf2", art: () => <>
    <rect x="12" y="12" width="40" height="41" rx="7" fill="#fff" />
    <text x="32" y="43" textAnchor="middle" fontSize="29" fontWeight="700" fontFamily="Georgia, serif" fill="#6a2fc4">Aa</text>
  </> },
  // The Lab: dark tiles, each drawn in its tool's accent (src/lab/registry.ts).
  lab: { top: "#2a2d34", bottom: "#0c0d0f", art: () => <>
    <path d="M26 12h12M28 12v14L16.5 46a4.5 4.5 0 0 0 4 6.5h23a4.5 4.5 0 0 0 4-6.5L36 26V12" fill="none" stroke="#f1efe9" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M23.5 38h17l5 9.2a2 2 0 0 1-1.8 3H20.3a2 2 0 0 1-1.8-3Z" fill="#ff6b57" />
    <circle cx="29" cy="44" r="2.2" fill="#ffcf4a" /><circle cx="36.5" cy="41.5" r="1.5" fill="#4de1c1" /><circle cx="35" cy="32" r="1.6" fill="#b18cff" />
  </> },
  "lab-particles": { top: "#2a2d34", bottom: "#0c0d0f", art: () => <>
    {Array.from({ length: 49 }, (_, i) => {
      const x = i % 7, y = Math.floor(i / 7);
      const d = Math.hypot(x - 3, y - 3);
      return d > 3.7 ? null : <circle key={i} cx={11 + x * 7 + (y % 2) * 1.5} cy={11 + y * 7} r={2.9 - d * 0.55} fill={d < 2.2 ? "#ff6b57" : "#ffb3a6"} opacity={1 - d * 0.14} />;
    })}
  </> },
  "lab-gradient": { top: "#2a2d34", bottom: "#0c0d0f", art: (u) => <>
    <defs>
      {[["a", "#b18cff"], ["b", "#ff6b9d"], ["c", "#5ab8ff"]].map(([name, color]) => <radialGradient key={name} id={u(name)}><stop stopColor={color} /><stop offset="1" stopColor={color} stopOpacity="0" /></radialGradient>)}
      <clipPath id={u("clip")}><rect x="9" y="9" width="46" height="46" rx="11" /></clipPath>
    </defs>
    <g clipPath={`url(#${u("clip")})`}>
      <rect x="9" y="9" width="46" height="46" fill="#3b2a72" />
      <circle cx="20" cy="20" r="26" fill={`url(#${u("a")})`} /><circle cx="50" cy="30" r="24" fill={`url(#${u("b")})`} /><circle cx="26" cy="54" r="24" fill={`url(#${u("c")})`} />
    </g>
  </> },
  "lab-ascii": { top: "#1d2420", bottom: "#090c0a", art: () => <>
    {["@%#*+", "%#*+=", "#*+=-", "*+=-:"].map((row, i) => <text key={row} x="32" y={20 + i * 10.5} textAnchor="middle" fontSize="11.5" fontWeight="700" fontFamily="ui-monospace, Menlo, monospace" letterSpacing="1.5" fill="#7ee787" opacity={1 - i * 0.17}>{row}</text>)}
  </> },
  "lab-poster": { top: "#2a2d34", bottom: "#0c0d0f", art: () => <>
    <rect x="15" y="8" width="34" height="48" rx="2.5" fill="#f4efe2" />
    <circle cx="36" cy="26" r="11" fill="#ffcf4a" /><path d="M15 26h21v11H15Z" fill="#17181b" />
    <path d="M19 43h18m-18 4.5h26m-26 4.5h11" stroke="#17181b" strokeWidth="2.2" />
  </> },
  "lab-type-scale": { top: "#2a2d34", bottom: "#0c0d0f", art: () => <>
    {[[14, 9], [24.5, 15], [41, 25]].map(([x, size]) => <text key={size} x={x} y="46" textAnchor="middle" fontSize={size} fontWeight="700" fontFamily="Georgia, serif" fill={size > 20 ? "#5ab8ff" : "#f1efe9"}>A</text>)}
    <path d="M9 52h46" stroke="#5ab8ff" strokeWidth="1.6" strokeDasharray="1.6 3" />
  </> },
  "lab-contrast": { top: "#2a2d34", bottom: "#0c0d0f", art: () => <>
    <circle cx="32" cy="32" r="20" fill="none" stroke="#ff8fd2" strokeWidth="3.2" />
    <path d="M32 12a20 20 0 0 1 0 40Z" fill="#ff8fd2" />
    <text x="22.5" y="37" textAnchor="middle" fontSize="14" fontWeight="700" fill="#ff8fd2">A</text>
    <text x="41.5" y="37" textAnchor="middle" fontSize="14" fontWeight="700" fill="#17181b">A</text>
  </> },
  "lab-easing": { top: "#2a2d34", bottom: "#0c0d0f", art: () => <>
    <path d="M12 52V12m0 40h40" stroke="#f1efe9" strokeWidth="1.6" opacity=".35" strokeLinecap="round" />
    <path d="M12 52h17M52 12H35" stroke="#f1efe9" strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
    <path d="M12 52C29 52 35 12 52 12" fill="none" stroke="#4de1c1" strokeWidth="3.6" strokeLinecap="round" />
    <circle cx="29" cy="52" r="3.2" fill="#f1efe9" /><circle cx="35" cy="12" r="3.2" fill="#f1efe9" /><circle cx="12" cy="52" r="3.4" fill="#4de1c1" /><circle cx="52" cy="12" r="3.4" fill="#4de1c1" />
  </> },
  "lab-pattern": { top: "#2a2d34", bottom: "#0c0d0f", art: () => <>
    {Array.from({ length: 18 }, (_, i) => {
      const col = i % 6, row = Math.floor(i / 6);
      const d = Math.hypot(col - 3.2, (row - 1) * 1.6);
      return <rect key={i} x={8.6 + col * 7.6 + (row % 2) * 3.8} y={11 + row * 14.5} width="4.6" height="12.5" rx="2.3" fill={d < 1 ? "#ff8fd2" : d < 2 ? "#ffcf4a" : "#c8ee4a"} />;
    })}
  </> },
};

export function LibraryIcon({ id }: { id: LibraryIconId }) {
  const raw = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const { top, bottom, art } = tiles[id];
  const w98 = useWin98();
  // On Windows a Lab tool's icon carries its accent in the "A" pixels.
  if (w98) return <w98.PixelIcon name={id === "launchpad" || id === "lab" ? "programs" : id} accent={labToolOf(id)?.accent} />;
  if (id !== "lab" && customIcons[id]) return <DockIcon name={id} />;
  return (
    <span aria-hidden="true" className="dock-icon-tile grid size-full place-items-center">
      <span className="library-icon-tile grid size-[92%] overflow-hidden rounded-[23%]" style={{ backgroundImage: `linear-gradient(160deg, ${top}, ${bottom})` }}>
        <svg className="size-full" viewBox="0 0 64 64">{art((name) => `${raw}-${name}`)}</svg>
      </span>
    </span>
  );
}
