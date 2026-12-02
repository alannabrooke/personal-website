"use client";

import { ChevronLeft, ChevronRight, FolderOpen, Heart, Images, LayoutGrid, Plus, Search } from "lucide-react";
import { useCallback, useState } from "react";
import type { AppProps } from "@/components/desktop/apps";
import { useWindowCommands } from "@/components/desktop/windowCommands";
import { usePhotoLibrary, type Photo } from "./photoLibrary";
import { Empty, field, SourceHeading, SourceItem, SourceRail } from "./library/ui";
import { ToolButton, Toolbar } from "./ui";

const views = [
  { id: "library", title: "Library", Icon: Images },
  { id: "favorites", title: "Favorites", Icon: Heart },
  { id: "imports", title: "Imports", Icon: FolderOpen },
] as const;

export function Photos({ payload }: AppProps) {
  const [selectedId, setSelectedId] = useState<string | null>(payload ?? null);
  const { gallery, imports, importing, importError, favourites, toggleFavourite, fileInput, importPhotos, showFilePicker } = usePhotoLibrary(() => setSelectedId(null));
  const [view, setView] = useState<(typeof views)[number]["id"]>("library");
  const [query, setQuery] = useState("");
  const source = view === "imports" ? imports : view === "favorites" ? gallery.filter((photo) => favourites.includes(photo.id)) : gallery;
  const results = source.filter((photo) => photo.title.toLowerCase().includes(query.trim().toLowerCase()));
  const selected = gallery.find((photo) => photo.id === selectedId);
  const pages = selected && results.includes(selected) ? results : gallery;
  const index = pages.findIndex((photo) => photo.id === selectedId);
  const focusViewer = useCallback((element: HTMLDivElement | null) => {
    element?.focus();
  }, []);

  const move = (delta: number) => {
    const next = pages[index + delta];
    if (index >= 0 && next) setSelectedId(next.id);
  };

  useWindowCommands("photos", (command) => {
    if (command === "import-photos") showFilePicker();
    if (command === "show-library") setSelectedId(null);
  });

  return (
    <div
      className="app-ref @container flex h-full min-h-0 flex-col"
      onKeyDown={(event) => {
        if (!selected || event.target === fileInput.current) return;
        if (event.key === "Escape") setSelectedId(null);
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <Toolbar inset className="border-b border-[var(--app-line)] bg-[var(--app-chrome)]">
        {selected && <ToolButton label="Photo Library" onClick={() => setSelectedId(null)}><LayoutGrid className="size-4" /></ToolButton>}
        <h1 className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#1d1d1f]">
          {selected?.title ?? views.find((item) => item.id === view)?.title}
        </h1>
        {selected && (
          <div className="flex">
            <ToolButton label="Previous Photo" disabled={index <= 0} onClick={() => move(-1)}><ChevronLeft className="size-4" /></ToolButton>
            <ToolButton label="Next Photo" disabled={index === pages.length - 1} onClick={() => move(1)}><ChevronRight className="size-4" /></ToolButton>
            <ToolButton label="Favorite" pressed={favourites.includes(selected.id)} onClick={() => toggleFavourite(selected.id)}>
              <Heart className={favourites.includes(selected.id) ? "size-4 fill-[#e25975] text-[#e25975]" : "size-4"} />
            </ToolButton>
          </div>
        )}
        {!selected && <label className="relative hidden w-40 @min-[610px]:block">
          <Search aria-hidden="true" className="absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-[#6e6e73]" />
          <input className={`${field} pl-7`} aria-label="Search photos" placeholder="Search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>}
        <button
          type="button"
          aria-label="Import Photos"
          title="Import Photos"
          disabled={importing}
          onClick={showFilePicker}
          className="flex h-7 shrink-0 items-center gap-1 rounded-md bg-[#dce9fc] px-2 text-[12px] font-medium text-[#0a59c4] enabled:hover:bg-[#c9defa] disabled:opacity-50"
        >
          <Plus className="size-3.5" />
          <span className="max-[360px]:hidden">{importing ? "Importing…" : "Import"}</span>
        </button>
        <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={importPhotos} />
      </Toolbar>
      {importError && <p role="alert" className="border-b border-[#ead3cc] bg-[#fff4ef] px-4 py-2 text-[12px] text-[#7c342b]">{importError}</p>}
      {selected ? (
        <div ref={focusViewer} tabIndex={-1} role="group" aria-label={`Photo viewer: ${selected.title}`} className="flex min-h-0 flex-1 flex-col bg-[#1c1c1e] outline-none">
          <figure className="flex min-h-0 flex-1 items-center justify-center p-4">
            <PhotoImage photo={selected} className="max-h-full max-w-full object-contain" />
          </figure>
          <p className="shrink-0 border-t border-white/10 px-4 py-2 text-center text-[12px] text-[#d1d1d6]">
            {index + 1} of {pages.length}
          </p>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col @min-[530px]:flex-row">
          <SourceRail label="Photo collections" className="phone-photo-tabs">
            <SourceHeading>Photos</SourceHeading>
            {views.map(({ id, title, Icon }) => (
              <SourceItem key={id} selected={view === id} icon={<Icon className="size-4" />} onClick={() => { setView(id); setQuery(""); }}>{title}</SourceItem>
            ))}
          </SourceRail>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {!results.length && <Empty>{query ? "No matching photos." : view === "favorites" ? "Open a photo and add it to Favorites." : "No imported photos."}</Empty>}
            <ul className="grid min-h-0 flex-1 grid-cols-3 content-start gap-1 overflow-y-auto p-1 @min-[650px]:grid-cols-[repeat(auto-fill,minmax(118px,1fr))]">
              {results.map((photo) => (
              <li key={photo.id}>
                <button
                  type="button"
                  aria-label={photo.title}
                  onClick={() => setSelectedId(photo.id)}
                  className="group relative block aspect-square w-full overflow-hidden rounded-sm text-left focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0a64dc]"
                >
                  <PhotoImage photo={photo} className="size-full bg-[#ececef] object-cover" decorative />
                  {favourites.includes(photo.id) && <Heart aria-hidden="true" className="absolute right-1.5 bottom-1.5 size-3.5 fill-white text-white drop-shadow" />}
                  <span aria-hidden="true" className="absolute inset-x-0 bottom-0 truncate bg-black/60 p-1.5 text-[11px] text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">{photo.title}</span>
                </button>
              </li>
              ))}
            </ul>
            <footer className="shrink-0 border-t border-[#e5e5ea] py-1.5 text-center text-[11px] text-[#6e6e73]">
              {results.length} {results.length === 1 ? "photo" : "photos"}
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}

function PhotoImage({ photo, className, decorative }: { photo: Photo; className: string; decorative?: boolean }) {
  // Browser-local blobs and the bundled image are displayed directly.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={photo.src} alt={decorative ? "" : photo.alt ?? photo.title} draggable={false} className={className} />;
}
