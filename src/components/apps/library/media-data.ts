"use client";

/**
 * Data and behaviour shared by the Mac and Windows versions of the media apps
 * (FaceTime, Voice Memos, Music, Podcasts, TV, Books, App Store). The two
 * desktops draw different programs over the same hooks and storage keys.
 */

import { useCallback, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { appCatalog, libraryAppIds } from "@/components/desktop/appCatalog";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import type { AppId } from "@/components/desktop/types";
import { WIN98_NAMES } from "@/components/desktop/win98/names";
import { useLibraryStorage } from "./storage";

/** 75.4 -> "1:15" */
export function clock(seconds: number) {
  const whole = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/* --- Sound transport ------------------------------------------------------- */

/** `tag` names what is loaded (a track id, a recording id), or is empty. */
export type TransportState = { playing: boolean; position: number; duration: number; tag: string };
const idle: TransportState = { playing: false, position: 0, duration: 0, tag: "" };

/**
 * Plays one AudioBuffer with play, pause, seek, speed and volume, and reports
 * where it is. Music plays generated tunes through it; Voice Memos plays
 * decoded recordings. The sound hardware is only touched on the first play.
 */
export class Transport {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private scope: Uint8Array<ArrayBuffer> | null = null;
  private bands: Uint8Array<ArrayBuffer> | null = null;
  private source: AudioBufferSourceNode | null = null;
  private buffer: AudioBuffer | null = null;
  private anchor = 0; // context time when playback last started
  private offset = 0; // position at the anchor, in seconds
  private rate = 1;
  private volume = 1;
  private timer = 0;
  private listeners = new Set<() => void>();
  private state = idle;
  /** Called when the buffer plays through to its end. */
  onEnd: (() => void) | null = null;

  constructor(private tick = 100) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  getState = () => this.state;

  private set(patch: Partial<TransportState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  private now() {
    if (!this.source || !this.ctx) return this.offset;
    return Math.min(this.state.duration, this.offset + (this.ctx.currentTime - this.anchor) * this.rate);
  }

  private halt() {
    const node = this.source;
    this.source = null;
    window.clearInterval(this.timer);
    if (!node) return;
    node.onended = null;
    try { node.stop(); } catch { /* It had not started yet. */ }
    node.disconnect();
  }

  load(buffer: AudioBuffer | null, tag = "") {
    this.halt();
    this.buffer = buffer;
    this.offset = 0;
    this.set({ playing: false, position: 0, duration: buffer?.duration ?? 0, tag: buffer ? tag : "" });
  }

  /** Starts from `from` seconds, or from where it was paused. Throws if sound is unavailable. */
  async play(from?: number) {
    const buffer = this.buffer;
    if (!buffer) return;
    let ctx = this.ctx;
    if (!ctx) {
      ctx = new AudioContext();
      this.ctx = ctx;
      this.gain = ctx.createGain();
      this.gain.gain.value = this.volume;
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.scope = new Uint8Array(this.analyser.fftSize);
      this.bands = new Uint8Array(this.analyser.frequencyBinCount);
      this.gain.connect(this.analyser).connect(ctx.destination);
    }
    await ctx.resume();
    // The window may have closed, or another sound been loaded, while waiting.
    if (this.ctx !== ctx || this.buffer !== buffer || !this.gain) return;
    this.halt();
    let start = from ?? this.offset;
    if (start >= buffer.duration - 0.02) start = 0;
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.playbackRate.value = this.rate;
    node.connect(this.gain);
    node.onended = () => {
      if (this.source !== node) return;
      this.halt();
      this.offset = 0;
      this.set({ playing: false, position: 0 });
      this.onEnd?.();
    };
    node.start(0, start);
    this.source = node;
    this.offset = start;
    this.anchor = ctx.currentTime;
    this.timer = window.setInterval(() => this.set({ position: this.now() }), this.tick);
    this.set({ playing: true, position: start });
  }

  pause() {
    const at = this.now();
    this.halt();
    this.offset = at;
    this.set({ playing: false, position: at });
  }

  stop() {
    this.halt();
    this.offset = 0;
    this.set({ playing: false, position: 0 });
  }

  seek(to: number) {
    const at = Math.min(Math.max(0, to), this.state.duration);
    if (this.source) {
      void this.play(at).catch(() => this.stop());
    } else {
      this.offset = at;
      this.set({ position: at });
    }
  }

  setVolume(volume: number) {
    this.volume = volume;
    if (this.gain) this.gain.gain.value = volume;
  }

  setRate(rate: number) {
    if (this.source && this.ctx) {
      this.offset = this.now();
      this.anchor = this.ctx.currentTime;
      this.source.playbackRate.value = rate;
    }
    this.rate = rate;
  }

  /** The waveform sounding right now (bytes around 128), or null when silent. */
  wave() {
    if (!this.analyser || !this.scope || !this.source) return null;
    this.analyser.getByteTimeDomainData(this.scope);
    return this.scope;
  }

  /** How loud each pitch band is right now (0 to 255, low notes first), or null when silent. */
  spectrum() {
    if (!this.analyser || !this.bands || !this.source) return null;
    this.analyser.getByteFrequencyData(this.bands);
    return this.bands;
  }

  /** Lets go of the sound hardware. The next play sets it up again. */
  dispose() {
    this.halt();
    void this.ctx?.close();
    this.ctx = null;
    this.gain = null;
    this.analyser = null;
    this.scope = null;
    this.bands = null;
    this.buffer = null;
    this.offset = 0;
    this.rate = 1;
    this.set(idle);
  }
}

function useTransport(transport: Transport) {
  return useSyncExternalStore(transport.subscribe, transport.getState, transport.getState);
}

/** Calls `draw` on every animation frame while `active`. */
export function useFrame(active: boolean, draw: () => void) {
  const onFrame = useEffectEvent(draw);
  useEffect(() => {
    if (!active) return;
    let frame = requestAnimationFrame(function loop() {
      onFrame();
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [active]);
}

/* --- Music ----------------------------------------------------------------- */

export type Track = { id: string; title: string; album: string; step: number; passes: number; decay: number; notes: number[] };
export type Album = { id: string; title: string; genre: string; about: string; colors: [string, string]; tracks: Track[] };

export const musicArtist = "Desktop Synth";

const album = (id: string, title: string, genre: string, about: string, colors: [string, string], decay: number, songs: [string, number, number, number[]][]): Album => ({
  id, title, genre, about, colors,
  tracks: songs.map(([name, step, passes, notes]) => ({ id: `${id}-${name.toLowerCase().replaceAll(" ", "-")}`, title: name, album: id, step, passes, decay, notes })),
});

/** Every tune is a short pattern of notes, turned into sound in the browser when played. */
export const albums: Album[] = [
  album("synth-sessions", "Synth Sessions", "Ambient", "Slow, round tones for working late.", ["#fa2d55", "#7a3cf0"], 4, [
    ["Low Tide", 0.38, 10, [57, 60, 64, 69, 64, 60, 55, 60]],
    ["Night Window", 0.5, 8, [50, 57, 60, 65, 58, 53, 57, 60]],
    ["Early Light", 0.31, 12, [65, 69, 72, 74, 72, 69, 67, 64]],
  ]),
  album("paper-lanterns", "Paper Lanterns", "Electronic", "Bright, quick patterns with a little bounce.", ["#ff9f0a", "#ff375f"], 7, [
    ["Paper Lanterns", 0.24, 14, [69, 72, 76, 72, 67, 71, 74, 71]],
    ["Rooftop Garden", 0.27, 12, [62, 66, 69, 74, 69, 66, 64, 67]],
    ["Last Train", 0.22, 16, [57, 57, 64, 60, 57, 57, 65, 62]],
  ]),
  album("small-hours", "Small Hours", "Downtempo", "Three quiet loops for the end of the day.", ["#30b0c7", "#3a3aa8"], 2.6, [
    ["Blue Kettle", 0.56, 7, [52, 59, 64, 59, 55, 62, 67, 62]],
    ["Streetlight", 0.6, 6, [48, 55, 60, 63, 60, 55, 53, 58]],
    ["First Coffee", 0.44, 9, [60, 64, 67, 72, 71, 67, 64, 62]],
  ]),
];

export const tracks = albums.flatMap((item) => item.tracks);
export const albumOf = (track: Track) => albums.find((item) => item.id === track.album) ?? albums[0];
export const trackLength = (track: Track) => track.step * track.notes.length * track.passes;

/** Draws the tune as sound: soft sine tones, a fifth joining on later passes, the last pass fading out. */
function renderTrack(track: Track) {
  const rate = 44100;
  const step = Math.round(track.step * rate);
  const total = track.notes.length * track.passes;
  const buffer = new AudioBuffer({ length: total * step, sampleRate: rate, numberOfChannels: 1 });
  const out = buffer.getChannelData(0);
  for (let n = 0; n < total; n += 1) {
    const frequency = 440 * 2 ** ((track.notes[n % track.notes.length] - 69) / 12);
    const fifth = Math.floor(n / track.notes.length) % 4 >= 2 ? 0.13 : 0;
    const fade = Math.min(1, (total - n) / track.notes.length);
    for (let i = 0; i < step; i += 1) {
      const t = i / rate;
      const phase = 2 * Math.PI * t * frequency;
      const envelope = Math.min(1, i / (step * 0.045), (step - i) / (step * 0.28)) * Math.exp(-t * track.decay);
      out[n * step + i] = fade * envelope * (Math.sin(phase) * 0.45 + Math.sin(phase / 2) * 0.22 + Math.sin(phase * 2) * 0.08 + Math.sin(phase * 1.5) * fifth);
    }
  }
  return buffer;
}

const musicPrefs = { volume: 0.45, muted: false, repeat: false, shuffle: false, loved: [] as string[] };
const musicTransport = new Transport(250);

/** The Music player: one track at a time, moving on to the next when it ends. */
export function useMusic() {
  const [prefs, setPrefs] = useLibraryStorage("music", musicPrefs);
  const [trackId, setTrackId] = useState(tracks[0].id);
  const [error, setError] = useState("");
  const state = useTransport(musicTransport);
  const track = tracks.find((item) => item.id === trackId) ?? tracks[0];
  const index = tracks.indexOf(track);
  const loaded = state.tag === track.id;

  const failed = () => setError("Audio playback could not start.");
  const start = async (id: string) => {
    const next = tracks.find((item) => item.id === id);
    if (!next) return;
    setTrackId(id);
    try {
      musicTransport.load(renderTrack(next), id);
      await musicTransport.play(0);
      setError("");
    } catch {
      musicTransport.load(null);
      failed();
    }
  };
  const neighbour = (step: number) => {
    if (prefs.shuffle && tracks.length > 1) {
      const others = tracks.filter((item) => item.id !== track.id);
      return others[Math.floor(Math.random() * others.length)];
    }
    return tracks[(index + step + tracks.length) % tracks.length];
  };
  /** Moves to another track, and keeps playing if something was playing. */
  const select = (id: string) => {
    if (state.playing) {
      void start(id);
    } else {
      musicTransport.load(null);
      setTrackId(id);
    }
  };
  const play = (id: string = track.id) => {
    if (id === track.id && loaded && !state.playing) void musicTransport.play().catch(failed);
    else if (id !== track.id || !state.playing) void start(id);
  };

  const onEnd = useEffectEvent(() => {
    if (prefs.repeat) void start(track.id);
    else if (prefs.shuffle || index < tracks.length - 1) void start(neighbour(1).id);
    else select(tracks[0].id);
  });
  useEffect(() => {
    musicTransport.onEnd = onEnd;
    return () => {
      musicTransport.onEnd = null;
      musicTransport.dispose();
    };
  }, []);
  useEffect(() => {
    musicTransport.setVolume(prefs.muted ? 0 : prefs.volume);
  }, [prefs.muted, prefs.volume]);

  return {
    track,
    index,
    error,
    prefs,
    playing: state.playing,
    position: loaded ? state.position : 0,
    duration: trackLength(track),
    /** True once the current track has been started, so it can be scrubbed. */
    loaded,
    play,
    pause: () => musicTransport.pause(),
    stop: () => musicTransport.stop(),
    toggle: () => (state.playing ? musicTransport.pause() : play()),
    select,
    next: () => select(neighbour(1).id),
    /** Like a CD player: back to the start first, then to the track before. */
    previous: () => (loaded && state.position > 3 ? musicTransport.seek(0) : select(neighbour(-1).id)),
    seek: (to: number) => {
      if (loaded) musicTransport.seek(to);
    },
    setVolume: (volume: number) => setPrefs((current) => ({ ...current, volume, muted: false })),
    toggleMute: () => setPrefs((current) => ({ ...current, muted: !current.muted })),
    toggleRepeat: () => setPrefs((current) => ({ ...current, repeat: !current.repeat })),
    toggleShuffle: () => setPrefs((current) => ({ ...current, shuffle: !current.shuffle })),
    toggleLoved: (id: string) => setPrefs((current) => ({ ...current, loved: current.loved.includes(id) ? current.loved.filter((item) => item !== id) : [...current.loved, id] })),
    /** The waveform sounding right now, for visualisers. Null when silent. */
    wave: () => musicTransport.wave(),
    /** Loudness per pitch band, for bar visualisers. Null when silent. */
    spectrum: () => musicTransport.spectrum(),
  };
}
export type MusicPlayer = ReturnType<typeof useMusic>;

/* --- Podcasts -------------------------------------------------------------- */

export type Show = { title: string; detail: string; about: string; link: string; site: string; color: string; category: "Design" | "Development" | "Technology"; embed?: string };

/** Real shows. Only Design Details has a player that can be embedded; the rest open their own sites. */
export const shows: Show[] = [
  { title: "Design Details", detail: "Design and building products", about: "A weekly conversation about design process and culture.", link: "https://designdetails.fm/", site: "designdetails.fm", color: "#67509a", category: "Design", embed: "https://player.simplecast.com/d61307a2-7530-463b-bbdb-90036842edae" },
  { title: "Syntax", detail: "Frontend and web development", about: "Web development talk covering JavaScript, CSS, tooling and more.", link: "https://syntax.fm/", site: "syntax.fm", color: "#27455f", category: "Development" },
  { title: "ShopTalk Show", detail: "Web design and UX", about: "A long-running show about building websites, with questions from listeners.", link: "https://shoptalkshow.com/", site: "shoptalkshow.com", color: "#a34866", category: "Development" },
  { title: "99% Invisible", detail: "Design and architecture stories", about: "Stories about the design and architecture that shape the world without being noticed.", link: "https://99percentinvisible.org/", site: "99percentinvisible.org", color: "#1f1f1f", category: "Design" },
  { title: "Design Better", detail: "Creative leaders on their work", about: "Interviews with designers and creative leaders about how they work.", link: "https://designbetterpodcast.com/", site: "designbetterpodcast.com", color: "#c2542d", category: "Design" },
  { title: "The Changelog", detail: "Open source and software", about: "Conversations with the people who build and maintain open source software.", link: "https://changelog.com/podcast", site: "changelog.com", color: "#1b6b4f", category: "Development" },
  { title: "Accidental Tech Podcast", detail: "Apple, tech and programming", about: "Three developers talk about Apple, programming and loosely related matters.", link: "https://atp.fm/", site: "atp.fm", color: "#2f5fc4", category: "Technology" },
];
export const showCategories = ["Design", "Development", "Technology"] as const;

const noFollows: string[] = [];

export function usePodcasts() {
  const [follows, setFollows] = useLibraryStorage("podcasts", noFollows);
  return {
    follows,
    followed: shows.filter((show) => follows.includes(show.title)),
    toggleFollow: (title: string) => setFollows((current) => (current.includes(title) ? current.filter((item) => item !== title) : [...current, title])),
  };
}

/* --- TV -------------------------------------------------------------------- */

export type Clip = { id: string; title: string; url: string; about: string; mine?: boolean };

export const sampleClip: Clip = {
  id: "flower",
  title: "Flower and Bee",
  url: "https://developer.mozilla.org/shared-assets/videos/flower.mp4",
  about: "A short sample clip from MDN: a flower in close-up.",
};

/** Other things to watch, read and hear on this desktop. */
export const elsewhere: { app: AppId; title: string; about: string; color: string }[] = [
  { app: "music", title: "Synth Sessions", about: "Nine generated tunes across three albums.", color: "#fa2d55" },
  { app: "podcasts", title: "Design and web shows", about: "Seven podcasts worth following.", color: "#9b4bd8" },
  { app: "books", title: "Short reads", about: "Three small books of design notes.", color: "#e8823a" },
  { app: "photos", title: "Photo library", about: "Pictures from around the desktop.", color: "#2a9d8f" },
];

/** The sample clip plus any video files opened from this device (kept until the window closes). */
export function useTV() {
  const [files, setFiles] = useState<Clip[]>([]);
  const [watching, setWatching] = useState<string | null>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), []);
  const clips = [sampleClip, ...files];
  return {
    clips,
    files,
    watching: clips.find((clip) => clip.id === watching) ?? null,
    watch: (id: string | null) => setWatching(id),
    /** Adds a video file from this device and starts it. Nothing is uploaded. */
    openFile: (file: File) => {
      const url = URL.createObjectURL(file);
      urls.current.push(url);
      const megabytes = file.size / 1048576;
      setFiles((current) => [...current, { id: url, title: file.name.replace(/\.[^.]+$/, ""), url, mine: true, about: `A video file from this device (${megabytes >= 10 ? Math.round(megabytes) : megabytes.toFixed(1)} MB). It stays on your device.` }]);
      setWatching(url);
    },
    removeFile: (id: string) => {
      setFiles((current) => current.filter((clip) => clip.id !== id));
      setWatching((current) => (current === id ? null : current));
      URL.revokeObjectURL(id);
    },
  };
}

/* --- Books ----------------------------------------------------------------- */

export type Chapter = { title: string; text: string[] };
export type Book = { id: string; title: string; author: string; color: string; chapters: Chapter[] };

export const books: Book[] = [
  {
    id: "on-looking", title: "On Looking", author: "Design notes", color: "#426882",
    chapters: [
      { title: "Give it time", text: [
        "Give a composition time before deciding what it needs. Look first at the pace of the gaps, the weight of the edges, and where the eye settles.",
        "A line of text can feel lost even when its position is technically correct. Try moving it a little, then step back and see whether it feels related to what surrounds it.",
      ] },
      { title: "Edges and weight", text: [
        "Edges do more work than centres. A heading that sits a little too close to the top of its box looks nervous, and one that sits too far away looks forgotten. Squint until the words turn into grey shapes, then ask which shape is the heaviest. If the answer surprises you, the hierarchy is not doing what you planned.",
        "Weight is not only size. Colour, contrast and empty space all add to it. A small dark label can outweigh a large pale title, so judge them together and adjust one thing at a time.",
      ] },
      { title: "Looking again", text: [
        "Come back the next morning. Yesterday's clever idea is often today's clutter, and the plain version you nearly deleted may be the one that reads best. Fresh eyes are the cheapest review you will ever get.",
        "Keep a short list of what you changed and why. It turns a feeling into a decision you can explain, and it lets the next project start from somewhere better than a blank page.",
      ] },
    ],
  },
  {
    id: "making-room", title: "Making Room", author: "Studio notes", color: "#88556e",
    chapters: [
      { title: "The space between", text: [
        "The spaces between objects give each one a way to be seen. Repeat a margin until it feels like a decision. Break it when the thing inside needs a different pace.",
        "Start with a small number of distances and let the work tell you when another one is needed.",
      ] },
      { title: "Rhythm", text: [
        "Rhythm comes from repetition with a reason. When cards, lists and captions share the same few gaps, the page starts to feel calm before anyone reads a word. Pick a base unit, double it, halve it, and see how far those three numbers take you.",
        "When something must stand apart, give it more room instead of more decoration. Space is the quietest way to say that a thing matters.",
      ] },
      { title: "Knowing when to stop", text: [
        "A layout is finished when taking one more thing away would make it harder to use. Until then, keep removing. Borders, dividers and background tints are usually the first to go once the spacing is right.",
        "Leave some room unassigned. A page that is full on day one has nowhere to put what you learn on day thirty.",
      ] },
    ],
  },
  {
    id: "starting-small", title: "Starting Small", author: "Prototype notes", color: "#6e6638",
    chapters: [
      { title: "A question you can touch", text: [
        "A prototype is a question you can touch. Make the action clear, give the choice an honest outcome, and leave the rest quiet.",
        "Watch someone try it before giving them your explanation. Their pauses tell you where the next version should begin.",
      ] },
      { title: "One path", text: [
        "Build one path all the way through before you build three paths halfway. A single flow that works from the first tap to the last screen teaches more than a wide map of empty rooms.",
        "Use real words and real numbers as early as you can. Placeholder text hides problems that actual content shows in seconds: names that wrap, prices that overflow, and buttons that promise more than they do.",
      ] },
      { title: "Showing it", text: [
        "Show the prototype before you feel ready. Say what you want to learn, hand it over, and stay quiet. The most useful notes come from watching where someone hesitates, not from what they tell you afterwards.",
        "Then write down the smallest change that would remove that hesitation. Make it, and show it again.",
      ] },
    ],
  },
];

export type BookTheme = "white" | "sepia" | "night";
const shelf = { place: {} as Record<string, number>, seen: {} as Record<string, number>, theme: "white" as BookTheme };

/** Reading position and progress, kept per book. */
export function useBooks() {
  const [size, setSize] = useLibraryStorage("book-text-size", 20);
  const [state, setState] = useLibraryStorage("books", shelf);
  const seen = (id: string) => state.seen[id] ?? 0;
  return {
    size,
    canShrink: size > 14,
    canGrow: size < 32,
    resize: (step: number) => setSize((value) => Math.min(32, Math.max(14, value + step))),
    theme: state.theme,
    setTheme: (theme: BookTheme) => setState((current) => ({ ...current, theme })),
    /** The chapter this book is open at. */
    place: (id: string) => state.place[id] ?? 0,
    /** Turns to a chapter and counts it as read. */
    turnTo: (id: string, chapter: number) => setState((current) => ({
      ...current,
      place: { ...current.place, [id]: chapter },
      seen: { ...current.seen, [id]: Math.max(current.seen[id] ?? 0, chapter + 1) },
    })),
    /** How much of the book has been opened, from 0 to 1. */
    progress: (book: Book) => Math.min(1, seen(book.id) / book.chapters.length),
    started: (book: Book) => seen(book.id) > 0,
    finished: (book: Book) => seen(book.id) >= book.chapters.length,
    markUnread: (id: string) => setState((current) => ({ ...current, place: { ...current.place, [id]: 0 }, seen: { ...current.seen, [id]: 0 } })),
  };
}
export type Bookcase = ReturnType<typeof useBooks>;

/* --- App Store ------------------------------------------------------------- */

const blurbs: Record<string, string> = {
  finder: "Browse the projects and files on this desktop.",
  notes: "Read short notes about Alanna, or write your own.",
  mail: "The quickest way to send Alanna a message.",
  preview: "Open the résumé and other documents.",
  photos: "Look through the photo library.",
  terminal: "Explore the site by typing commands.",
  safari: "A browser that opens real websites, with bookmarks and Wikipedia search.",
  maps: "Find cities and places on a map.",
  weather: "Current conditions and the forecast for any city.",
  stocks: "A watchlist with charts, drawn from sample data.",
  messages: "Chat-style conversations you can read and reply to.",
  contacts: "An address book with ways to get in touch.",
  facetime: "Check how your camera looks before a call.",
  calendar: "A month view where you can add your own events.",
  reminders: "A to-do list that remembers what is done.",
  freeform: "A board for sketching and drawing ideas.",
  textedit: "Write and format a quick document.",
  voice: "Record your voice and keep the recordings in this browser.",
  music: "A player with tunes generated right in your browser.",
  podcasts: "Design and web shows worth following.",
  tv: "Watch a sample clip or a video file of your own.",
  books: "Three small books of design notes, with a comfortable reader.",
  clock: "World clocks, a timer and a stopwatch.",
  calculator: "A calculator for quick sums.",
  settings: "Change the wallpaper and how the desktop behaves.",
  activity: "See which windows and apps are open.",
  diskutil: "See how much browser storage this site uses.",
  fontbook: "Browse and compare typefaces.",
};

export type StoreApp = { id: AppId; title: string; winTitle: string; group: string; blurb: string; keywords: string };

const essentials: [AppId, string, string][] = [
  ["finder", "Finder", "files projects folders"],
  ["notes", "Notes", "text notes about"],
  ["mail", "Mail", "email contact message"],
  ["preview", "Preview", "resume document pdf"],
  ["photos", "Photos", "pictures images gallery"],
  ["terminal", "Terminal", "command line shell"],
];

/** Every program the store can open (all of them except the store itself). */
export const storeApps: StoreApp[] = [
  ...essentials.map(([id, title, keywords]) => ({ id, title, winTitle: WIN98_NAMES[id] ?? title, group: "Essentials", blurb: blurbs[id], keywords })),
  ...libraryAppIds.filter((id) => id !== "appstore").map((id) => ({
    id: id as AppId,
    title: appCatalog[id].title as string,
    winTitle: WIN98_NAMES[id] ?? appCatalog[id].title,
    group: appCatalog[id].group as string,
    blurb: blurbs[id] ?? "",
    keywords: appCatalog[id].keywords as string,
  })),
];
export const storeGroups = [...new Set(storeApps.map((app) => app.group))];

/** The big cards on the store's front page. */
export const storeFeatured: { id: AppId; kicker: string; headline: string; colors: [string, string] }[] = [
  { id: "music", kicker: "Made in your browser", headline: "Music that is composed as it plays", colors: ["#fa2d55", "#7a3cf0"] },
  { id: "freeform", kicker: "Get creative", headline: "Sketch an idea on an open board", colors: ["#0a84ff", "#30d0c0"] },
  { id: "weather", kicker: "Everyday", headline: "Check the forecast anywhere", colors: ["#3a7bd5", "#6dd5fa"] },
  { id: "books", kicker: "Quiet time", headline: "Three short reads about design", colors: ["#ff9f0a", "#d6522c"] },
];

export function searchStore(query: string, group?: string) {
  const words = query.trim().toLowerCase();
  return storeApps.filter((app) => (!group || app.group === group)
    && `${app.title} ${app.winTitle} ${app.keywords} ${app.blurb}`.toLowerCase().includes(words));
}

/** Opens a program from the store, the way the store always has: it steps aside first. */
export function useStoreOpen() {
  const { openApp, closeApp } = useDesktopActions();
  return (id: AppId) => {
    closeApp("appstore");
    openApp(id);
  };
}

/* --- FaceTime -------------------------------------------------------------- */

const cameraPrefs = { mirror: true };

/** Camera settings shared by both desktops. */
export function useCameraPrefs() {
  return useLibraryStorage("facetime", cameraPrefs);
}

/** 3.456 -> "00:03.45" */
export function stamp(seconds: number) {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const whole = Math.floor(safe);
  return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}.${String(Math.floor((safe - whole) * 100)).padStart(2, "0")}`;
}

/** A local camera preview. Nothing leaves the device and no call is placed. */
export function useCamera() {
  const element = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const alive = useRef(false);
  const [running, setRunning] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const stop = () => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (element.current) element.current.srcObject = null;
    setRunning(false);
  };
  const start = async () => {
    if (pending || stream.current) return;
    setPending(true);
    setError("");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      if (!alive.current) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = media;
      if (element.current) element.current.srcObject = media;
      setRunning(true);
    } catch {
      if (alive.current) setError("Camera preview is unavailable or permission was declined.");
    } finally {
      if (alive.current) setPending(false);
    }
  };

  const attach = useCallback((video: HTMLVideoElement | null) => {
    element.current = video;
    if (video && stream.current && video.srcObject !== stream.current) video.srcObject = stream.current;
  }, []);

  return {
    running,
    pending,
    error,
    start,
    stop,
    toggle: () => (stream.current ? stop() : void start()),
    /** Give this to the <video> element as its ref. */
    attach,
    /** The current frame as a PNG, or null when the camera is off. */
    snapshot: (mirrored: boolean) => new Promise<Blob | null>((resolve) => {
      const video = element.current;
      if (!video || !stream.current || !video.videoWidth) return resolve(null);
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const pen = canvas.getContext("2d");
      if (!pen) return resolve(null);
      if (mirrored) {
        pen.translate(canvas.width, 0);
        pen.scale(-1, 1);
      }
      pen.drawImage(video, 0, 0);
      canvas.toBlob(resolve, "image/png");
    }),
  };
}

type MicTap = { stream?: MediaStream; ctx: AudioContext; timer: number };

/** Stops listening to a microphone tap and frees it. */
function closeTap(tap: { current: MicTap | null }) {
  const current = tap.current;
  tap.current = null;
  if (!current) return;
  window.clearInterval(current.timer);
  current.stream?.getTracks().forEach((track) => track.stop());
  void current.ctx.close();
}

/** A microphone check: shows how loud the input is. Nothing is recorded or sent. */
export function useMicCheck() {
  const [on, setOn] = useState(false);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState("");
  const live = useRef<MicTap | null>(null);
  const alive = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      closeTap(live);
    };
  }, []);

  const start = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current || live.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const timer = window.setInterval(() => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const value of data) peak = Math.max(peak, Math.abs(value - 128) / 128);
        setLevel(peak);
      }, 80);
      live.current = { stream, ctx, timer };
      setOn(true);
    } catch {
      if (alive.current) setError("The microphone is unavailable or permission was declined.");
    }
  };

  return {
    on,
    level: on ? level : 0,
    error,
    toggle: () => {
      if (live.current) {
        closeTap(live);
        setOn(false);
        setLevel(0);
      } else {
        void start();
      }
    },
  };
}

/** A two-note chime for checking the speakers. */
export function playTestTone(volume: number) {
  try {
    const ctx = new AudioContext();
    const level = ctx.createGain();
    level.connect(ctx.destination);
    [659.25, 880].forEach((frequency, i) => {
      const tone = ctx.createOscillator();
      const shape = ctx.createGain();
      const at = ctx.currentTime + i * 0.18;
      tone.frequency.value = frequency;
      shape.gain.setValueAtTime(0, at);
      shape.gain.linearRampToValueAtTime(volume * 0.5, at + 0.02);
      shape.gain.exponentialRampToValueAtTime(0.001, at + 0.4);
      tone.connect(shape).connect(level);
      tone.start(at);
      tone.stop(at + 0.45);
    });
    window.setTimeout(() => void ctx.close(), 900);
  } catch {
    /* No sound output: nothing to test. */
  }
}

/* --- Voice Memos ----------------------------------------------------------- */

export type Memo = { id: string; name: string; blob: Blob; created: number; duration?: number };

async function memoStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("portfolio-voice-memos", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("recordings", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("recordings", mode);
      const request = run(tx.objectStore("recordings"));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const memoFileName = (memo: Memo) => `${memo.name.replace(/[\\/:*?"<>|]/g, "-")}.${memo.blob.type.includes("mp4") ? "m4a" : memo.blob.type.includes("ogg") ? "ogg" : "webm"}`;
export const memoDate = (memo: Memo) => new Date(memo.created).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** The recordings kept in this browser, and the microphone that makes new ones. */
export function useVoiceMemos() {
  const [memos, setMemos] = useState<Memo[]>([]);
  const [selected, setSelected] = useState("");
  const [recording, setRecording] = useState(false);
  const [pending, setPending] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [notice, setNotice] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const meter = useRef<(MicTap & { analyser: AnalyserNode; data: Uint8Array<ArrayBuffer>; began: number }) | null>(null);
  const alive = useRef(false);
  const names = useRef<string[]>([]);
  const memo = memos.find((item) => item.id === selected) ?? memos[0];

  useEffect(() => {
    names.current = memos.map((item) => item.name);
  }, [memos]);

  useEffect(() => {
    alive.current = true;
    void memoStore<Memo[]>("readonly", (store) => store.getAll()).then((items) => {
      if (alive.current) {
        setMemos((current) => [...new Map([...items, ...current].map((item) => [item.id, item])).values()].sort((a, b) => b.created - a.created));
      }
    }).catch(() => {});
    return () => {
      alive.current = false;
      closeTap(meter);
      const current = recorder.current;
      if (current?.state === "recording") current.stop();
      current?.stream.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const record = async () => {
    if (pending || recording) return;
    let stream: MediaStream | undefined;
    setPending(true);
    setNotice("");
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const capture = new MediaRecorder(stream);
      const pieces: Blob[] = [];
      capture.ondataavailable = (event) => {
        if (event.data.size) pieces.push(event.data);
      };
      capture.onstop = () => {
        const duration = meter.current ? (performance.now() - meter.current.began) / 1000 : undefined;
        closeTap(meter);
        capture.stream.getTracks().forEach((track) => track.stop());
        if (!pieces.length) return;
        let count = 1;
        const name = () => (count === 1 ? "New Recording" : `New Recording ${count}`);
        while (names.current.includes(name())) count += 1;
        const item: Memo = { id: crypto.randomUUID(), name: name(), blob: new Blob(pieces, { type: capture.mimeType }), created: Date.now(), duration };
        if (alive.current) {
          setRecording(false);
          setMemos((current) => [item, ...current]);
          setSelected(item.id);
        }
        void memoStore("readwrite", (store) => store.put(item)).catch(() => {
          if (alive.current) setNotice("This recording could not be saved here. Download it to keep it.");
        });
      };
      // A second, silent tap on the microphone draws the live waveform.
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const began = performance.now();
      meter.current = { ctx, analyser, data: new Uint8Array(analyser.fftSize), began, timer: window.setInterval(() => setElapsed((performance.now() - began) / 1000), 100) };
      capture.start();
      recorder.current = capture;
      setElapsed(0);
      setRecording(true);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      closeTap(meter);
      if (alive.current) setNotice("Recording is unavailable or microphone permission was declined.");
    } finally {
      if (alive.current) setPending(false);
    }
  };

  return {
    memos,
    memo,
    select: setSelected,
    recording,
    pending,
    elapsed,
    notice,
    record,
    finish: () => {
      recorder.current?.stop();
      setRecording(false);
    },
    remove: async (id: string) => {
      try {
        await memoStore("readwrite", (store) => store.delete(id));
        setMemos((items) => items.filter((item) => item.id !== id));
      } catch {
        setNotice("Could not remove the recording.");
      }
    },
    rename: (id: string, name: string) => {
      const item = memos.find((entry) => entry.id === id);
      const next = name.trim();
      if (!item || !next || next === item.name) return;
      const renamed = { ...item, name: next };
      setMemos((items) => items.map((entry) => (entry.id === id ? renamed : entry)));
      void memoStore("readwrite", (store) => store.put(renamed)).catch(() => setNotice("Could not rename the recording."));
    },
    /** The microphone's waveform right now (bytes around 128), or null when not recording. */
    inputWave: () => {
      const current = meter.current;
      if (!current) return null;
      current.analyser.getByteTimeDomainData(current.data);
      return current.data;
    },
  };
}
export type VoiceMemosState = ReturnType<typeof useVoiceMemos>;

/** The loudest point of a waveform, from 0 to 1. */
export function wavePeak(wave: Uint8Array | null) {
  let peak = 0;
  if (wave) for (const value of wave) peak = Math.max(peak, Math.abs(value - 128) / 128);
  return peak;
}

/** A running history of input loudness while recording, for the scrolling bars. */
export function useLevelHistory(active: boolean, sample: () => Uint8Array | null, keep = 120) {
  const [levels, setLevels] = useState<number[]>([]);
  const read = useEffectEvent(sample);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setLevels((current) => [...current.slice(1 - keep), wavePeak(read())]), 70);
    return () => {
      window.clearInterval(timer);
      setLevels([]);
    };
  }, [active, keep]);
  return levels;
}

function peaksOf(buffer: AudioBuffer, bins: number) {
  const data = buffer.getChannelData(0);
  const size = Math.max(1, Math.ceil(data.length / bins));
  const skip = Math.max(1, Math.floor(size / 96));
  const values = Array.from({ length: bins }, (_, index) => {
    let peak = 0;
    const end = Math.min((index + 1) * size, data.length);
    for (let i = index * size; i < end; i += skip) peak = Math.max(peak, Math.abs(data[i]));
    return peak;
  });
  const max = Math.max(0.05, ...values);
  return values.map((value) => value / max);
}

export type SoundEffect = "louder" | "quieter" | "faster" | "slower" | "echo" | "reverse";

/** Sound Recorder's Effects menu: each returns a changed copy of the sound. */
function applyEffect(source: AudioBuffer, effect: SoundEffect) {
  const rate = source.sampleRate;
  const delay = Math.round(rate * 0.22);
  const length = effect === "faster" ? Math.max(1, Math.floor(source.length / 2)) : effect === "slower" ? source.length * 2 : effect === "echo" ? source.length + delay * 2 : source.length;
  const result = new AudioBuffer({ length, sampleRate: rate, numberOfChannels: source.numberOfChannels });
  for (let channel = 0; channel < source.numberOfChannels; channel += 1) {
    const from = source.getChannelData(channel);
    const to = result.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      if (effect === "louder") to[i] = Math.max(-1, Math.min(1, from[i] * 1.25));
      else if (effect === "quieter") to[i] = from[i] * 0.8;
      else if (effect === "faster") to[i] = (from[i * 2] + (from[i * 2 + 1] ?? from[i * 2])) / 2;
      else if (effect === "slower") to[i] = i % 2 ? (from[(i - 1) / 2] + (from[(i + 1) / 2] ?? 0)) / 2 : from[i / 2];
      else if (effect === "reverse") to[i] = from[length - 1 - i];
      else to[i] = Math.max(-1, Math.min(1, (from[i] ?? 0) + (from[i - delay] ?? 0) * 0.45 + (from[i - delay * 2] ?? 0) * 0.2));
    }
  }
  return result;
}

/** A copy of the sound between two sample positions. */
function cutSound(source: AudioBuffer, from: number, to: number) {
  const result = new AudioBuffer({ length: Math.max(1, to - from), sampleRate: source.sampleRate, numberOfChannels: source.numberOfChannels });
  for (let channel = 0; channel < source.numberOfChannels; channel += 1) {
    result.getChannelData(channel).set(source.getChannelData(channel).subarray(from, Math.max(from + 1, to)));
  }
  return result;
}

/** Packs a sound as a 16-bit WAV file. */
function encodeWav(buffer: AudioBuffer) {
  const channels = buffer.numberOfChannels;
  const bytes = buffer.length * channels * 2;
  const view = new DataView(new ArrayBuffer(44 + bytes));
  const text = (at: number, value: string) => [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, bytes, true);
  const data = Array.from({ length: channels }, (_, channel) => buffer.getChannelData(channel));
  for (let i = 0; i < buffer.length; i += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = Math.max(-1, Math.min(1, data[channel][i]));
      view.setInt16(44 + (i * channels + channel) * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    }
  }
  return new Blob([view], { type: "audio/wav" });
}

const voiceTransport = new Transport(50);
type Decoded = { id: string; buffer: AudioBuffer | null; original: AudioBuffer | null; peaks: number[]; edited: boolean };

/** Plays the given recording, with its waveform, seeking, speed and effects. */
export function useMemoPlayer(memo: Memo | undefined, bins = 96) {
  const [decoded, setDecoded] = useState<Decoded | null>(null);
  const [rate, setRateState] = useState(1);
  const state = useTransport(voiceTransport);
  const current = decoded && decoded.id === memo?.id ? decoded : null;

  useEffect(() => () => voiceTransport.dispose(), []);
  // Keyed on the sound itself, so renaming a recording does not load it again.
  const id = memo?.id;
  const blob = memo?.blob;
  useEffect(() => {
    voiceTransport.load(null);
    if (!id || !blob) return;
    let active = true;
    const done = (buffer: AudioBuffer | null) => {
      if (!active) return;
      voiceTransport.load(buffer, id);
      setDecoded({ id, buffer, original: buffer, peaks: buffer ? peaksOf(buffer, bins) : [], edited: false });
    };
    // Decoding off to the side needs no sound hardware and no click.
    blob.arrayBuffer().then((bytes) => new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes)).then(done, () => done(null));
    return () => { active = false; };
  }, [id, blob, bins]);

  const play = () => void voiceTransport.play().catch(() => voiceTransport.stop());
  /** Swaps in a changed sound for this session. The saved recording is left as it was. */
  const change = (buffer: AudioBuffer, edited = true) => {
    if (!current) return;
    voiceTransport.load(buffer, current.id);
    setDecoded({ ...current, buffer, peaks: peaksOf(buffer, bins), edited });
  };
  const sound = current?.buffer ?? null;
  return {
    /** False while decoding, and when this browser cannot decode the file. */
    ready: !!current?.buffer,
    failed: !!current && !current.buffer,
    peaks: current?.peaks ?? [],
    edited: current?.edited ?? false,
    playing: state.playing,
    position: current?.buffer ? state.position : 0,
    duration: current?.buffer ? state.duration : memo?.duration ?? 0,
    rate,
    play,
    pause: () => voiceTransport.pause(),
    stop: () => voiceTransport.stop(),
    toggle: () => (state.playing ? voiceTransport.pause() : play()),
    seek: (to: number) => voiceTransport.seek(to),
    skip: (by: number) => voiceTransport.seek(state.position + by),
    setRate: (next: number) => {
      voiceTransport.setRate(next);
      setRateState(next);
    },
    effect: (effect: SoundEffect) => {
      if (sound) change(applyEffect(sound, effect));
    },
    /** Cuts away everything before, or after, the current position. */
    trim: (side: "before" | "after") => {
      if (!sound) return;
      const at = Math.round(state.position * sound.sampleRate);
      change(side === "before" ? cutSound(sound, at, sound.length) : cutSound(sound, 0, at));
    },
    /** Throws away effects and cuts, back to the recording as saved. */
    revert: () => {
      if (current?.original) change(current.original, false);
    },
    /** Facts about the sound as it is now. */
    info: sound && { sampleRate: sound.sampleRate, channels: sound.numberOfChannels, seconds: sound.duration },
    /** The sound as it is now, effects included, as a WAV file. */
    wav: () => (current?.buffer ? encodeWav(current.buffer) : null),
    /** The waveform sounding right now, or null when silent. */
    wave: () => voiceTransport.wave(),
  };
}
export type MemoPlayer = ReturnType<typeof useMemoPlayer>;
