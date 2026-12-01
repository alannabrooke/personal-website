"use client";

import { useState } from "react";
import type { AppProps } from "@/components/desktop/apps";
import { PixelIcon } from "@/components/desktop/win98/icons";
import { useWindowCommands } from "@/components/desktop/windowCommands";
import { useWindowTitle } from "@/components/desktop/windowTitles";
import { usePhotoLibrary, type Photo } from "../photoLibrary";
import { WIN_SEP, WinApp, WinButton, WinDialog, WinStatus, WinStatusField, WinTool, WinToolbar, WinToolSep, useExitItem, useHelpMenu, type WinMenu } from "./kit";

type Filter = "all" | "favorites" | "imports";
const FILTER_NAMES: Record<Filter, string> = { all: "My Pictures", favorites: "Favorites", imports: "Imported" };

/** Takes focus when a picture opens (so the arrow keys work), without grabbing it again on later renders. */
const focusOnMount = (element: HTMLElement | null) => element?.focus();

function Picture({ photo, className, decorative }: { photo: Photo; className?: string; decorative?: boolean }) {
  // Browser-local blobs and bundled images are shown directly.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={photo.src} alt={decorative ? "" : photo.alt ?? photo.title} draggable={false} className={className} />;
}

/** Photos as the My Pictures folder: thumbnails, a preview panel, and a full image viewer. */
export function Pictures({ payload }: AppProps) {
  const [openId, setOpenId] = useState<string | null>(payload ?? null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [zoomed, setZoomed] = useState(false);
  const { gallery, imports, importing, importError, favourites, toggleFavourite, fileInput, importPhotos, showFilePicker } = usePhotoLibrary(() => setOpenId(null));
  const [dismissedError, setDismissedError] = useState("");

  const list = filter === "imports" ? imports : filter === "favorites" ? gallery.filter((photo) => favourites.includes(photo.id)) : gallery;
  const viewing = gallery.find((photo) => photo.id === openId);
  const pages = viewing && list.includes(viewing) ? list : gallery;
  const index = pages.findIndex((photo) => photo.id === openId);
  const selected = list.find((photo) => photo.id === selectedId);
  const target = viewing ?? selected;
  const fileName = (photo: Photo) => `${photo.title}.jpg`;
  useWindowTitle("photos", viewing ? `${fileName(viewing)} - Image Preview` : FILTER_NAMES[filter]);

  const move = (delta: number) => {
    const next = pages[index + delta];
    if (index >= 0 && next) setOpenId(next.id);
  };
  const close = () => {
    setSelectedId(openId);
    setOpenId(null);
    setZoomed(false);
  };

  useWindowCommands("photos", (command) => {
    if (command === "import-photos") showFilePicker();
    if (command === "show-library") close();
  });

  const exit = useExitItem("photos", "&Close");
  const help = useHelpMenu("Windows");
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&Open", disabled: !selected || Boolean(viewing), action: () => selected && setOpenId(selected.id) },
        { label: "&Import Pictures…", disabled: importing, action: showFilePicker },
        WIN_SEP,
        exit,
      ],
    },
    {
      label: "&View",
      items: [
        { label: "&All Pictures", checked: filter === "all", radio: true, action: () => { setFilter("all"); setOpenId(null); } },
        { label: "&Favorites", checked: filter === "favorites", radio: true, action: () => { setFilter("favorites"); setOpenId(null); } },
        { label: "&Imported", checked: filter === "imports", radio: true, action: () => { setFilter("imports"); setOpenId(null); } },
        WIN_SEP,
        { label: "&Thumbnails", disabled: !viewing, action: close },
      ],
    },
    { label: "F&avorites", items: [{ label: target && favourites.includes(target.id) ? "&Remove from Favorites" : "&Add to Favorites", disabled: !target, action: () => target && toggleFavourite(target.id) }] },
    help,
  ];

  return (
    <WinApp
      menus={menus}
      face
      className="pt-[2px]"
      toolbar={
        <WinToolbar label="Standard buttons">
          <WinTool text icon="up" label={viewing ? "Back" : "Up"} disabled={!viewing} onClick={close} />
          <WinToolSep />
          <WinTool text icon="previous" label="Previous" disabled={!viewing || index <= 0} onClick={() => move(-1)} />
          <WinTool text icon="next" label="Next" disabled={!viewing || index === pages.length - 1} onClick={() => move(1)} />
          <WinTool text icon={zoomed ? "zoomOut" : "zoomIn"} label="Zoom" disabled={!viewing} pressed={zoomed} onClick={() => setZoomed(!zoomed)} className="@max-[420px]:hidden!" />
          <WinToolSep />
          <WinTool text icon="heart" label="Favorite" disabled={!target} pressed={Boolean(target && favourites.includes(target.id))} onClick={() => target && toggleFavourite(target.id)} />
          <WinTool text icon="open" label={importing ? "Importing" : "Import"} disabled={importing} onClick={showFilePicker} />
          <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={importPhotos} />
        </WinToolbar>
      }
      status={
        <WinStatus>
          <WinStatusField grow>
            {viewing ? `${index + 1} of ${pages.length}: ${fileName(viewing)}` : selected ? `1 object(s) selected: ${fileName(selected)}` : `${list.length} object(s)`}
          </WinStatusField>
          <WinStatusField width={110}>{favourites.length} favorite(s)</WinStatusField>
        </WinStatus>
      }
    >
      {viewing ? (
        <div
          key={viewing.id}
          ref={focusOnMount}
          tabIndex={0}
          className="pictures-viewer win-sunken"
          data-zoomed={zoomed}
          onKeyDown={(event) => {
            if (event.key === "Escape") close();
            if (event.key === "ArrowLeft") move(-1);
            if (event.key === "ArrowRight") move(1);
          }}
        >
          <Picture photo={viewing} />
        </div>
      ) : (
        <div className="win-sunken flex min-w-0 flex-1">
          <aside className="explorer-web hidden @min-[560px]:block">
            <span className="block size-8"><PixelIcon name="photos" /></span>
            <h2>{FILTER_NAMES[filter]}</h2>
            <div className="explorer-web-rule" />
            {selected ? (
              <>
                <div className="pictures-preview"><Picture photo={selected} decorative /></div>
                <p><b>{fileName(selected)}</b><br />Image{favourites.includes(selected.id) ? ", favorite" : ""}</p>
                <p><button type="button" className="win-link" onClick={() => setOpenId(selected.id)}>Open in Image Preview</button></p>
              </>
            ) : (
              <>
                <p>Select a picture to preview it here.</p>
                <p>Use Import to add pictures of your own. They stay in this browser.</p>
              </>
            )}
          </aside>
          <div className="min-w-0 flex-1 overflow-auto" onPointerDown={(event) => event.target === event.currentTarget && setSelectedId(null)}>
            {list.length === 0 ? (
              <p className="p-4 text-[var(--button-shadow)]">{filter === "favorites" ? "No favorites yet. Select a picture and click Favorite." : "No imported pictures yet."}</p>
            ) : (
              <ul className="pictures-grid" onPointerDown={(event) => event.target === event.currentTarget && setSelectedId(null)}>
                {list.map((photo) => (
                  <li key={photo.id}>
                    <button
                      type="button"
                      className="pictures-tile"
                      aria-pressed={selectedId === photo.id}
                      onClick={(event) => (event.detail === 0 || matchMedia("(pointer: coarse)").matches ? setOpenId(photo.id) : setSelectedId(photo.id))}
                      onDoubleClick={() => setOpenId(photo.id)}
                    >
                      <span className="pictures-thumb"><Picture photo={photo} decorative /></span>
                      <span>{fileName(photo)}{favourites.includes(photo.id) ? " ♥" : ""}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      {importError && importError !== dismissedError && (
        <WinDialog title="My Pictures" icon="warning" width={300} onClose={() => setDismissedError(importError)} buttons={<WinButton primary onClick={() => setDismissedError(importError)}>OK</WinButton>}>
          {importError}
        </WinDialog>
      )}
    </WinApp>
  );
}
