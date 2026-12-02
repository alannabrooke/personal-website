import { useId, type ReactNode } from "react";
import { customIcons, type IconName } from "@/data/content";
import { cx } from "@/lib/cx";
import { useWin98 } from "./os";
import type { PixelIconName } from "./win98/icons";

const WIN98_ICONS: Partial<Record<IconName, PixelIconName>> = {
  finder: "computer",
  notes: "notes",
  mail: "mail",
  preview: "preview",
  photos: "photos",
  terminal: "terminal",
  linkedin: "linkedin",
  trash: "trash",
};

/** An image in public/icons can replace any bundled Dock icon. */
export function DockIcon({ name }: { name: IconName }) {
  const override = customIcons[name];
  const pixel = WIN98_ICONS[name];
  const w98 = useWin98();
  if (w98 && pixel) return <w98.PixelIcon name={pixel} />;
  const extension = name === "terminal" || name === "photos" || name === "mail" ? "svg" : "webp";

  return (
    <span aria-hidden="true" className={cx("grid size-full place-items-center", !override && name !== "trash" && "dock-icon-tile")}>
      {/* Bundled Dock assets are small and served directly. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={override || `/icons/dock/${name}.${extension}`}
        alt=""
        draggable={false}
        // The dock sits behind the lock screen at first, so its icons load after what is in view.
        fetchPriority="low"
        decoding="async"
        className={cx(
          "block object-contain",
          override
            ? "size-full"
            : name === "trash"
              ? "size-[94%] drop-shadow-[0_1.5px_2px_rgba(5,16,33,.28)]"
              : "size-[92%] rounded-[23%] shadow-[0_1.5px_2px_rgba(5,16,33,.28)]",
        )}
      />
    </span>
  );
}

function useIds() {
  const raw = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (name: string) => `${raw}-${name}`;
}

const TILE = "M50 4C70 4 81 4 89 12C96 19 96 31 96 50S96 81 89 88C81 96 70 96 50 96S19 96 11 88C4 81 4 69 4 50S4 19 11 12C19 4 30 4 50 4Z";
const SPARKLE = "M0-10C1-3 3-1 10 0C3 1 1 3 0 10C-1 3-3 1-10 0C-3-1-1-3 0-10Z";

function Surface({ id, top, bottom }: { id: string; top: string; bottom: string }) {
  return (
    <linearGradient id={id} x2="0.2" y2="1">
      <stop stopColor={top} />
      <stop offset="1" stopColor={bottom} />
    </linearGradient>
  );
}

function Tile({ from, to, children }: { from: string; to: string; children: ReactNode }) {
  const id = useIds();
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className="size-full overflow-visible drop-shadow-[0_2px_2.5px_rgba(5,16,33,0.35)]">
      <defs>
        <Surface id={id("base")} top={from} bottom={to} />
        <radialGradient id={id("light")} cx="0.25" cy="0.03" r="0.78">
          <stop stopColor="#fff" stopOpacity=".16" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("rim")} x2="0" y2="1">
          <stop stopColor="#fff" stopOpacity=".65" />
          <stop offset=".42" stopColor="#fff" stopOpacity=".12" />
          <stop offset=".8" stopColor="#fff" stopOpacity=".04" />
          <stop offset="1" stopColor="#fff" stopOpacity=".32" />
        </linearGradient>
      </defs>
      <path d={TILE} fill={`url(#${id("base")})`} />
      <path d={TILE} fill={`url(#${id("light")})`} />
      {children}
      <path d={TILE} fill="none" stroke={`url(#${id("rim")})`} strokeWidth="1.15" />
    </svg>
  );
}

export function FinderIcon() {
  return <DockIcon name="finder" />;
}

export function NotesIcon() {
  return <DockIcon name="notes" />;
}

export function MailIcon() {
  return <DockIcon name="mail" />;
}

export function PreviewIcon() {
  return <DockIcon name="preview" />;
}

export function PhotosIcon() {
  return <DockIcon name="photos" />;
}

export function TerminalIcon() {
  return <DockIcon name="terminal" />;
}

export function GitHubIcon() {
  return <DockIcon name="github" />;
}

export function LinkedInIcon() {
  return <DockIcon name="linkedin" />;
}

export function TrashIcon() {
  return <DockIcon name="trash" />;
}

export function AboutIcon() {
  const w98 = useWin98();
  if (w98) return <w98.PixelIcon name="about" />;
  return (
    <Tile from="#a59aff" to="#a964ae">
      <path d={SPARKLE} transform="translate(51 52) scale(3.25)" fill="#673d90" opacity=".34" />
      <path d={SPARKLE} transform="translate(50 49) scale(3.25)" fill="#fff7ff" />
      <path d={SPARKLE} transform="translate(50 48) scale(2.2)" fill="#ddd0ff" opacity=".47" />
    </Tile>
  );
}

/** A tinted folder used on the desktop, in Finder and in search. Close to square, like a Mac folder. */
export function FolderIcon({ color = "#5aa9f6" }: { color?: string }) {
  const id = useIds();
  const w98 = useWin98();
  if (w98) return <w98.PixelIcon name="folder" />;
  const back = "M7.5 9Q7.5 4.5 12 4.5H21.5Q24 4.5 25.6 6.4L27.6 9H48Q52.5 9 52.5 13.5V36H7.5Z";
  const front = "M5.5 20Q5.5 16 9.5 16H50.5Q54.5 16 54.5 20V48Q54.5 53 49.5 53H10.5Q5.5 53 5.5 48Z";
  return (
    <svg aria-hidden="true" viewBox="0 0 60 56" className="size-full overflow-visible drop-shadow-[0_1px_2px_rgba(6,20,39,0.32)]">
      <defs>
        <linearGradient id={id("glaze")} x2="0" y2="1">
          <stop stopColor="#fff" stopOpacity=".42" />
          <stop offset=".35" stopColor="#fff" stopOpacity=".14" />
          <stop offset="1" stopColor="#0e2f66" stopOpacity=".2" />
        </linearGradient>
        {/* A soft lit edge along the top that fades out, instead of a white outline. */}
        <linearGradient id={id("rim")} x2="0" y2="1">
          <stop stopColor="#fff" stopOpacity=".55" />
          <stop offset=".3" stopColor="#fff" stopOpacity=".08" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={back} fill={color} />
      <path d={back} fill="#0e2f66" fillOpacity=".22" />
      <rect x="10" y="11.5" width="40" height="14" rx="2" fill="#fff" fillOpacity=".92" />
      <path d={front} fill={color} />
      <path d={front} fill={`url(#${id("glaze")})`} stroke={`url(#${id("rim")})`} strokeWidth=".8" />
      <path d="M9.5 18.6H50.5" stroke="#fff" strokeOpacity=".3" strokeWidth=".8" strokeLinecap="round" />
    </svg>
  );
}

/** A desktop document with a folded corner and a file type. */
export function DocumentIcon({ label, accent = "#e5484d" }: { label: string; accent?: string }) {
  const id = useIds();
  const w98 = useWin98();
  if (w98) return <w98.PixelIcon name="document" accent={accent} />;
  return (
    <svg aria-hidden="true" viewBox="0 0 52 64" className="size-full overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]">
      <defs>
        <linearGradient id={id("page")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#f1f1f4" />
        </linearGradient>
      </defs>
      <path d="M4 4 Q4 1 7 1 H34 L48 15 V60 Q48 63 45 63 H7 Q4 63 4 60 Z" fill={`url(#${id("page")})`} stroke="#d4d4d8" strokeWidth="0.8" />
      <path d="M34 1 V12 Q34 15 37 15 H48 Z" fill="#e1e1e6" stroke="#d4d4d8" strokeWidth="0.6" />
      {[22, 27, 32, 37].map((y) => (
        <rect key={y} x="10" y={y} width={y === 37 ? 18 : 30} height="2" rx="1" fill="#d4d4d8" />
      ))}
      <rect x="10" y="46" width="32" height="11" rx="3" fill={accent} />
      <text x="26" y="54" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#fff" fontFamily="system-ui, sans-serif">
        {label}
      </text>
    </svg>
  );
}
