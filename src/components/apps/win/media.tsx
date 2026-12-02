"use client";

/**
 * The Windows versions of the media apps: Video Call (NetMeeting), Sound
 * Recorder, Media Player, Radio, TV (a programme guide), Bookshelf and the
 * Software Catalog. They share their data and behaviour with the Mac apps
 * through ../library/media-data. Styles: src/styles/win98/media.css.
 */

import "@/styles/win98/media.css";
import { useEffect, useEffectEvent, useId, useRef, useState, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import type { AppId } from "@/components/desktop/types";
import { PixelIcon, type PixelIconName } from "@/components/desktop/win98/icons";
import { useWindowTitle } from "@/components/desktop/windowTitles";
import { profile } from "@/data/content";
import { cx } from "@/lib/cx";
import {
  albumOf, albums, books, clock, elsewhere, memoDate, memoFileName, musicArtist, playTestTone, sampleClip, searchStore, shows,
  storeApps, storeFeatured, storeGroups, trackLength, tracks, useBooks, useCamera, useCameraPrefs, useFrame, useMemoPlayer,
  useMicCheck, useMusic, usePodcasts, useStoreOpen, useTV, useVoiceMemos,
  type Book, type MusicPlayer, type Show, type SoundEffect, type StoreApp,
} from "../library/media-data";
import { useLibraryStorage } from "../library/storage";
import { embedSandbox } from "../library/shared";
import { downloadFile } from "../library/ui";
import {
  WIN_SEP, WinApp, WinButton, WinCheck, WinDetails, WinDialog, WinGlyph, WinGroup, WinStatus, WinStatusField, WinTabs, WinTool,
  WinToolSep, WinToolbar, useExitItem, useHelpMenu, type WinMenu, type WinMenuItem,
} from "./kit";

/* --- Shared pieces --------------------------------------------------------- */

const pixelFor = (id: AppId): PixelIconName => (id === "finder" ? "folder" : id === "launchpad" ? "programs" : id);

function Pixel({ name, size = 16 }: { name: PixelIconName; size?: number }) {
  return <span className="block shrink-0" style={{ width: size, height: size }}><PixelIcon name={name} /></span>;
}

/** A small local pixel picture, for the few the kit does not have. */
function Art({ children, size = 16 }: { children: ReactNode; size?: number }) {
  return <svg aria-hidden="true" viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" className="win-glyph">{children}</svg>;
}
const muteArt = <><polygon points="2,6 5,6 9,2.5 9,13.5 5,10 2,10" fill="#808080" stroke="#000000" /><path d="M11 5.5l4 5M15 5.5l-4 5" stroke="#d92626" strokeWidth="1.6" /></>;
const bookArt = <><polygon points="2.5,2.5 12.5,2.5 12.5,12.5 2.5,12.5" fill="#800080" stroke="#000000" /><rect x="4" y="2" width="1" height="11" fill="#000000" /><rect x="6" y="4" width="5" height="2" fill="#ffffff" /><polygon points="3.5,12.5 13.5,12.5 13.5,14.5 3.5,14.5" fill="#ffffff" stroke="#000000" /></>;
const openBookArt = <><polygon points="1.5,3.5 7.5,4.5 7.5,13.5 1.5,12.5" fill="#ffffff" stroke="#000000" /><polygon points="14.5,3.5 8.5,4.5 8.5,13.5 14.5,12.5" fill="#ffffff" stroke="#000000" /><path d="M3 6.5l3 .5M3 8.5l3 .5M3 10.5l3 .5M13 6.5l-3 .5M13 8.5l-3 .5M13 10.5l-3 .5" stroke="#808080" /><rect x="7" y="4" width="2" height="10" fill="#800080" /></>;
const dishArt = <><path d="M2 12a8 8 0 0 1 8-8" fill="none" stroke="#000080" strokeWidth="1.5" /><path d="M5 12a5 5 0 0 1 5-5" fill="none" stroke="#000080" strokeWidth="1.5" /><rect x="9" y="9" width="3" height="3" fill="#d92626" stroke="#000000" strokeWidth="0.5" /><rect x="10" y="12" width="1" height="3" fill="#000000" /><rect x="7" y="14" width="7" height="1" fill="#000000" /></>;

/** A Windows trackbar. */
function Slider({ label, className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: string }) {
  return <input type="range" aria-label={label} title={label} {...props} className={cx("wm-slider", className)} />;
}

/** A sunken black screen that draws a green line or bars while `active`. */
function Scope({ active, draw, className, width = 220, height = 56 }: {
  active: boolean;
  /** Paints one frame over a black background. */
  draw: (pen: CanvasRenderingContext2D, width: number, height: number) => void;
  className?: string;
  width?: number;
  height?: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const paint = () => {
    const pen = canvas.current?.getContext("2d");
    if (!pen) return;
    pen.fillStyle = "#000000";
    pen.fillRect(0, 0, width, height);
    draw(pen, width, height);
  };
  useFrame(active, paint);
  // One more frame when it stops, so the picture settles flat.
  const settle = useEffectEvent(paint);
  useEffect(() => {
    if (!active) settle();
  }, [active]);
  return <canvas ref={canvas} aria-hidden="true" width={width} height={height} className={cx("wm-scope", className)} />;
}

/** Draws a waveform (bytes around 128) as a green line; flat when there is none. */
function drawLine(pen: CanvasRenderingContext2D, width: number, height: number, wave: Uint8Array | null) {
  pen.strokeStyle = "#00ff00";
  pen.lineWidth = 1;
  pen.beginPath();
  for (let x = 0; x < width; x += 1) {
    const value = wave ? (wave[Math.floor((x / width) * wave.length)] - 128) / 128 : 0;
    const y = Math.round(height / 2 - value * height * 0.9) + 0.5;
    if (x) pen.lineTo(x, y);
    else pen.moveTo(x, y);
  }
  pen.stroke();
}

/* --- Video Call (NetMeeting) ----------------------------------------------- */

const callView = { statusBar: true, directory: true };

export function VideoCall() {
  // `attach` is kept apart so the linter does not take the whole object for a ref.
  const { attach, ...camera } = useCamera();
  const mic = useMicCheck();
  const [prefs, setPrefs] = useCameraPrefs();
  const [view, setView] = useLibraryStorage("video-call", callView);
  const { openApp } = useDesktopActions();
  const [calling, setCalling] = useState(false);
  const [callee, setCallee] = useState(profile.name);
  const [speaker, setSpeaker] = useState({ on: true, volume: 0.6 });
  const [picked, setPicked] = useState<string | null>("owner");
  const [note, setNote] = useState("");
  const field = useId();
  useWindowTitle("facetime", "Video Call - Not in a call");

  const people = [
    { id: "owner", name: profile.name, comment: `${profile.title}, ${profile.location}` },
    { id: "me", name: "You", comment: camera.running ? "Video preview is on" : "Video preview is off" },
  ];
  const snapshot = async () => {
    const photo = await camera.snapshot(prefs.mirror);
    if (!photo) return;
    downloadFile(photo, "Snapshot.png");
    setNote("Snapshot saved to your downloads");
    window.setTimeout(() => setNote(""), 3000);
  };
  const call = (name?: string) => {
    if (name) setCallee(name);
    setCalling(true);
  };

  const exit = useExitItem("facetime");
  const help = useHelpMenu("Video Call");
  const menus: WinMenu[] = [
    { label: "&Call", items: [
      { label: "&New Call…", action: () => call() },
      { label: "Send &E-mail", action: () => openApp("mail") },
      WIN_SEP,
      exit,
    ] },
    { label: "&View", items: [
      { label: "&Directory", checked: view.directory, action: () => setView({ ...view, directory: !view.directory }) },
      { label: "&Mirror My Video", checked: prefs.mirror, action: () => setPrefs({ mirror: !prefs.mirror }) },
      WIN_SEP,
      { label: "&Status Bar", checked: view.statusBar, action: () => setView({ ...view, statusBar: !view.statusBar }) },
    ] },
    { label: "&Tools", items: [
      { label: camera.running ? "Stop &Video" : "Start &Video", disabled: camera.pending, action: camera.toggle },
      { label: "Take &Snapshot", disabled: !camera.running, action: snapshot },
      WIN_SEP,
      { label: "Check &Microphone", checked: mic.on, action: mic.toggle },
      { label: "&Test Speakers", disabled: !speaker.on, action: () => playTestTone(speaker.volume) },
    ] },
    help,
  ];

  return (
    <WinApp
      face
      menus={menus}
      className="flex-col"
      toolbar={(
        <WinToolbar label="Video Call">
          <WinTool text icon="phone" label="Call" onClick={() => call()} />
          <WinTool text icon="camera" label={camera.running ? "Stop Video" : "Start Video"} disabled={camera.pending} onClick={camera.toggle} />
          <WinTool text icon="image" label="Snapshot" disabled={!camera.running} onClick={snapshot} />
          <WinToolSep />
          <WinTool text icon="mail" label="Send Mail" onClick={() => openApp("mail")} />
        </WinToolbar>
      )}
      status={view.statusBar && (
        <WinStatus>
          <WinStatusField grow>{note || mic.error || "Not in a call"}</WinStatusField>
          <WinStatusField width={96}>{camera.running ? "Video: on" : "Video: off"}</WinStatusField>
          <WinStatusField width={96}>{mic.on ? "Mic check: on" : "Mic check: off"}</WinStatusField>
        </WinStatus>
      )}
    >
      <form className="wm-callbar" onSubmit={(event) => { event.preventDefault(); call(); }}>
        <label htmlFor={field}>Place a call to:</label>
        <input id={field} list={`${field}-list`} value={callee} onChange={(event) => setCallee(event.target.value)} />
        <datalist id={`${field}-list`}>{people.slice(0, 1).map((person) => <option key={person.id} value={person.name} />)}</datalist>
        <WinButton type="submit"><WinGlyph name="phone" />Call</WinButton>
      </form>
      <div className="wm-audio">
        <WinCheck label={<span className="wm-inline"><WinGlyph name="mic" />Microphone</span>} checked={mic.on} onChange={mic.toggle} />
        <span className="wm-meter" role="img" aria-label="Microphone level">
          {Array.from({ length: 16 }, (_, i) => <i key={i} data-on={mic.level * 22 > i || undefined} data-hot={i > 12 || undefined} />)}
        </span>
        <WinCheck label={<span className="wm-inline"><WinGlyph name="volume" />Speakers</span>} checked={speaker.on} onChange={() => setSpeaker({ ...speaker, on: !speaker.on })} />
        <Slider label="Speaker volume" min={0} max={1} step={0.05} value={speaker.volume} disabled={!speaker.on} onChange={(event) => setSpeaker({ ...speaker, volume: Number(event.target.value) })} />
        <WinButton className="wm-narrow" disabled={!speaker.on} onClick={() => playTestTone(speaker.volume)}>Test</WinButton>
      </div>
      <div className="wm-vc">
        <WinGroup label="My Video" className="wm-vc-video">
          <div className="wm-screen">
            <video ref={attach} autoPlay muted playsInline aria-label="Camera preview" className={cx(prefs.mirror && "-scale-x-100", !camera.running && "invisible")} />
            {!camera.running && <p role="status">{camera.error || (camera.pending ? "Starting the camera…" : "Video is stopped.")}</p>}
          </div>
          <div className="wm-vc-buttons">
            <WinButton primary disabled={camera.pending} onClick={camera.toggle}>
              <WinGlyph name={camera.running ? "stopSquare" : "play"} size={10} />
              {camera.running ? "Stop Video" : "Start Video"}
            </WinButton>
            <WinCheck label="Mirror" checked={prefs.mirror} onChange={() => setPrefs({ mirror: !prefs.mirror })} />
          </div>
        </WinGroup>
        {view.directory && (
          <div className="wm-vc-people">
            <p>Directory:</p>
            <WinDetails
              label="Directory"
              rows={people}
              rowKey={(row) => row.id}
              selected={picked}
              onSelect={setPicked}
              onOpen={(id) => (id === "owner" ? call(profile.name) : camera.toggle())}
              columns={[
                { id: "name", label: "Name", cell: (row) => <span className="wm-inline"><WinGlyph name="person" />{row.name}</span> },
                { id: "comment", label: "Comments", width: "56%", cell: (row) => row.comment },
              ]}
            />
            <div className="wm-vc-buttons">
              <WinButton disabled={picked !== "owner"} onClick={() => call(profile.name)}>Call</WinButton>
              <WinButton disabled={picked !== "owner"} onClick={() => openApp("mail")}>Send E-mail</WinButton>
            </div>
            <p className="wm-hint">Your video is shown in this window only. Nothing is recorded or sent.</p>
          </div>
        )}
      </div>

      {calling && (
        <WinDialog
          title="Video Call"
          icon="info"
          width={350}
          onClose={() => setCalling(false)}
          buttons={<>
            <WinButton primary onClick={() => { setCalling(false); openApp("mail"); }}>Send E-mail</WinButton>
            <WinButton onClick={() => setCalling(false)}>Cancel</WinButton>
          </>}
        >
          <p>Video Call cannot place a call to {callee.trim() || "anyone"} from this Web site.</p>
          <p className="mt-2">It shows your own camera so you can check it before a real call. To get in touch, send e-mail instead.</p>
        </WinDialog>
      )}
    </WinApp>
  );
}

/* --- Sound Recorder -------------------------------------------------------- */

const effects: [SoundEffect, string][] = [
  ["louder", "&Increase Volume (by 25%)"],
  ["quieter", "&Decrease Volume"],
  ["faster", "I&ncrease Speed (by 100%)"],
  ["slower", "D&ecrease Speed"],
  ["echo", "&Add Echo"],
  ["reverse", "&Reverse"],
];

export function SoundRecorder() {
  const voice = useVoiceMemos();
  const { memo, recording } = voice;
  const player = useMemoPlayer(recording ? undefined : memo);
  const [dialog, setDialog] = useState<"open" | "rename" | "delete" | "properties" | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const name = recording ? "New Recording" : memo?.name ?? "Sound";
  useWindowTitle("voice", `${name} - Sound Recorder`);

  const position = recording ? voice.elapsed : player.position;
  const length = recording ? voice.elapsed : player.duration;
  const choose = (id: string) => {
    voice.select(id);
    setDialog(null);
  };
  const saveWav = () => {
    const file = player.wav();
    if (file && memo) downloadFile(file, `${memo.name.replace(/[\\/:*?"<>|]/g, "-")}.wav`);
  };
  const state = recording ? "Recording" : voice.pending ? "Waiting for the microphone…" : player.playing ? "Playing" : player.failed ? "This sound cannot be played in this browser. Use File, Download Original." : !memo ? "Press the Record button to make a sound." : player.edited ? "Stopped. Changed: use File, Save As to keep it." : "Stopped";

  const exit = useExitItem("voice");
  const help = useHelpMenu("Sound Recorder");
  const idle = !memo || recording;
  const menus: WinMenu[] = [
    { label: "&File", items: [
      { label: "&New", disabled: recording || voice.pending, action: voice.record },
      { label: "&Open…", disabled: !voice.memos.length || recording, action: () => { setPicked(memo?.id ?? null); setDialog("open"); } },
      { label: "Save &As…", disabled: idle || !player.ready, action: saveWav },
      { label: "Download &Original", disabled: idle, action: () => memo && downloadFile(memo.blob, memoFileName(memo)) },
      { label: "&Revert", disabled: idle || !player.edited, action: player.revert },
      WIN_SEP,
      { label: "Rena&me…", disabled: idle, action: () => setDialog("rename") },
      { label: "&Delete…", disabled: idle, action: () => setDialog("delete") },
      WIN_SEP,
      ...voice.memos.slice(0, 6).map((item, i): WinMenuItem => ({ label: `&${i + 1} ${item.name}`, checked: item.id === memo?.id, disabled: recording, action: () => voice.select(item.id) })),
      ...(voice.memos.length ? [WIN_SEP] : []),
      exit,
    ] },
    { label: "&Edit", items: [
      { label: "Delete &Before Current Position", disabled: idle || !player.ready || position <= 0, action: () => player.trim("before") },
      { label: "Delete &After Current Position", disabled: idle || !player.ready || position <= 0, action: () => player.trim("after") },
      WIN_SEP,
      { label: "Audio P&roperties", disabled: idle || !player.info, action: () => setDialog("properties") },
    ] },
    { label: "Effect&s", items: effects.flatMap(([effect, label], i): WinMenuItem[] => [
      ...(i === 2 || i === 4 ? [WIN_SEP] : []),
      { label, disabled: idle || !player.ready, action: () => player.effect(effect) },
    ]) },
    help,
  ];

  return (
    <WinApp
      face
      menus={menus}
      className="wm-sr flex-col"
      status={<WinStatus><WinStatusField grow>{voice.notice || state}</WinStatusField><WinStatusField width={110}>{voice.memos.length} {voice.memos.length === 1 ? "sound" : "sounds"}</WinStatusField></WinStatus>}
    >
      <div className="wm-sr-deck">
        <div className="wm-sr-top">
          <p>Position:<br /><b>{position.toFixed(2)} sec.</b></p>
          <span className="wm-well">
            <Scope active={recording || player.playing} width={132} height={34} draw={(pen, width, height) => drawLine(pen, width, height, recording ? voice.inputWave() : player.wave())} />
          </span>
          <p>Length:<br /><b>{length.toFixed(2)} sec.</b></p>
        </div>
        <Slider label="Position" min={0} max={Math.max(length, 0.01)} step={0.01} value={position} disabled={idle || !player.ready} onChange={(event) => player.seek(Number(event.target.value))} />
        <div className="wm-sr-buttons">
          <WinButton aria-label="Seek To Start" title="Seek To Start" disabled={idle || !player.ready} onClick={() => player.seek(0)}><WinGlyph name="rewind" /></WinButton>
          <WinButton aria-label="Seek To End" title="Seek To End" disabled={idle || !player.ready} onClick={() => { player.pause(); player.seek(player.duration); }}><WinGlyph name="fastForward" /></WinButton>
          <WinButton aria-label="Play" title="Play" disabled={idle || !player.ready || player.playing} onClick={player.play}><WinGlyph name="play" /></WinButton>
          <WinButton aria-label="Stop" title="Stop" disabled={!recording && !player.playing} onClick={recording ? voice.finish : player.pause}><WinGlyph name="stopSquare" /></WinButton>
          <WinButton aria-label="Record" title="Record" disabled={recording || voice.pending} onClick={voice.record}><WinGlyph name="record" /></WinButton>
        </div>
      </div>
      <div className="wm-sr-list">
        <p>Recorded sounds:</p>
        <WinDetails
          label="Recorded sounds"
          rows={voice.memos}
          rowKey={(row) => row.id}
          selected={recording ? null : memo?.id}
          onSelect={(id) => { if (!recording) voice.select(id); }}
          onOpen={(id) => { if (!recording && id === memo?.id) player.play(); }}
          empty="No sounds yet. Press the Record button (the red dot) to make one. Sounds are kept in this browser."
          columns={[
            { id: "name", label: "Name", cell: (row) => <span className="wm-inline"><WinGlyph name="note" />{row.name}</span> },
            { id: "length", label: "Length", width: 76, align: "right", cell: (row) => (row.duration === undefined ? "" : `${row.duration.toFixed(1)} sec.`) },
            { id: "date", label: "Recorded", width: 100, cell: (row) => memoDate(row) },
          ]}
        />
      </div>

      {dialog === "open" && (
        <WinDialog
          title="Open"
          width={360}
          onClose={() => setDialog(null)}
          buttons={<>
            <WinButton primary disabled={!picked} onClick={() => picked && choose(picked)}>Open</WinButton>
            <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
          </>}
        >
          <p className="mb-2">Look in: <b>Recorded sounds</b></p>
          <div className="flex h-40">
            <WinDetails
              label="Sounds"
              rows={voice.memos}
              rowKey={(row) => row.id}
              selected={picked}
              onSelect={setPicked}
              onOpen={choose}
              columns={[
                { id: "name", label: "Name", cell: (row) => <span className="wm-inline"><WinGlyph name="note" />{row.name}</span> },
                { id: "date", label: "Recorded", width: 100, cell: (row) => memoDate(row) },
              ]}
            />
          </div>
        </WinDialog>
      )}
      {dialog === "rename" && memo && (
        <WinDialog title="Rename" width={300} onClose={() => setDialog(null)} buttons={<WinButton primary onClick={() => setDialog(null)}>Close</WinButton>}>
          <label className="grid gap-1">
            Sound name:
            <input
              autoFocus
              className="px-1"
              defaultValue={memo.name}
              onFocus={(event) => event.currentTarget.select()}
              onBlur={(event) => voice.rename(memo.id, event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                voice.rename(memo.id, event.currentTarget.value);
                setDialog(null);
              }}
            />
          </label>
        </WinDialog>
      )}
      {dialog === "delete" && memo && (
        <WinDialog
          title="Confirm Sound Delete"
          icon="warning"
          width={340}
          onClose={() => setDialog(null)}
          buttons={<>
            <WinButton primary onClick={() => { setDialog(null); void voice.remove(memo.id); }}>Yes</WinButton>
            <WinButton onClick={() => setDialog(null)}>No</WinButton>
          </>}
        >
          Are you sure you want to delete &apos;{memo.name}&apos;? It is removed from this browser and cannot be brought back.
        </WinDialog>
      )}
      {dialog === "properties" && memo && player.info && (
        <WinDialog title={`Properties for ${memo.name}`} width={320} onClose={() => setDialog(null)} buttons={<WinButton primary onClick={() => setDialog(null)}>OK</WinButton>}>
          <dl className="wm-facts">
            <dt>Recorded:</dt><dd>{new Date(memo.created).toLocaleString()}</dd>
            <dt>Length:</dt><dd>{player.info.seconds.toFixed(2)} sec.</dd>
            <dt>Data size:</dt><dd>{memo.blob.size.toLocaleString()} bytes</dd>
            <dt>Saved as:</dt><dd>{memo.blob.type || "Unknown format"}</dd>
            <dt>Audio format:</dt><dd>PCM {player.info.sampleRate.toLocaleString()} Hz, 16 Bit, {player.info.channels === 1 ? "Mono" : "Stereo"}</dd>
          </dl>
        </WinDialog>
      )}
    </WinApp>
  );
}

/* --- Media Player ---------------------------------------------------------- */

type Visual = "bars" | "scope" | "art";
const playerView = { visual: "bars" as Visual, playlist: true, statusBar: true };
const visuals: [Visual, string][] = [["bars", "&Bars"], ["scope", "&Scope"], ["art", "&Album Art"]];
const two = (seconds: number) => clock(seconds).padStart(5, "0");

function drawBars(pen: CanvasRenderingContext2D, width: number, height: number, bands: Uint8Array | null) {
  const count = 28;
  const step = width / count;
  for (let bar = 0; bar < count; bar += 1) {
    // The tunes sit low, so each bar is one narrow band from the bottom of the range.
    const level = bands ? bands[bar + 1] / 255 : 0;
    const lit = Math.max(1, Math.round(level * (height / 4)));
    for (let block = 0; block < lit; block += 1) {
      pen.fillStyle = block > (height / 4) * 0.8 ? "#ff3030" : block > (height / 4) * 0.55 ? "#ffe000" : "#00d000";
      pen.fillRect(Math.round(bar * step) + 1, height - block * 4 - 3, Math.round(step) - 2, 3);
    }
  }
}

function TrackPicker({ player, onClose }: { player: MusicPlayer; onClose: () => void }) {
  const [picked, setPicked] = useState<string | null>(player.track.id);
  const open = (id: string) => {
    player.play(id);
    onClose();
  };
  return (
    <WinDialog
      title="Open"
      width={400}
      onClose={onClose}
      buttons={<>
        <WinButton primary disabled={!picked} onClick={() => picked && open(picked)}>Open</WinButton>
        <WinButton onClick={onClose}>Cancel</WinButton>
      </>}
    >
      <p className="mb-2">Look in: <b>My Music</b></p>
      <div className="flex h-44">
        <WinDetails
          label="Clips"
          rows={tracks}
          rowKey={(row) => row.id}
          selected={picked}
          onSelect={setPicked}
          onOpen={open}
          columns={[
            { id: "name", label: "Name", cell: (row) => <span className="wm-inline"><WinGlyph name="note" />{row.title}</span> },
            { id: "album", label: "Album", width: 110, cell: (row) => albumOf(row).title },
            { id: "length", label: "Length", width: 52, align: "right", cell: (row) => clock(trackLength(row)) },
          ]}
        />
      </div>
    </WinDialog>
  );
}

export function MediaPlayer() {
  const player = useMusic();
  const [view, setView] = useLibraryStorage("media-player", playerView);
  const [dialog, setDialog] = useState<"open" | "properties" | null>(null);
  const { track, prefs } = player;
  const album = albumOf(track);
  const loved = prefs.loved.includes(track.id);
  useWindowTitle("music", `${track.title} - Media Player`);

  const state = player.error || (player.playing ? "Playing" : player.loaded && player.position > 0 ? "Paused" : "Stopped");
  const nudge = (by: number) => player.setVolume(Math.min(1, Math.max(0, Math.round((prefs.volume + by) * 20) / 20)));
  const exit = useExitItem("music");
  const help = useHelpMenu("Media Player");
  const menus: WinMenu[] = [
    { label: "&File", items: [
      { label: "&Open…", action: () => setDialog("open") },
      { label: "P&roperties", action: () => setDialog("properties") },
      WIN_SEP,
      exit,
    ] },
    { label: "&View", items: [
      ...visuals.map(([id, label]): WinMenuItem => ({ label, radio: true, checked: view.visual === id, action: () => setView({ ...view, visual: id }) })),
      WIN_SEP,
      { label: "&Playlist", checked: view.playlist, action: () => setView({ ...view, playlist: !view.playlist }) },
      { label: "S&tatus Bar", checked: view.statusBar, action: () => setView({ ...view, statusBar: !view.statusBar }) },
    ] },
    { label: "&Play", items: [
      { label: player.playing ? "&Pause" : "&Play", hint: "Space", action: player.toggle },
      { label: "&Stop", disabled: !player.loaded, action: player.stop },
      WIN_SEP,
      { label: "Skip &Back", action: player.previous },
      { label: "Skip &Forward", action: player.next },
      { label: "Re&wind", disabled: !player.loaded, action: () => player.seek(player.position - 5) },
      { label: "F&ast Forward", disabled: !player.loaded, action: () => player.seek(player.position + 5) },
      WIN_SEP,
      { label: "&Repeat", checked: prefs.repeat, action: player.toggleRepeat },
      { label: "S&huffle", checked: prefs.shuffle, action: player.toggleShuffle },
      WIN_SEP,
      { label: "Volume &Up", disabled: prefs.volume >= 1, action: () => nudge(0.1) },
      { label: "Volume &Down", disabled: prefs.volume <= 0, action: () => nudge(-0.1) },
      { label: "&Mute", checked: prefs.muted, action: player.toggleMute },
    ] },
    { label: "F&avorites", items: [
      { label: loved ? "&Remove from Favorites" : "&Add to Favorites", action: () => player.toggleLoved(track.id) },
      ...(prefs.loved.length ? [WIN_SEP] : []),
      ...tracks.filter((item) => prefs.loved.includes(item.id)).map((item): WinMenuItem => ({ label: item.title, checked: item.id === track.id, action: () => player.play(item.id) })),
    ] },
    help,
  ];

  return (
    <WinApp
      face
      menus={menus}
      className="wm-mp flex-col"
      status={view.statusBar && (
        <WinStatus>
          <WinStatusField grow><span className="wm-inline"><WinGlyph name={player.playing ? "play" : player.loaded && player.position > 0 ? "pause" : "stopSquare"} size={8} />{state}</span></WinStatusField>
          <WinStatusField width={104}>{two(player.position)} / {two(player.duration)}</WinStatusField>
        </WinStatus>
      )}
    >
      <div
        className="wm-mp-main"
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key !== " " || (event.target as HTMLElement).closest("button, input, a")) return;
          event.preventDefault();
          player.toggle();
        }}
      >
        <div className="wm-mp-video">
          {view.visual === "art" ? (
            <div className="wm-mp-art" style={{ backgroundImage: `linear-gradient(135deg, ${album.colors[0]}, ${album.colors[1]})` }}>
              <WinGlyph name="note" size={32} />
              <b>{album.title}</b>
            </div>
          ) : (
            <Scope
              key={view.visual}
              active={player.playing}
              width={280}
              height={96}
              draw={(pen, width, height) => (view.visual === "bars" ? drawBars(pen, width, height, player.spectrum()) : drawLine(pen, width, height, player.wave()))}
            />
          )}
        </div>
        <Slider className="wm-mp-seek" label="Seek" min={0} max={player.duration} step={0.1} value={player.position} disabled={!player.loaded} onChange={(event) => player.seek(Number(event.target.value))} />
        <div className="wm-mp-controls">
          <WinTool icon="play" label="Play" disabled={player.playing} onClick={() => player.play()} />
          <WinTool icon="pause" label="Pause" disabled={!player.playing} onClick={player.pause} />
          <WinTool icon="stopSquare" label="Stop" disabled={!player.loaded} onClick={player.stop} />
          <WinToolSep />
          <WinTool icon="previous" label="Skip Back" onClick={player.previous} />
          <WinTool icon="rewind" label="Rewind" disabled={!player.loaded} onClick={() => player.seek(player.position - 5)} />
          <WinTool icon="fastForward" label="Fast Forward" disabled={!player.loaded} onClick={() => player.seek(player.position + 5)} />
          <WinTool icon="next" label="Skip Forward" onClick={player.next} />
          <WinToolSep />
          <WinTool icon={prefs.muted ? <Art>{muteArt}</Art> : "volume"} label="Mute" pressed={prefs.muted} onClick={player.toggleMute} />
          <Slider className="wm-mp-volume" label="Volume" min={0} max={1} step={0.05} value={prefs.muted ? 0 : prefs.volume} onChange={(event) => player.setVolume(Number(event.target.value))} />
        </div>
        <dl className="wm-mp-info">
          <dt>Show:</dt><dd>{album.title}</dd>
          <dt>Clip:</dt><dd>{track.title}</dd>
          <dt>Author:</dt><dd>{musicArtist}</dd>
          <dt>Copyright:</dt><dd>Generated in your browser as it plays</dd>
        </dl>
      </div>
      {view.playlist && (
        <div className="wm-mp-list">
          <WinDetails
            label="Playlist"
            rows={tracks}
            rowKey={(row) => row.id}
            selected={track.id}
            onSelect={player.select}
            onOpen={player.play}
            columns={[
              { id: "number", label: "#", width: 26, align: "right", cell: (row) => tracks.indexOf(row) + 1 },
              { id: "name", label: "Clip", cell: (row) => <span className="wm-inline"><WinGlyph name={row.id === track.id && player.playing ? "play" : "note"} />{row.title}{prefs.loved.includes(row.id) && <WinGlyph name="star" size={8} />}</span> },
              { id: "album", label: "Show", width: 116, cell: (row) => albumOf(row).title },
              { id: "length", label: "Length", width: 50, align: "right", cell: (row) => clock(trackLength(row)) },
            ]}
          />
        </div>
      )}

      {dialog === "open" && <TrackPicker player={player} onClose={() => setDialog(null)} />}
      {dialog === "properties" && (
        <WinDialog title="Properties" width={330} onClose={() => setDialog(null)} buttons={<WinButton primary onClick={() => setDialog(null)}>OK</WinButton>}>
          <dl className="wm-facts">
            <dt>Clip:</dt><dd>{track.title}</dd>
            <dt>Show:</dt><dd>{album.title} ({album.genre})</dd>
            <dt>Author:</dt><dd>{musicArtist}</dd>
            <dt>Duration:</dt><dd>{two(player.duration)}</dd>
            <dt>Media type:</dt><dd>Synthesised audio, 44,100 Hz, Mono</dd>
            <dt>Source:</dt><dd>A pattern of {track.notes.length} notes, drawn as sound in your browser. Nothing is downloaded.</dd>
          </dl>
        </WinDialog>
      )}
    </WinApp>
  );
}

/* --- Radio ----------------------------------------------------------------- */

const radioView = { statusBar: true };

export function Radio() {
  const { follows, toggleFollow } = usePodcasts();
  const [view, setView] = useLibraryStorage("radio", radioView);
  const [tuned, setTuned] = useState(shows[0].title);
  const [playing, setPlaying] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const station = shows.find((show) => show.title === tuned) ?? shows[0];
  const preset = follows.indexOf(station.title);
  const live = playing && !!station.embed;
  useWindowTitle("podcasts", `${station.title} - Radio`);

  const tune = (title: string) => {
    setTuned(title);
    setPlaying(false);
    setPicked(null);
  };
  const visit = (show: Show) => window.open(show.link, "_blank", "noopener,noreferrer");
  const step = (by: number) => tune(shows[(shows.indexOf(station) + by + shows.length) % shows.length].title);
  const programmes = [
    ...(station.embed ? [{ id: "featured", title: "Featured episode", where: "Plays in Radio", run: () => setPlaying(true) }] : []),
    { id: "all", title: "All episodes", where: station.site, run: () => visit(station) },
  ];

  const exit = useExitItem("podcasts");
  const help = useHelpMenu("Radio");
  const menus: WinMenu[] = [
    { label: "&File", items: [
      { label: "&Visit Station's Web Site", action: () => visit(station) },
      WIN_SEP,
      exit,
    ] },
    { label: "&Station", items: [
      { label: "&Play", disabled: !station.embed || live, action: () => setPlaying(true) },
      { label: "&Stop", disabled: !live, action: () => setPlaying(false) },
      WIN_SEP,
      { label: "&Next Station", action: () => step(1) },
      { label: "P&revious Station", action: () => step(-1) },
      WIN_SEP,
      ...shows.map((show): WinMenuItem => ({ label: show.title, radio: true, checked: show === station, action: () => tune(show.title) })),
    ] },
    { label: "&Presets", items: [
      { label: preset < 0 ? "&Add Station to Presets" : "&Remove Station from Presets", action: () => toggleFollow(station.title) },
      ...(follows.length ? [WIN_SEP] : []),
      ...follows.map((title, i): WinMenuItem => ({ label: `&${i + 1} ${title}`, checked: title === station.title, action: () => tune(title) })),
    ] },
    { label: "&View", items: [{ label: "&Status Bar", checked: view.statusBar, action: () => setView({ statusBar: !view.statusBar }) }] },
    help,
  ];

  return (
    <WinApp
      face
      menus={menus}
      className="wm-radio flex-col"
      toolbar={(
        <WinToolbar label="Radio">
          <WinTool side icon="play" label="Play" disabled={!station.embed || live} onClick={() => setPlaying(true)} />
          <WinTool side icon="stopSquare" label="Stop" disabled={!live} onClick={() => setPlaying(false)} />
          <WinToolSep />
          <WinTool icon="previous" label="Previous Station" onClick={() => step(-1)} />
          <WinTool icon="next" label="Next Station" onClick={() => step(1)} />
          <WinToolSep />
          <WinTool side icon="globe" label="Web Site" onClick={() => visit(station)} />
          <WinTool side icon="favorites" label={preset < 0 ? "Add Preset" : "Remove Preset"} pressed={preset >= 0} onClick={() => toggleFollow(station.title)} />
        </WinToolbar>
      )}
      status={view.statusBar && (
        <WinStatus>
          <WinStatusField grow>{live ? `Tuned in: ${station.title}. Use the player's own play button to start the sound.` : station.embed ? "Stopped. Press Play to listen here." : `Stopped. This station plays on ${station.site}.`}</WinStatusField>
          <WinStatusField width={84}>{follows.length} {follows.length === 1 ? "preset" : "presets"}</WinStatusField>
        </WinStatus>
      )}
    >
      <div className="wm-lcd" role="status" aria-label={`Tuned to ${station.title}`}>
        <div>
          <b>{station.title}</b>
          <span>{preset < 0 ? "" : `P${preset + 1} `}{live ? "ON AIR" : "STOP"}</span>
        </div>
        <p><span key={station.title + live}>{live ? "A featured episode is ready in the player below" : station.embed ? "Press Play to hear a featured episode" : `Tune in at ${station.site}`} *** {station.about} *** {station.category} ***</span></p>
      </div>
      <div className="wm-presets" role="group" aria-label="Presets">
        <span>Presets:</span>
        {Array.from({ length: Math.max(6, follows.length) }, (_, i) => (
          <WinButton key={i} className="wm-narrow" title={follows[i] ?? "Empty preset"} aria-label={follows[i] ? `Preset ${i + 1}: ${follows[i]}` : `Preset ${i + 1}, empty`} aria-pressed={follows[i] === station.title} disabled={!follows[i]} onClick={() => tune(follows[i])}>{i + 1}</WinButton>
        ))}
      </div>
      <div className="wm-radio-panes">
        <div className="wm-pane">
          <p>Station guide:</p>
          <WinDetails
            label="Station guide"
            rows={shows}
            rowKey={(row) => row.title}
            selected={station.title}
            onSelect={tune}
            onOpen={(title) => { tune(title); if (shows.find((show) => show.title === title)?.embed) setPlaying(true); }}
            columns={[
              { id: "name", label: "Station", cell: (row) => <span className="wm-inline"><Art>{dishArt}</Art>{row.title}</span> },
              { id: "format", label: "Format", width: 82, cell: (row) => row.category },
              { id: "preset", label: "Preset", width: 46, cell: (row) => (follows.includes(row.title) ? follows.indexOf(row.title) + 1 : "") },
            ]}
          />
        </div>
        <div className="wm-pane">
          <p>Programmes on {station.title}:</p>
          <WinDetails
            label="Programmes"
            rows={programmes}
            rowKey={(row) => row.id}
            selected={picked}
            onSelect={setPicked}
            onOpen={(id) => programmes.find((row) => row.id === id)?.run()}
            columns={[
              { id: "title", label: "Programme", cell: (row) => <span className="wm-inline"><WinGlyph name="note" />{row.title}</span> },
              { id: "where", label: "Where", width: 130, cell: (row) => row.where },
            ]}
          />
          <div className="wm-vc-buttons">
            <WinButton disabled={!picked} onClick={() => programmes.find((row) => row.id === picked)?.run()}>{picked === "all" ? "Go to Site" : "Listen"}</WinButton>
          </div>
        </div>
      </div>
      {live && station.embed && (
        <div className="wm-radio-player win-sunken">
          <iframe title={`${station.title} player`} src={`${station.embed}?dark=false`} sandbox={embedSandbox} loading="lazy" />
        </div>
      )}
    </WinApp>
  );
}

/* --- TV (a programme guide) ------------------------------------------------ */

type Programme = {
  id: string;
  channel: number;
  title: string;
  about: string;
  /** First half-hour slot and how many it fills. */
  start: number;
  span: number;
  kind: "clip" | "file" | "open" | "app";
  /** The clip id or the app to open. */
  target: string;
};
const slots = 4;
const channels = [
  { number: 2, name: "SAMPLE", icon: "tv" },
  { number: 3, name: "FILES", icon: "folder" },
  { number: 5, name: "MUSIC", icon: "music" },
  { number: 7, name: "RADIO", icon: "podcasts" },
  { number: 9, name: "BOOKS", icon: "books" },
  { number: 11, name: "PHOTO", icon: "photos" },
] satisfies { number: number; name: string; icon: PixelIconName }[];

/** Lays the things there are to watch (and hear, and read) out as TV listings. */
function listings(files: { id: string; title: string; about: string }[]): Programme[] {
  const app = (channel: number, target: AppId, items: [string, string, number][]) => {
    let start = 0;
    return items.map(([title, about, span], i): Programme => {
      const programme = { id: `${target}-${i}`, channel, title, about, start, span, kind: "app" as const, target };
      start += span;
      return programme;
    });
  };
  const shown = files.slice(-(slots - 1));
  const photos = elsewhere.find((item) => item.app === "photos");
  return [
    ...Array.from({ length: slots }, (_, i): Programme => ({ id: `sample-${i}`, channel: 0, title: sampleClip.title, about: sampleClip.about, start: i, span: 1, kind: "clip", target: sampleClip.id })),
    ...shown.map((file, i): Programme => ({ id: file.id, channel: 1, title: file.title, about: file.about, start: i, span: 1, kind: "file", target: file.id })),
    { id: "open-file", channel: 1, title: "Open a Video File…", about: "Choose a video file from this computer to watch it here. It is never uploaded, and it is forgotten when TV closes.", start: shown.length, span: slots - shown.length, kind: "open", target: "" },
    ...app(2, "music", albums.map((album, i) => [album.title, `${album.genre}. ${album.about} Opens in Media Player.`, i === 0 ? 2 : 1])),
    ...app(3, "podcasts", shows.slice(0, slots).map((show) => [show.title, `${show.about} Opens in Radio.`, 1])),
    ...app(4, "books", books.map((book, i) => [book.title, `${book.author}, in ${book.chapters.length} short chapters. Opens in Bookshelf.`, i === books.length - 1 ? 2 : 1])),
    ...app(5, "photos", [[photos?.title ?? "Photo library", `${photos?.about ?? ""} Opens in My Pictures.`, slots]]),
  ];
}

export function TvWin() {
  const tv = useTV();
  const { openApp } = useDesktopActions();
  const [view, setView] = useState<"guide" | "search">("guide");
  const [statusBar, setStatusBar] = useLibraryStorage("tv-status-bar", true);
  const [picked, setPicked] = useState("sample-0");
  const [query, setQuery] = useState("");
  // The guide starts at the half hour just gone.
  const [from] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() < 30 ? 0 : 30, 0, 0);
    return now.getTime();
  });
  const input = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const guide = listings(tv.files);
  const programme = guide.find((item) => item.id === picked) ?? guide[0];
  const clip = tv.watching;
  useWindowTitle("tv", `${clip ? clip.title : view === "search" ? "Search" : "Program Guide"} - TV`);

  const time = (slot: number) => new Date(from + slot * 1800000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const when = (item: Programme) => `${time(item.start)} to ${time(item.start + item.span)}`;
  const run = (item: Programme) => {
    setPicked(item.id);
    if (item.kind === "open") input.current?.click();
    else if (item.kind === "app") openApp(item.target as AppId);
    else tv.watch(item.target);
  };
  const words = query.trim().toLowerCase();
  const found = guide.filter((item, i) => guide.findIndex((other) => other.title === item.title) === i && `${item.title} ${item.about} ${channels[item.channel].name}`.toLowerCase().includes(words));
  /** Arrow keys walk the grid the way a remote control would. */
  const move = (event: KeyboardEvent) => {
    const row = guide.filter((item) => item.channel === programme.channel);
    let next: Programme | undefined;
    if (event.key === "ArrowRight") next = row[row.indexOf(programme) + 1];
    else if (event.key === "ArrowLeft") next = row[row.indexOf(programme) - 1];
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const channel = programme.channel + (event.key === "ArrowDown" ? 1 : -1);
      next = guide.find((item) => item.channel === channel && item.start <= programme.start && programme.start < item.start + item.span);
    } else return;
    event.preventDefault();
    if (!next) return;
    setPicked(next.id);
    grid.current?.querySelector<HTMLElement>(`[data-programme="${CSS.escape(next.id)}"]`)?.focus();
  };

  const exit = useExitItem("tv");
  const help = useHelpMenu("TV");
  const menus: WinMenu[] = [
    { label: "&File", items: [
      { label: "&Open Video File…", action: () => input.current?.click() },
      { label: "&Close Video", disabled: !clip, action: () => tv.watch(null) },
      WIN_SEP,
      exit,
    ] },
    { label: "&View", items: [
      { label: "Program &Guide", radio: true, checked: !clip && view === "guide", action: () => { tv.watch(null); setView("guide"); } },
      { label: "&Search", radio: true, checked: !clip && view === "search", action: () => { tv.watch(null); setView("search"); } },
      WIN_SEP,
      { label: "Status &Bar", checked: statusBar, action: () => setStatusBar(!statusBar) },
    ] },
    help,
  ];

  const viewer = (
    <aside className="wm-tv-viewer">
      <div className="wm-tv-preview">
        <Pixel name={programme.kind === "app" ? pixelFor(programme.target as AppId) : channels[programme.channel].icon} size={48} />
      </div>
      <h2>{programme.title}</h2>
      <p className="wm-tv-when">{channels[programme.channel].number} {channels[programme.channel].name}<br />{when(programme)}</p>
      <p>{programme.about}</p>
      <div className="wm-tv-actions">
        <WinButton primary onClick={() => run(programme)}>{programme.kind === "app" ? "Open" : programme.kind === "open" ? "Browse…" : "Watch"}</WinButton>
        {programme.kind === "file" && <WinButton onClick={() => { tv.removeFile(programme.target); setPicked("open-file"); }}>Remove</WinButton>}
      </div>
    </aside>
  );

  return (
    <WinApp
      menus={menus}
      className="wm-tv"
      toolbar={(
        <WinToolbar label="TV">
          <WinTool text icon="details" label="Guide" pressed={!clip && view === "guide"} onClick={() => { tv.watch(null); setView("guide"); }} />
          <WinTool text icon="search" label="Search" pressed={!clip && view === "search"} onClick={() => { tv.watch(null); setView("search"); }} />
          <WinToolSep />
          <WinTool text icon="open" label="Open File" onClick={() => input.current?.click()} />
          {clip && <WinTool text icon="stop" label="Close Video" onClick={() => tv.watch(null)} />}
        </WinToolbar>
      )}
      status={statusBar && (
        <WinStatus>
          <WinStatusField grow>{clip ? `Watching: ${clip.title}` : view === "search" ? `${found.length} ${found.length === 1 ? "programme" : "programmes"} found` : "Use the arrow keys to move around the guide. Press Enter to watch."}</WinStatusField>
          <WinStatusField width={92}>{channels.length} channels</WinStatusField>
        </WinStatus>
      )}
    >
      <input
        hidden
        ref={input}
        type="file"
        accept="video/*"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) tv.openFile(file);
          event.target.value = "";
        }}
      />
      {clip ? (
        <video key={clip.url} controls autoPlay playsInline aria-label={clip.title} src={clip.url} className="wm-tv-video" />
      ) : view === "guide" ? <>
        <div ref={grid} className="wm-guide" role="grid" aria-label="Program Guide" onKeyDown={move}>
          <div role="row" className="wm-guide-times">
            <span role="columnheader">{new Date(from).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}</span>
            {Array.from({ length: slots }, (_, i) => <span key={i} role="columnheader">{time(i)}</span>)}
          </div>
          {channels.map((channel, row) => (
            <div key={channel.name} role="row" className="wm-guide-row">
              <span role="rowheader"><b>{channel.number}</b>{channel.name}</span>
              {guide.filter((item) => item.channel === row).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="gridcell"
                  data-programme={item.id}
                  aria-selected={item.id === programme.id}
                  tabIndex={item.id === programme.id ? 0 : -1}
                  style={{ gridColumn: `span ${item.span}` }}
                  onClick={() => setPicked(item.id)}
                  onDoubleClick={() => run(item)}
                  onKeyDown={(event) => { if (event.key === "Enter") run(item); }}
                >
                  {item.title}
                </button>
              ))}
            </div>
          ))}
        </div>
        {viewer}
      </> : <>
        <div className="wm-tv-search">
          <label className="wm-inline">
            Search for:
            <input autoFocus type="search" className="min-w-0 flex-1 px-1" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <WinDetails
            label="Search results"
            rows={found}
            rowKey={(row) => row.id}
            selected={picked}
            onSelect={setPicked}
            onOpen={(id) => { const item = guide.find((entry) => entry.id === id); if (item) run(item); }}
            empty="No programmes match. Try another word."
            columns={[
              { id: "title", label: "Title", cell: (row) => row.title },
              { id: "channel", label: "Channel", width: 86, cell: (row) => `${channels[row.channel].number} ${channels[row.channel].name}` },
              { id: "time", label: "Time", width: 76, cell: (row) => time(row.start) },
            ]}
          />
        </div>
        {viewer}
      </>}
    </WinApp>
  );
}

/* --- Bookshelf ------------------------------------------------------------- */

type Place = { book: string; chapter: number } | null;
const shelfView = { contents: true, statusBar: true };

export function Bookshelf() {
  const shelf = useBooks();
  const [view, setView] = useLibraryStorage("bookshelf", shelfView);
  const [trail, setTrail] = useState<{ pages: Place[]; at: number }>({ pages: [null], at: 0 });
  const [closed, setClosed] = useState<string[]>([]);
  const [tab, setTab] = useState<"contents" | "search">("contents");
  const [query, setQuery] = useState("");
  const place = trail.pages[trail.at];
  const book = books.find((item) => item.id === place?.book);
  const chapter = book && place ? book.chapters[place.chapter] : undefined;
  useWindowTitle("books", `${book ? book.title : "Contents"} - Bookshelf`);

  const go = (next: Place) => {
    if (next) shelf.turnTo(next.book, next.chapter);
    setTrail({ pages: [...trail.pages.slice(0, trail.at + 1), next], at: trail.at + 1 });
  };
  const travel = (by: number) => {
    const next = trail.pages[trail.at + by];
    if (next) shelf.turnTo(next.book, next.chapter);
    setTrail({ ...trail, at: trail.at + by });
  };
  /** The chapter before or after this one, running on from book to book. */
  const neighbour = (by: number): Place => {
    if (!book || !place) return by > 0 ? { book: books[0].id, chapter: 0 } : null;
    const all = books.flatMap((item) => item.chapters.map((_, i) => ({ book: item.id, chapter: i })));
    return all[all.findIndex((item) => item.book === place.book && item.chapter === place.chapter) + by] ?? null;
  };
  const words = query.trim().toLowerCase();
  const found = words ? books.flatMap((item) => item.chapters.flatMap((entry, i) => (`${entry.title} ${entry.text.join(" ")}`.toLowerCase().includes(words) ? [{ id: `${item.id}:${i}`, book: item, chapter: i, title: entry.title }] : []))) : [];
  const reading = books.find((item) => shelf.started(item) && !shelf.finished(item));

  const exit = useExitItem("books");
  const help = useHelpMenu("Bookshelf");
  const menus: WinMenu[] = [
    { label: "&File", items: [
      { label: "&Mark Book as Unread", disabled: !book || !shelf.started(book), action: () => { if (book) shelf.markUnread(book.id); go(null); } },
      WIN_SEP,
      exit,
    ] },
    { label: "&View", items: [
      { label: "&Contents Pane", checked: view.contents, action: () => setView({ ...view, contents: !view.contents }) },
      { label: "&Status Bar", checked: view.statusBar, action: () => setView({ ...view, statusBar: !view.statusBar }) },
      WIN_SEP,
      { label: "&Larger Text", disabled: !shelf.canGrow, action: () => shelf.resize(2) },
      { label: "S&maller Text", disabled: !shelf.canShrink, action: () => shelf.resize(-2) },
    ] },
    { label: "&Go", items: [
      { label: "&Back", disabled: trail.at === 0, action: () => travel(-1) },
      { label: "&Forward", disabled: trail.at >= trail.pages.length - 1, action: () => travel(1) },
      WIN_SEP,
      { label: "&Home", disabled: !place, action: () => go(null) },
      { label: "&Previous Chapter", disabled: !place || !neighbour(-1), action: () => go(neighbour(-1)) },
      { label: "&Next Chapter", disabled: !neighbour(1), action: () => go(neighbour(1)) },
    ] },
    help,
  ];

  return (
    <WinApp
      face
      menus={menus}
      className="wm-shelf"
      toolbar={(
        <WinToolbar label="Bookshelf">
          <WinTool text icon="panes" label={view.contents ? "Hide" : "Show"} onClick={() => setView({ ...view, contents: !view.contents })} />
          <WinTool text icon="back" label="Back" disabled={trail.at === 0} onClick={() => travel(-1)} />
          <WinTool text icon="forward" label="Forward" disabled={trail.at >= trail.pages.length - 1} onClick={() => travel(1)} />
          <WinTool text icon="home" label="Home" disabled={!place} onClick={() => go(null)} />
          <WinToolSep />
          <WinTool text icon="zoomIn" label="Larger" disabled={!shelf.canGrow} onClick={() => shelf.resize(2)} />
          <WinTool text icon="zoomOut" label="Smaller" disabled={!shelf.canShrink} onClick={() => shelf.resize(-2)} />
        </WinToolbar>
      )}
      status={view.statusBar && (
        <WinStatus>
          <WinStatusField grow>{book && place ? `${book.title}: chapter ${place.chapter + 1} of ${book.chapters.length}` : "Choose a book from the Contents."}</WinStatusField>
          <WinStatusField width={96}>{book ? `${Math.round(shelf.progress(book) * 100)}% read` : `${books.length} books`}</WinStatusField>
        </WinStatus>
      )}
    >
      {view.contents && (
        <WinTabs className="wm-shelf-nav" tabs={[{ id: "contents", label: "Contents" }, { id: "search", label: "Search" }]} value={tab} onChange={setTab}>
          {tab === "contents" ? (
            <ul className="wm-tree win-sunken" role="tree" aria-label="Contents">
              {books.map((item) => {
                const open = !closed.includes(item.id);
                return (
                  <li key={item.id} role="treeitem" aria-expanded={open} aria-selected={false}>
                    <button type="button" onClick={() => setClosed(open ? [...closed, item.id] : closed.filter((id) => id !== item.id))} onDoubleClick={() => go({ book: item.id, chapter: shelf.place(item.id) })}>
                      <i aria-hidden="true">{open ? "−" : "+"}</i>
                      <Art>{open ? openBookArt : bookArt}</Art>
                      <span>{item.title}</span>
                    </button>
                    {open && (
                      <ul role="group">
                        {item.chapters.map((entry, i) => (
                          <li key={entry.title} role="treeitem" aria-selected={place?.book === item.id && place.chapter === i}>
                            <button type="button" onClick={() => go({ book: item.id, chapter: i })}>
                              <WinGlyph name="document" />
                              <span>{entry.title}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="wm-shelf-search">
              <label>
                Type in the word(s) to search for:
                <input type="search" className="px-1" value={query} onChange={(event) => setQuery(event.target.value)} />
              </label>
              <WinDetails
                label="Topics found"
                rows={found}
                rowKey={(row) => row.id}
                selected={place ? `${place.book}:${place.chapter}` : null}
                onSelect={(id) => { const hit = found.find((row) => row.id === id); if (hit) go({ book: hit.book.id, chapter: hit.chapter }); }}
                empty={words ? "No topics found." : "Results appear here."}
                columns={[
                  { id: "title", label: "Title", cell: (row) => row.title },
                  { id: "book", label: "Book", width: 84, cell: (row) => row.book.title },
                ]}
              />
            </div>
          )}
        </WinTabs>
      )}
      <article key={place ? `${place.book}:${place.chapter}` : "home"} className="wm-page win-sunken" style={{ fontSize: Math.round(shelf.size * 0.8) }} tabIndex={0} aria-label={chapter ? chapter.title : "Bookshelf"}>
        {book && chapter && place ? <>
          <p className="wm-page-crumb">{book.title} ({book.author})</p>
          <h1>{chapter.title}</h1>
          {chapter.text.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          <hr />
          <p className="wm-page-links">
            {neighbour(-1) && <button type="button" className="win-link" onClick={() => go(neighbour(-1))}>Previous</button>}
            {neighbour(1) && <button type="button" className="win-link" onClick={() => go(neighbour(1))}>Next</button>}
            <button type="button" className="win-link" onClick={() => go(null)}>Contents</button>
          </p>
        </> : <>
          <h1>Bookshelf</h1>
          <p>Three small books of design notes. Pick a chapter from the Contents, or start here:</p>
          <ul className="wm-page-books">
            {books.map((item: Book) => (
              <li key={item.id}>
                <Art size={32}>{bookArt}</Art>
                <span>
                  <button type="button" className="win-link" onClick={() => go({ book: item.id, chapter: shelf.place(item.id) })}>{item.title}</button>
                  <br />
                  {item.author}, {item.chapters.length} chapters. {shelf.finished(item) ? "Finished." : shelf.started(item) ? `${Math.round(shelf.progress(item) * 100)}% read.` : "Not started."}
                </span>
              </li>
            ))}
          </ul>
          {reading && <p>Continue reading: <button type="button" className="win-link" onClick={() => go({ book: reading.id, chapter: shelf.place(reading.id) })}>{reading.title}, chapter {shelf.place(reading.id) + 1}</button></p>}
        </>}
      </article>
    </WinApp>
  );
}

/* --- Software Catalog ------------------------------------------------------ */

export function SoftwareCatalog() {
  const launch = useStoreOpen();
  const [tab, setTab] = useState<"programs" | "featured">("programs");
  const [group, setGroup] = useState("");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(storeApps[0].id);
  const list = searchStore(query, group || undefined);
  const app = list.find((item) => item.id === picked) ?? list[0];
  useWindowTitle("appstore", "Software Catalog");

  const describe = (item: StoreApp) => (
    <WinGroup label="Description" className="wm-catalog-about">
      <Pixel name={pixelFor(item.id)} size={32} />
      <div className="min-w-0 flex-1">
        <b>{item.winTitle}</b>
        <p>{item.blurb}</p>
        <p className="wm-hint">Category: {item.group}. Size: installed, 0 KB to download.{item.winTitle === item.title ? "" : ` On the Mac desktop it is called ${item.title}.`}</p>
      </div>
      <WinButton primary onClick={() => launch(item.id)}>Open</WinButton>
    </WinGroup>
  );

  const exit = useExitItem("appstore");
  const help = useHelpMenu("Software Catalog");
  const menus: WinMenu[] = [
    { label: "&File", items: [
      { label: app ? `&Open ${app.winTitle}` : "&Open", disabled: !app, action: () => app && launch(app.id) },
      WIN_SEP,
      exit,
    ] },
    { label: "&View", items: [
      { label: "&All Programs", radio: true, checked: !group, action: () => { setTab("programs"); setGroup(""); } },
      ...storeGroups.map((item): WinMenuItem => ({ label: item, radio: true, checked: group === item, action: () => { setTab("programs"); setGroup(item); } })),
      WIN_SEP,
      { label: "&Featured", checked: tab === "featured", action: () => setTab("featured") },
    ] },
    help,
  ];

  return (
    <WinApp
      face
      menus={menus}
      className="wm-catalog flex-col"
      status={<WinStatus><WinStatusField grow>{tab === "featured" ? `${storeFeatured.length} featured programs` : `${list.length} ${list.length === 1 ? "program" : "programs"}`}</WinStatusField><WinStatusField width={150}>{app && tab === "programs" ? app.winTitle : "Already installed"}</WinStatusField></WinStatus>}
    >
      <WinTabs className="min-h-0 flex-1" tabs={[{ id: "programs", label: "Programs on this desktop" }, { id: "featured", label: "Featured" }]} value={tab} onChange={setTab}>
        {tab === "programs" ? (
          <div className="wm-catalog-page">
            <p className="wm-catalog-intro">
              <Pixel name="appstore" size={32} />
              <span>Every program below is already set up. To start one, click it in the list, then click Open. You can also double-click it.</span>
            </p>
            <div className="wm-catalog-filter">
              <label className="wm-inline">Category:
                <select value={group} onChange={(event) => setGroup(event.target.value)}>
                  <option value="">All programs</option>
                  {storeGroups.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label className="wm-inline min-w-0 flex-1">Find:
                <input type="search" className="min-w-0 flex-1 px-1" value={query} onChange={(event) => setQuery(event.target.value)} />
              </label>
            </div>
            <WinDetails
              label="Programs"
              rows={list}
              rowKey={(row) => row.id}
              selected={app?.id}
              onSelect={setPicked}
              onOpen={(id) => launch(id as AppId)}
              empty="No programs match."
              columns={[
                { id: "name", label: "Name", cell: (row) => <span className="wm-inline"><Pixel name={pixelFor(row.id)} />{row.winTitle}</span> },
                { id: "group", label: "Category", width: 86, cell: (row) => row.group },
                { id: "about", label: "Description", width: "46%", cell: (row) => row.blurb },
              ]}
            />
            {app && describe(app)}
          </div>
        ) : (
          <div className="wm-catalog-page">
            <div className="wm-sampler">
              <b>Software Sampler</b>
              <span>Four programs worth a first look</span>
            </div>
            <ul className="wm-featured win-sunken">
              {storeFeatured.map((card) => {
                const item = storeApps.find((entry) => entry.id === card.id);
                return item && (
                  <li key={card.id}>
                    <Pixel name={pixelFor(item.id)} size={32} />
                    <div className="min-w-0 flex-1">
                      <b>{item.winTitle}</b>
                      <p>{card.headline}. {item.blurb}</p>
                    </div>
                    <WinButton aria-label={`Open ${item.winTitle}`} onClick={() => launch(item.id)}>Open</WinButton>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </WinTabs>
    </WinApp>
  );
}
