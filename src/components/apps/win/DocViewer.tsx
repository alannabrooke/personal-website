"use client";

import { useEffect, useRef, useState } from "react";
import { useDesktop } from "@/components/desktop/DesktopContext";
import { useWindowCommands } from "@/components/desktop/windowCommands";
import { useWindowTitle } from "@/components/desktop/windowTitles";
import { MAX_ZOOM, MIN_ZOOM, PAGE_HEIGHT, PAGE_WIDTH, ResumePage } from "../Preview";
import { WIN_SEP, WinApp, WinStatus, WinStatusField, WinTool, WinToolbar, WinToolSep, useExitItem, useHelpMenu, type WinMenu } from "./kit";

const ZOOMS = [50, 75, 100, 125, 150, 200];

/** The résumé in a Windows document viewer (in the spirit of Acrobat Reader and Imaging). */
export function DocViewer() {
  const { isMobile, openApp } = useDesktop();
  const [thumbnails, setThumbnails] = useState<boolean | null>(null);
  const [manualZoom, setManualZoom] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const canvas = useRef<HTMLDivElement>(null);
  const showThumbnails = thumbnails ?? !isMobile;
  const fit = width ? Math.min(1.5, Math.max(MIN_ZOOM, (width - 40) / PAGE_WIDTH)) : 0.6;
  const scale = manualZoom ?? fit;
  const stepZoom = (direction: 1 | -1) => setManualZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round((scale + 0.1 * direction) * 100) / 100)));
  useWindowTitle("preview", "Résumé.pdf - Document Viewer");

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);

  useWindowCommands("preview", (command) => {
    switch (command) {
      case "sidebar": setThumbnails(!showThumbnails); break;
      case "zoom-in": stepZoom(1); break;
      case "zoom-out": stepZoom(-1); break;
      case "actual-size": setManualZoom(1); break;
      case "fit": setManualZoom(null); break;
    }
  });

  const exit = useExitItem("preview");
  const help = useHelpMenu("Document Viewer");
  const menus: WinMenu[] = [
    { label: "&File", items: [{ label: "&Print…", action: () => window.print() }, { label: "Send by &Mail…", action: () => openApp("mail") }, WIN_SEP, exit] },
    {
      label: "&View",
      items: [
        { label: "&Thumbnails", checked: showThumbnails, action: () => setThumbnails(!showThumbnails) },
        WIN_SEP,
        { label: "Zoom &In", disabled: scale >= MAX_ZOOM, action: () => stepZoom(1) },
        { label: "Zoom &Out", disabled: scale <= MIN_ZOOM, action: () => stepZoom(-1) },
        { label: "&Actual Size", checked: manualZoom === 1, radio: true, action: () => setManualZoom(1) },
        { label: "Fit &Width", checked: manualZoom === null, radio: true, action: () => setManualZoom(null) },
      ],
    },
    help,
  ];

  return (
    <WinApp
      menus={menus}
      face
      className="gap-[3px] pt-[2px]"
      toolbar={
        <WinToolbar label="Viewer">
          <WinTool icon="print" label="Print" onClick={() => window.print()} />
          <WinTool icon="panes" label="Thumbnails" pressed={showThumbnails} onClick={() => setThumbnails(!showThumbnails)} />
          <WinToolSep />
          <WinTool icon="zoomOut" label="Zoom Out" disabled={scale <= MIN_ZOOM} onClick={() => stepZoom(-1)} />
          <WinTool icon="zoomIn" label="Zoom In" disabled={scale >= MAX_ZOOM} onClick={() => stepZoom(1)} />
          <select
            aria-label="Zoom"
            className="docviewer-zoom"
            value={manualZoom === null ? "fit" : String(Math.round(manualZoom * 100))}
            onChange={(event) => setManualZoom(event.target.value === "fit" ? null : Number(event.target.value) / 100)}
          >
            <option value="fit">Fit Width</option>
            {ZOOMS.map((zoom) => <option key={zoom} value={zoom}>{zoom}%</option>)}
            {manualZoom !== null && !ZOOMS.includes(Math.round(manualZoom * 100)) && <option value={Math.round(manualZoom * 100)}>{Math.round(manualZoom * 100)}%</option>}
          </select>
          <WinTool icon="fit" label="Fit Width" pressed={manualZoom === null} onClick={() => setManualZoom(null)} />
          <WinToolSep />
          <WinTool icon="mail" label="Send by Mail" onClick={() => openApp("mail")} />
        </WinToolbar>
      }
      status={
        <WinStatus>
          <WinStatusField grow>Page 1 of 1</WinStatusField>
          <WinStatusField width={70}>{Math.round(scale * 100)}%</WinStatusField>
          <WinStatusField width={90}>8.5 x 11 in</WinStatusField>
        </WinStatus>
      }
    >
      {showThumbnails && (
        <aside aria-label="Page thumbnails" className="docviewer-thumbs win-sunken">
          <button type="button" aria-label="Page 1" aria-current="page" onClick={() => canvas.current?.scrollTo({ top: 0, left: 0 })}>
            <span aria-hidden="true" className="docviewer-thumb"><span><ResumePage /></span></span>
            <span>1</span>
          </button>
        </aside>
      )}
      <div ref={canvas} className="docviewer-canvas win-sunken">
        <div style={{ width: PAGE_WIDTH * scale, height: PAGE_HEIGHT * scale }} className="docviewer-page">
          <div style={{ transform: `scale(${scale})` }} className="origin-top-left">
            <ResumePage />
          </div>
        </div>
      </div>
    </WinApp>
  );
}
