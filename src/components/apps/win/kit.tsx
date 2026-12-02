"use client";

/**
 * The Windows app kit: the pieces every Windows program is built from
 * (menu bar, toolbar, status bar, dialogs, tabs, list views, pixel glyphs).
 * Styles are in src/styles/win98/kit.css. Only Windows apps import this,
 * and they are loaded on demand, so Mac visitors never download it.
 */

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import type { AppId } from "@/components/desktop/types";
import { cx } from "@/lib/cx";
import { GLYPHS, type GlyphName } from "./glyphs";

export type { GlyphName };

/* --- Glyphs ---------------------------------------------------------------- */

/** A 16x16 pixel-style toolbar picture. `size` scales it in whole pixels. */
export function WinGlyph({ name, size = 16, className }: { name: GlyphName; size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" className={cx("win-glyph", className)}>
      {GLYPHS[name]}
    </svg>
  );
}

/* --- Menu bar -------------------------------------------------------------- */

export type WinMenuItem =
  | { separator: true }
  | { label: string; action?: () => void; checked?: boolean; radio?: boolean; disabled?: boolean; hint?: string };
export type WinMenu = { label: string; items: WinMenuItem[] };

export const WIN_SEP: WinMenuItem = { separator: true };

/** "&File" underlines the F, the way Windows shows keyboard mnemonics. */
function Mnemonic({ text }: { text: string }) {
  const at = text.search(/&[A-Za-z0-9]/);
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<u>{text[at + 1]}</u>{text.slice(at + 2)}</>;
}

export function WinMenuBar({ menus }: { menus: WinMenu[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open === null) return;
    const onDown = (event: PointerEvent) => {
      if (!bar.current?.contains(event.target as Node)) setOpen(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={bar} role="menubar" className="win-menu" data-no-drag>
      {menus.map((menu, i) => (
        <div key={menu.label} className="win-menu-group">
          <button
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
            onPointerEnter={() => open !== null && setOpen(i)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowDown") return;
              event.preventDefault();
              const group = event.currentTarget.parentElement;
              setOpen(i);
              requestAnimationFrame(() => group?.querySelector<HTMLElement>('.win-menu-list button:not(:disabled)')?.focus());
            }}
          >
            <Mnemonic text={menu.label} />
          </button>
          {open === i && (
            <div
              role="menu"
              className="win-menu-list"
              onKeyDown={(event) => {
                if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                event.preventDefault();
                const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
                const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
                const step = event.key === "ArrowDown" ? 1 : -1;
                buttons[(at + step + buttons.length) % buttons.length]?.focus();
              }}
            >
              {menu.items.map((item, j) => "separator" in item ? <hr key={j} /> : (
                <button
                  key={j}
                  type="button"
                  role={item.radio ? "menuitemradio" : item.checked !== undefined ? "menuitemcheckbox" : "menuitem"}
                  aria-checked={item.checked}
                  disabled={item.disabled}
                  onClick={() => {
                    setOpen(null);
                    item.action?.();
                  }}
                >
                  <span className="win-menu-mark">{item.checked ? (item.radio ? "●" : "✓") : ""}</span>
                  <span className="win-menu-label"><Mnemonic text={item.label} /></span>
                  {item.hint && <span className="win-menu-hint">{item.hint}</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/** The Help menu every program ends with. */
export function useHelpMenu(appName: string): WinMenu {
  const { openApp } = useDesktopActions();
  return {
    label: "&Help",
    items: [
      { label: "&Contact Alanna", action: () => openApp("mail") },
      WIN_SEP,
      { label: `&About ${appName}`, action: () => openApp("about") },
    ],
  };
}

/** A File menu item that closes this program's window. */
export function useExitItem(id: AppId, label = "E&xit"): WinMenuItem {
  const { closeApp } = useDesktopActions();
  return { label, action: () => closeApp(id) };
}

/* --- Program frame --------------------------------------------------------- */

/**
 * The standard program layout: menu bar, toolbars, the working area, status bar.
 * `face` paints the working area in button grey (dialog-style programs).
 */
export function WinApp({ menus, toolbar, status, children, className, face }: {
  menus?: WinMenu[];
  toolbar?: ReactNode;
  status?: ReactNode;
  children: ReactNode;
  className?: string;
  face?: boolean;
}) {
  return (
    <div className="win-app @container">
      {menus && <WinMenuBar menus={menus} />}
      {toolbar}
      <div className={cx("win-app-body", face && "win-face", className)}>{children}</div>
      {status}
    </div>
  );
}

/* --- Toolbars -------------------------------------------------------------- */

export function WinToolbar({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <div role="toolbar" aria-label={label} className={cx("win-toolbar", className)}>
      <span aria-hidden="true" className="win-toolbar-grip" />
      {children}
    </div>
  );
}

/**
 * A flat toolbar button that lifts on hover. `text` shows the label under the
 * picture (Explorer style); `side` shows it beside the picture.
 */
export function WinTool({ icon, label, text, side, pressed, className, ...props }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  icon?: GlyphName | ReactNode;
  label: string;
  text?: boolean;
  side?: boolean;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      {...props}
      className={cx("win-tool", text && "win-tool-text", side && "win-tool-side", className)}
    >
      {typeof icon === "string" ? <WinGlyph name={icon as GlyphName} size={text ? 20 : 16} /> : icon}
      {(text || side) && <span>{label}</span>}
    </button>
  );
}

export function WinToolSep() {
  return <span aria-hidden="true" className="win-tool-sep" />;
}

/* --- Status bar ------------------------------------------------------------ */

export function WinStatus({ children }: { children: ReactNode }) {
  return <div className="win-status">{children}<span aria-hidden="true" className="win-status-grip" /></div>;
}

/** One sunken field of the status bar. The first usually grows. */
export function WinStatusField({ children, grow, width }: { children?: ReactNode; grow?: boolean; width?: number }) {
  return <span className={cx("win-status-field", grow && "win-status-grow")} style={width ? { width } : undefined}>{children}</span>;
}

/* --- Controls -------------------------------------------------------------- */

/** A grey push button. `primary` draws the dark default-button ring. */
export function WinButton({ primary, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return <button type="button" {...props} data-default={primary || undefined} className={cx("win-button", className)} />;
}

export function WinGroup({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className={cx("win-group", className)}>
      <legend>{label}</legend>
      {children}
    </fieldset>
  );
}

export function WinTabs<T extends string>({ tabs, value, onChange, children, className }: {
  tabs: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("win-tabs", className)}>
      <div role="tablist" className="win-tabs-row">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" role="tab" aria-selected={tab.id === value} onClick={() => onChange(tab.id)}>
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="win-tabs-panel">{children}</div>
    </div>
  );
}

/** A checkbox or radio button with its label, drawn the Windows way. */
export function WinCheck({ label, radio, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { label: ReactNode; radio?: boolean }) {
  return (
    <label className="win-check">
      <input type={radio ? "radio" : "checkbox"} {...props} />
      <span>{label}</span>
    </label>
  );
}

/* --- Dialogs --------------------------------------------------------------- */

/** Moves focus into a dialog as it opens: to the default button, unless something inside already took it. */
function focusDialog(dialog: HTMLElement | null) {
  if (!dialog || dialog.contains(document.activeElement)) return;
  (dialog.querySelector<HTMLElement>(".win-dialog-buttons [data-default]") ?? dialog).focus();
}

/** A small window over the program (message boxes, Open, Properties). */
export function WinDialog({ title, onClose, children, buttons, width = 320, icon }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  buttons?: ReactNode;
  width?: number;
  /** A message-box picture: information, question, warning. */
  icon?: "info" | "question" | "warning";
}) {
  return (
    <div className="win-dialog-layer" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <section
        ref={focusDialog}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="win-dialog"
        style={{ width }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onClose();
          }
        }}
      >
        <header className="win-dialog-title">
          <span>{title}</span>
          <button type="button" aria-label="Close" onClick={onClose}><WinGlyph name="close" size={8} /></button>
        </header>
        <div className="win-dialog-body">
          {icon && <span className={`win-dialog-icon win-dialog-icon-${icon}`} aria-hidden="true">{icon === "info" ? "i" : icon === "question" ? "?" : "!"}</span>}
          <div className="min-w-0 flex-1">{children}</div>
        </div>
        {buttons && <footer className="win-dialog-buttons">{buttons}</footer>}
      </section>
    </div>
  );
}

/* --- List view ------------------------------------------------------------- */

export type WinColumn<Row> = { id: string; label: string; width?: number | string; align?: "right"; cell: (row: Row) => ReactNode };

/** A Details list view: raised column headers over a white, sunken list. */
export function WinDetails<Row>({ columns, rows, rowKey, selected, onSelect, onOpen, empty, label }: {
  columns: WinColumn<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  selected?: string | null;
  onSelect?: (key: string) => void;
  onOpen?: (key: string) => void;
  empty?: ReactNode;
  label: string;
}) {
  return (
    <div className="win-details win-sunken">
      <table aria-label={label}>
        <thead>
          <tr>
            {columns.map((column) => <th key={column.id} style={{ width: column.width, textAlign: column.align }}><span>{column.label}</span></th>)}
            <th aria-hidden="true" />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const key = rowKey(row);
            return (
              <tr
                key={key}
                tabIndex={0}
                aria-selected={selected === key}
                onClick={() => onSelect?.(key)}
                onDoubleClick={() => onOpen?.(key)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") onOpen?.(key);
                }}
              >
                {columns.map((column) => <td key={column.id} style={{ textAlign: column.align }}>{column.cell(row)}</td>)}
                <td aria-hidden="true" />
              </tr>
            );
          })}
        </tbody>
      </table>
      {rows.length === 0 && empty && <p className="win-details-empty">{empty}</p>}
    </div>
  );
}
