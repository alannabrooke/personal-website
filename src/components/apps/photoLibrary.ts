"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { portfolioPhotos } from "@/data/content";
import { useLibraryStorage } from "./library/storage";

/** The photo library behind Photos (Mac) and My Pictures (Windows): bundled photos plus the visitor's imports. */
export type Photo = { id: string; title: string; src: string; alt?: string };
type LibraryImage = { id: string; title: string; file: File; addedAt: number };
const noFavorites: string[] = [];

function openLibrary() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("portfolio-photos", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("photos", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withPhotoStore<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T> | void,
) {
  const db = await openLibrary();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const transaction = db.transaction("photos", mode);
      const request = operation(transaction.objectStore("photos"));
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

/** `onImported` runs after new photos are saved, for example to return to the grid. */
export function usePhotoLibrary(onImported?: () => void) {
  const [imports, setImports] = useState<Photo[]>([]);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [favourites, setFavourites] = useLibraryStorage("photo-favourites", noFavorites);
  const fileInput = useRef<HTMLInputElement>(null);
  const urls = useRef(new Map<string, string>());
  const mounted = useRef(false);
  const gallery: Photo[] = [...portfolioPhotos, ...imports];

  const addToGallery = useCallback((saved: LibraryImage[]) => {
    const added = saved.map(({ id, title, file }) => {
      let src = urls.current.get(id);
      if (!src) {
        src = URL.createObjectURL(file);
        urls.current.set(id, src);
      }
      // The file name is all there is to say about an import, so say what it is as well.
      return { id, title, src, alt: `Imported photo: ${title}` };
    });
    setImports((current) => [...new Map([...current, ...added].map((photo) => [photo.id, photo])).values()]);
  }, []);

  useEffect(() => {
    let active = true;
    mounted.current = true;
    const urlsToRelease = urls.current;
    void withPhotoStore<LibraryImage[]>("readonly", (store) => store.getAll()).then((saved) => {
      if (active && saved?.length) addToGallery(saved.toSorted((a, b) => a.addedAt - b.addedAt));
    }).catch(() => {});
    return () => {
      active = false;
      mounted.current = false;
      urlsToRelease.forEach((url) => URL.revokeObjectURL(url));
      urlsToRelease.clear();
    };
  }, [addToGallery]);

  const importPhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length) return;
    if (files.some((file) => !file.type.startsWith("image/"))) {
      setImportError("Choose image files to add.");
      return;
    }

    setImporting(true);
    setImportError("");
    const addedAt = Date.now();
    const images = files.map((file, i): LibraryImage => ({
      id: crypto.randomUUID(),
      title: file.name.replace(/\.[^.]+$/, "") || file.name,
      addedAt: addedAt + i,
      file,
    }));

    try {
      await withPhotoStore("readwrite", (store) => {
        for (const image of images) store.add(image);
      });
      if (mounted.current) {
        addToGallery(images);
        onImported?.();
      }
    } catch {
      if (mounted.current) setImportError("These files could not be saved in this browser.");
    } finally {
      if (mounted.current) setImporting(false);
    }
  };

  const showFilePicker = () => {
    if (!importing) fileInput.current?.click();
  };
  const toggleFavourite = (id: string) => setFavourites((ids) => ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);

  return { gallery, imports, importing, importError, favourites, toggleFavourite, fileInput, importPhotos, showFilePicker };
}
