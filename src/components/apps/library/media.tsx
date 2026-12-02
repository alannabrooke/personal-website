"use client";

import "@/styles/apps/media.css";
import {
  AudioLines, BookOpen, Brush, Camera, Check, ChevronLeft, ChevronRight, CircleCheck, Clapperboard, Compass, Disc3, Download,
  ExternalLink, Film, FlipHorizontal2, FolderOpen, House, LayoutGrid, Library, List, MessageCircle, Mic, Music2, Pause, Pencil,
  Play, Plus, Podcast, Repeat, RotateCcw, RotateCw, Search, Shuffle, SkipBack, SkipForward, Sparkles, Star, Trash2, Tv, Type,
  Video, VideoOff, Volume2, VolumeX, Wrench, X,
} from "lucide-react";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { APPS } from "@/components/desktop/apps";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import { cx } from "@/lib/cx";
import { embedSandbox } from "./shared";
import {
  albumOf, albums, books, clock, elsewhere, memoDate, memoFileName, musicArtist, sampleClip, searchStore, showCategories, shows, stamp,
  storeApps, storeFeatured, storeGroups, trackLength, tracks, useBooks, useCamera, useCameraPrefs, useLevelHistory, useMemoPlayer,
  useMicCheck, useMusic, usePodcasts, useStoreOpen, useTV, useVoiceMemos,
  type Album, type Book, type Bookcase, type Clip, type MusicPlayer, type Show, type StoreApp, type Track,
} from "./media-data";
import { downloadFile } from "./ui";

/* --- Shared pieces --------------------------------------------------------- */

type NavItem = { id: string; label: string; icon: ReactNode; heading?: string };

const accent = (color: string) => ({ "--mx-accent": color }) as CSSProperties;
/** True when a key press landed on a control that uses the key itself. */
const onControl = (event: KeyboardEvent) => !!(event.target as HTMLElement).closest("button, a, input, textarea, select");

/**
 * The window layout these apps share: a grey sidebar that runs the full height
 * (the traffic lights sit on it), and the content beside it. In a narrow window
 * or on a phone the sidebar becomes a tab bar along the bottom.
 */
function Shell({ label, color, dark, nav, value, page = value, onNav, search, bar, footer, onKeyDown, children }: {
  label: string;
  color: string;
  dark?: boolean;
  nav: NavItem[];
  value: string;
  /** Changes whenever the content changes, so scrolling starts at the top again. */
  page?: string;
  onNav: (id: string) => void;
  search?: ReactNode;
  bar: ReactNode;
  footer?: ReactNode;
  onKeyDown?: (event: KeyboardEvent) => void;
  children: ReactNode;
}) {
  const items = (className?: string) => nav.map((item) => (
    <Fragment key={item.id}>
      {item.heading && <h3>{item.heading}</h3>}
      <button type="button" className={className} aria-current={item.id === value ? "page" : undefined} onClick={() => onNav(item.id)}>
        {item.icon}
        <span>{item.label}</span>
      </button>
    </Fragment>
  ));
  return (
    <div className="mx-app @container" data-dark={dark || undefined} style={accent(color)} tabIndex={-1} onKeyDown={onKeyDown}>
      <aside className="mx-side">
        <div data-drag-region className="mx-side-top" />
        {search}
        <nav aria-label={label} className="mx-nav">{items("mx-nav-item")}</nav>
      </aside>
      <div className="mx-main">
        {bar}
        <div key={page} className="mx-scroll">
          {search && <div className="mx-search-narrow">{search}</div>}
          {children}
        </div>
        {footer}
        <nav aria-label={label} className="mx-tabs">{items()}</nav>
      </div>
    </div>
  );
}

function SearchField({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <label className="mx-search">
      <Search aria-hidden="true" />
      <input
        type="search"
        aria-label={label}
        placeholder="Search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Escape") onChange(""); }}
      />
    </label>
  );
}

/** A small dialog that drops over the window. */
function Sheet({ title, children, actions, onClose }: { title: string; children: ReactNode; actions: ReactNode; onClose: () => void }) {
  return (
    <div className="mx-sheet-layer" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <section
        role="dialog"
        aria-label={title}
        className="mx-sheet"
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          onClose();
        }}
      >
        <h2>{title}</h2>
        <div className="mx-sheet-text">{children}</div>
        <footer>{actions}</footer>
      </section>
    </div>
  );
}

function EmptyState({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="mx-empty">
      {icon}
      <h2>{title}</h2>
      {children}
    </div>
  );
}

/* --- Music ----------------------------------------------------------------- */

const musicNav: NavItem[] = [
  { id: "home", label: "Home", icon: <House /> },
  { id: "browse", label: "Browse", icon: <LayoutGrid /> },
  { id: "albums", label: "Albums", icon: <Disc3 />, heading: "Library" },
  { id: "songs", label: "Songs", icon: <Music2 /> },
  { id: "loved", label: "Favourites", icon: <Star /> },
];

const gradient = ([from, to]: [string, string], angle = 140) => ({ backgroundImage: `linear-gradient(${angle}deg, ${from}, ${to})` });

function AlbumArt({ album, className }: { album: Album; className?: string }) {
  return <span className={cx("mx-art", className)} style={gradient(album.colors)}><AudioLines aria-hidden="true" /></span>;
}

function SongList({ songs, player, withAlbum }: { songs: Track[]; player: MusicPlayer; withAlbum?: boolean }) {
  return (
    <ol className="mx-rows">
      {songs.map((song, i) => {
        const current = song.id === player.track.id;
        const loved = player.prefs.loved.includes(song.id);
        return (
          <li key={song.id} className="mx-row" data-current={current || undefined}>
            <button type="button" className="mx-row-main" onClick={() => (current && player.playing ? player.pause() : player.play(song.id))}>
              <span className="mx-row-index">
                {current && player.playing ? <span className="mx-eq" role="img" aria-label="Playing"><i /><i /><i /></span> : i + 1}
              </span>
              {withAlbum && <AlbumArt album={albumOf(song)} className="mx-row-art" />}
              <span className="min-w-0 flex-1">
                <b>{song.title}</b>
                {withAlbum && <small>{albumOf(song).title}</small>}
              </span>
            </button>
            <button
              type="button"
              className="mx-icon-button mx-row-love"
              aria-pressed={loved}
              aria-label={loved ? `Remove ${song.title} from favourites` : `Add ${song.title} to favourites`}
              onClick={() => player.toggleLoved(song.id)}
            >
              <Star fill={loved ? "currentColor" : "none"} />
            </button>
            <span className="mx-row-time">{clock(trackLength(song))}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function Music() {
  const player = useMusic();
  const [view, setView] = useState("home");
  const [query, setQuery] = useState("");
  const words = query.trim().toLowerCase();
  const open = albums.find((item) => view === `album:${item.id}`);
  const now = albumOf(player.track);
  const { prefs } = player;
  const loved = tracks.filter((song) => prefs.loved.includes(song.id));
  const found = tracks.filter((song) => `${song.title} ${albumOf(song).title} ${albumOf(song).genre}`.toLowerCase().includes(words));
  const albumGrid = (
    <div className="mx-grid">
      {albums.map((item) => (
        <button key={item.id} type="button" className="mx-card" onClick={() => setView(`album:${item.id}`)}>
          <AlbumArt album={item} />
          <b>{item.title}</b>
          <small>{musicArtist}</small>
        </button>
      ))}
    </div>
  );

  const bar = (
    <div data-drag-region className="mx-bar mx-player">
      <div className="mx-transport">
        <button type="button" className="mx-icon-button mx-wide" aria-pressed={prefs.shuffle} aria-label="Shuffle" title="Shuffle" onClick={player.toggleShuffle}><Shuffle /></button>
        <button type="button" className="mx-icon-button" aria-label="Previous" title="Previous" onClick={player.previous}><SkipBack fill="currentColor" /></button>
        <button type="button" className="mx-icon-button mx-play" aria-label={player.playing ? "Pause" : "Play"} title={player.playing ? "Pause" : "Play"} onClick={player.toggle}>
          {player.playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <button type="button" className="mx-icon-button" aria-label="Next" title="Next" onClick={player.next}><SkipForward fill="currentColor" /></button>
        <button type="button" className="mx-icon-button mx-wide" aria-pressed={prefs.repeat} aria-label="Repeat" title="Repeat" onClick={player.toggleRepeat}><Repeat /></button>
      </div>
      <div className="mx-lcd">
        <AlbumArt album={now} className="mx-lcd-art" />
        <div className="mx-lcd-text">
          <b>{player.track.title}</b>
          <small>{musicArtist} · {now.title}</small>
        </div>
        <span className="mx-lcd-time">{clock(player.position)} / {clock(player.duration)}</span>
        <input
          type="range"
          className="mx-scrub"
          aria-label="Playback position"
          min={0}
          max={player.duration}
          step={0.1}
          value={player.position}
          disabled={!player.loaded}
          style={{ "--mx-fill-to": `${(player.position / player.duration) * 100}%` } as CSSProperties}
          onChange={(event) => player.seek(Number(event.target.value))}
        />
      </div>
      <div className="mx-volume mx-wide">
        <button type="button" className="mx-icon-button" aria-label={prefs.muted ? "Unmute" : "Mute"} onClick={player.toggleMute}>{prefs.muted ? <VolumeX /> : <Volume2 />}</button>
        <input type="range" aria-label="Volume" min={0} max={1} step={0.01} value={prefs.muted ? 0 : prefs.volume} onChange={(event) => player.setVolume(Number(event.target.value))} />
      </div>
    </div>
  );

  return (
    <Shell
      label="Music"
      color="#fa2d48"
      nav={musicNav}
      value={open ? "albums" : view}
      page={words ? "search" : view}
      onNav={(id) => { setView(id); setQuery(""); }}
      search={<SearchField label="Search music" value={query} onChange={setQuery} />}
      bar={bar}
      footer={player.error && <p role="status" className="mx-notice">{player.error}</p>}
      onKeyDown={(event) => {
        if (event.key !== " " || onControl(event)) return;
        event.preventDefault();
        player.toggle();
      }}
    >
      <div className="mx-page">
        {words ? <>
          <h1 className="mx-title">Results for “{query.trim()}”</h1>
          {found.length ? <SongList songs={found} player={player} withAlbum /> : <EmptyState icon={<Search />} title="No Results"><p>Try a song, album or genre.</p></EmptyState>}
        </> : open ? <>
          <button type="button" className="mx-back" onClick={() => setView("albums")}><ChevronLeft />Albums</button>
          <header className="mx-album">
            <AlbumArt album={open} className="mx-album-art" />
            <div className="min-w-0">
              <h1 className="mx-title">{open.title}</h1>
              <p className="mx-album-artist">{musicArtist}</p>
              <p className="mx-caps">{open.genre} · {open.tracks.length} songs, {clock(open.tracks.reduce((sum, song) => sum + trackLength(song), 0))}</p>
              <p className="mt-2 text-[var(--mx-muted)]">{open.about}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="mx-pill" data-solid onClick={() => player.play(open.tracks[0].id)}><Play fill="currentColor" />Play</button>
                <button type="button" className="mx-pill" data-solid onClick={() => player.play(open.tracks[Math.floor(Math.random() * open.tracks.length)].id)}><Shuffle />Shuffle</button>
              </div>
            </div>
          </header>
          <SongList songs={open.tracks} player={player} />
        </> : view === "browse" ? <>
          <h1 className="mx-title">Browse</h1>
          <div className="mx-genres">
            {albums.map((item) => (
              <button key={item.id} type="button" style={gradient(item.colors, 320)} onClick={() => setView(`album:${item.id}`)}>
                <b>{item.genre}</b>
                <span>{item.title}</span>
              </button>
            ))}
          </div>
          <h2 className="mx-heading">New Music</h2>
          {albumGrid}
        </> : view === "albums" ? <>
          <h1 className="mx-title">Albums</h1>
          <div className="mt-4">{albumGrid}</div>
        </> : view === "songs" ? <>
          <h1 className="mx-title">Songs</h1>
          <p className="mx-sub">{tracks.length} songs, {clock(tracks.reduce((sum, song) => sum + trackLength(song), 0))}</p>
          <SongList songs={tracks} player={player} withAlbum />
        </> : view === "loved" ? <>
          <h1 className="mx-title">Favourites</h1>
          {loved.length ? <SongList songs={loved} player={player} withAlbum /> : <EmptyState icon={<Star />} title="No Favourites Yet"><p>Click the star beside a song to keep it here.</p></EmptyState>}
        </> : <>
          <h1 className="mx-title">Home</h1>
          <h2 className="mx-heading">Top Picks for You</h2>
          <div className="mx-picks">
            {albums.map((item) => (
              <button key={item.id} type="button" style={gradient(item.colors)} onClick={() => setView(`album:${item.id}`)}>
                <small>{item.genre}</small>
                <b>{item.title}</b>
                <span>{item.about}</span>
              </button>
            ))}
          </div>
          <h2 className="mx-heading">Made in Your Browser</h2>
          <p className="mx-sub">Every tune is a short pattern of notes, turned into sound as it plays.</p>
          <SongList songs={tracks} player={player} withAlbum />
        </>}
      </div>
    </Shell>
  );
}

/* --- Podcasts -------------------------------------------------------------- */

const podcastNav: NavItem[] = [
  { id: "home", label: "Home", icon: <House /> },
  { id: "browse", label: "Browse", icon: <LayoutGrid /> },
  { id: "shows", label: "Shows", icon: <Library />, heading: "Library" },
];

function ShowArt({ show, className }: { show: Show; className?: string }) {
  return (
    <span className={cx("mx-art mx-show-art", className)} style={{ backgroundColor: show.color }}>
      <Podcast aria-hidden="true" />
      <b aria-hidden="true">{show.title}</b>
    </span>
  );
}

export function Podcasts() {
  const { follows, followed, toggleFollow } = usePodcasts();
  const [view, setView] = useState("home");
  const [query, setQuery] = useState("");
  const [playing, setPlaying] = useState<Show | null>(null);
  const words = query.trim().toLowerCase();
  const open = shows.find((show) => view === `show:${show.title}`);
  const found = shows.filter((show) => `${show.title} ${show.detail} ${show.category}`.toLowerCase().includes(words));
  const others = shows.filter((show) => !follows.includes(show.title));

  const grid = (list: Show[]) => (
    <div className="mx-grid">
      {list.map((show) => (
        <button key={show.title} type="button" className="mx-card" onClick={() => setView(`show:${show.title}`)}>
          <ShowArt show={show} />
          <b>{show.title}</b>
          <small>{show.detail}</small>
        </button>
      ))}
    </div>
  );
  const listen = (show: Show, solid?: boolean) => (show.embed
    ? <button type="button" className="mx-pill" data-solid={solid || undefined} onClick={() => setPlaying(playing === show ? null : show)}>{playing === show ? <><X />Close Player</> : <><Play fill="currentColor" />Play</>}</button>
    : <a className="mx-pill" data-solid={solid || undefined} href={show.link} target="_blank" rel="noopener noreferrer">Listen on site<ExternalLink /></a>);
  const follow = (show: Show) => {
    const on = follows.includes(show.title);
    return <button type="button" className="mx-pill" aria-pressed={on} onClick={() => toggleFollow(show.title)}>{on ? <><Check />Following</> : <><Plus />Follow</>}</button>;
  };

  return (
    <Shell
      label="Podcasts"
      color="#9933e5"
      nav={podcastNav}
      value={open ? (follows.includes(open.title) ? "shows" : "browse") : view}
      page={words ? "search" : view}
      onNav={(id) => { setView(id); setQuery(""); }}
      search={<SearchField label="Search podcasts" value={query} onChange={setQuery} />}
      bar={<div data-drag-region className="mx-bar"><span className="mx-bar-title">{open ? open.title : "Podcasts"}</span></div>}
      footer={playing && (
        <section className="mx-podplayer" aria-label="Player">
          <header>
            <i aria-hidden="true" style={{ backgroundColor: playing.color }} />
            <span className="min-w-0 flex-1"><small>Featured Episode</small><b>{playing.title}</b></span>
            <button type="button" className="mx-icon-button" aria-label="Close player" onClick={() => setPlaying(null)}><X /></button>
          </header>
          <iframe title={`${playing.title} player`} src={`${playing.embed}?dark=false`} sandbox={embedSandbox} loading="lazy" />
        </section>
      )}
    >
      <div className="mx-page">
        {words ? <>
          <h1 className="mx-title">Results for “{query.trim()}”</h1>
          {found.length ? <div className="mt-4">{grid(found)}</div> : <EmptyState icon={<Search />} title="No Results"><p>Try a show name or a topic.</p></EmptyState>}
        </> : open ? <>
          <button type="button" className="mx-back" onClick={() => setView(follows.includes(open.title) ? "shows" : "browse")}><ChevronLeft />{follows.includes(open.title) ? "Shows" : "Browse"}</button>
          <header className="mx-album">
            <ShowArt show={open} className="mx-album-art" />
            <div className="min-w-0">
              <h1 className="mx-title">{open.title}</h1>
              <p className="mx-album-artist">{open.site}</p>
              <p className="mx-caps">{open.category} · {open.detail}</p>
              <p className="mt-2 text-[var(--mx-muted)]">{open.about}</p>
              <div className="mt-3 flex flex-wrap gap-2">{listen(open, true)}{follow(open)}</div>
            </div>
          </header>
          <h2 className="mx-heading">Episodes</h2>
          <ul className="mx-rows">
            {open.embed && (
              <li className="mx-episode">
                <span className="min-w-0 flex-1"><small>Featured</small><b>A featured episode</b><span>Opens in a player at the bottom of the window.</span></span>
                {listen(open)}
              </li>
            )}
            <li className="mx-episode">
              <span className="min-w-0 flex-1"><small>Everything else</small><b>All episodes</b><span>The full archive lives on {open.site}.</span></span>
              <a className="mx-pill" href={open.link} target="_blank" rel="noopener noreferrer">Open site<ExternalLink /></a>
            </li>
          </ul>
        </> : view === "browse" ? <>
          <h1 className="mx-title">Browse</h1>
          {showCategories.map((category) => (
            <Fragment key={category}>
              <h2 className="mx-heading">{category}</h2>
              {grid(shows.filter((show) => show.category === category))}
            </Fragment>
          ))}
        </> : view === "shows" ? <>
          <h1 className="mx-title">Shows</h1>
          {followed.length ? <div className="mt-4">{grid(followed)}</div> : (
            <EmptyState icon={<Library />} title="No Shows Yet">
              <p>Shows you follow are kept here.</p>
              <button type="button" className="mx-pill" onClick={() => setView("browse")}>Browse Shows</button>
            </EmptyState>
          )}
        </> : <>
          <h1 className="mx-title">Home</h1>
          <h2 className="mx-heading">Up Next</h2>
          {followed.length ? (
            <ul className="mx-rows">
              {followed.map((show) => (
                <li key={show.title} className="mx-episode">
                  <button type="button" className="mx-episode-art" aria-label={`Open ${show.title}`} onClick={() => setView(`show:${show.title}`)}><ShowArt show={show} /></button>
                  <span className="min-w-0 flex-1"><small>{show.category}</small><b>{show.title}</b><span>{show.about}</span></span>
                  {listen(show)}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<Podcast />} title="Nothing Up Next">
              <p>Follow a few shows and they will wait for you here.</p>
              <button type="button" className="mx-pill" onClick={() => setView("browse")}>Browse Shows</button>
            </EmptyState>
          )}
          {others.length > 0 && <>
            <h2 className="mx-heading">You Might Like</h2>
            {grid(others)}
          </>}
        </>}
      </div>
    </Shell>
  );
}

/* --- TV -------------------------------------------------------------------- */

const tvNav: NavItem[] = [
  { id: "home", label: "Home", icon: <Tv /> },
  { id: "videos", label: "My Videos", icon: <Film />, heading: "Library" },
];

/** A drawn stand-in for the sample clip's picture, so nothing loads until Play is pressed. */
function FlowerArt({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 200 200" className={className}>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => <ellipse key={angle} cx="100" cy="50" rx="21" ry="40" fill={angle % 90 ? "#f2553d" : "#ff7d5e"} transform={`rotate(${angle} 100 100)`} />)}
      <circle cx="100" cy="100" r="25" fill="#ffc83d" />
      <circle cx="100" cy="100" r="15" fill="#f0a318" />
      <g transform="translate(158 52) rotate(-24)">
        <ellipse cx="-4" cy="-11" rx="9" ry="6" fill="#ffffff" opacity="0.85" />
        <ellipse cx="7" cy="-11" rx="9" ry="6" fill="#ffffff" opacity="0.7" />
        <ellipse rx="15" ry="10" fill="#ffcf33" />
        <path d="M-5 -9.5v19M3 -9.8v19.6" stroke="#2b2b2b" strokeWidth="4" />
        <circle cx="13" cy="-1" r="5" fill="#2b2b2b" />
      </g>
    </svg>
  );
}

function ClipCard({ clip, onPlay, onRemove }: { clip: Clip; onPlay: () => void; onRemove?: () => void }) {
  return (
    <div className="mx-clip">
      <button type="button" aria-label={`Play ${clip.title}`} onClick={onPlay}>
        <span className="mx-clip-art" data-mine={clip.mine || undefined}>
          {clip.mine ? <Film aria-hidden="true" /> : <FlowerArt />}
          <i><Play fill="currentColor" aria-hidden="true" /></i>
        </span>
        <b>{clip.title}</b>
        <small>{clip.mine ? "From this device" : "Sample clip"}</small>
      </button>
      {onRemove && <button type="button" className="mx-clip-remove" aria-label={`Remove ${clip.title}`} title="Remove" onClick={onRemove}><X /></button>}
    </div>
  );
}

export function TV() {
  const tv = useTV();
  const { openApp } = useDesktopActions();
  const [view, setView] = useState("home");
  const input = useRef<HTMLInputElement>(null);
  const picker = (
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
  );
  const openFile = <button type="button" className="mx-pill" onClick={() => input.current?.click()}><FolderOpen />Open Video File</button>;
  const cards = (clips: Clip[]) => clips.map((clip) => (
    <ClipCard key={clip.id} clip={clip} onPlay={() => tv.watch(clip.id)} onRemove={clip.mine ? () => tv.removeFile(clip.id) : undefined} />
  ));

  if (tv.watching) {
    const clip = tv.watching;
    return (
      <div className="mx-app mx-theatre @container" data-dark style={accent("#ffffff")}>
        <div data-drag-region className="mx-bar">
          <button type="button" className="mx-back" onClick={() => tv.watch(null)}><ChevronLeft />Back</button>
          <span className="mx-bar-title min-w-0 flex-1 truncate text-center">{clip.title}</span>
          <span className="w-14" />
        </div>
        <video key={clip.url} controls autoPlay playsInline aria-label={clip.title} src={clip.url} />
        {picker}
      </div>
    );
  }

  return (
    <Shell
      label="TV"
      color="#ffffff"
      dark
      nav={tvNav}
      value={view}
      onNav={setView}
      bar={<div data-drag-region className="mx-bar"><span className="mx-bar-title flex-1">{view === "home" ? "Home" : "My Videos"}</span>{openFile}{picker}</div>}
    >
      {view === "home" ? <>
        <section className="mx-hero">
          <FlowerArt className="mx-hero-art" />
          <div className="mx-hero-text">
            <p className="mx-caps">Sample clip</p>
            <h1>{sampleClip.title}</h1>
            <p>{sampleClip.about}</p>
            <button type="button" className="mx-pill" data-solid onClick={() => tv.watch(sampleClip.id)}><Play fill="currentColor" />Play</button>
          </div>
        </section>
        <div className="mx-page">
          <h2 className="mx-heading mt-0">Up Next</h2>
          <div className="mx-shelf">{cards(tv.clips)}</div>
          <h2 className="mx-heading">More on This Desktop</h2>
          <div className="mx-shelf">
            {elsewhere.map((item) => {
              const { Icon } = APPS[item.app];
              return (
                <button key={item.app} type="button" className="mx-channel" style={gradient([item.color, "#1c1c1e"], 160)} onClick={() => openApp(item.app)}>
                  <span className="size-9"><Icon /></span>
                  <b>{item.title}</b>
                  <small>{item.about}</small>
                </button>
              );
            })}
          </div>
        </div>
      </> : (
        <div className="mx-page">
          <h1 className="mx-title">My Videos</h1>
          {tv.files.length ? <div className="mx-shelf mt-4 flex-wrap">{cards(tv.files)}</div> : (
            <EmptyState icon={<Film />} title="No Videos Yet">
              <p>Open a video file from this device to watch it here. It is never uploaded, and it is forgotten when the window closes.</p>
              {openFile}
            </EmptyState>
          )}
        </div>
      )}
    </Shell>
  );
}

/* --- Books ----------------------------------------------------------------- */

const booksNav: NavItem[] = [
  { id: "home", label: "Home", icon: <BookOpen /> },
  { id: "all", label: "All", icon: <Library />, heading: "Library" },
  { id: "finished", label: "Finished", icon: <CircleCheck /> },
];

function Cover({ book, className }: { book: Book; className?: string }) {
  return (
    <span className={cx("book-cover mx-cover", className)} style={{ backgroundColor: book.color }}>
      <b>{book.title}</b>
      <small>{book.author}</small>
    </span>
  );
}

function Reader({ book, shelf, onClose }: { book: Book; shelf: Bookcase; onClose: () => void }) {
  const [panel, setPanel] = useState<"contents" | "type" | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const count = book.chapters.length;
  const at = Math.min(shelf.place(book.id), count - 1);
  const chapter = book.chapters[at];
  const go = (to: number) => {
    if (to < 0 || to >= count) return;
    shelf.turnTo(book.id, to);
    setPanel(null);
  };
  useEffect(() => root.current?.focus(), []);

  return (
    <div
      ref={root}
      className="mx-app mx-reader @container"
      data-theme={shelf.theme}
      data-dark={shelf.theme === "night" || undefined}
      style={accent("#ff9500")}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape" && panel) setPanel(null);
        else if (event.key === "ArrowRight" && !onControl(event)) go(at + 1);
        else if (event.key === "ArrowLeft" && !onControl(event)) go(at - 1);
      }}
    >
      <div data-drag-region className="mx-bar">
        <button type="button" className="mx-back" onClick={onClose}><ChevronLeft />Library</button>
        <button type="button" className="mx-icon-button" aria-label="Table of contents" title="Table of contents" aria-expanded={panel === "contents"} onClick={() => setPanel(panel === "contents" ? null : "contents")}><List /></button>
        <span className="mx-bar-title min-w-0 flex-1 truncate text-center">{book.title}</span>
        <button type="button" className="mx-icon-button" aria-label="Text and theme" title="Text and theme" aria-expanded={panel === "type"} onClick={() => setPanel(panel === "type" ? null : "type")}><Type /></button>
      </div>
      {panel === "contents" && (
        <div className="mx-popover" data-side="left">
          <h3>{book.title}</h3>
          <ol>
            {book.chapters.map((item, i) => (
              <li key={item.title}>
                <button type="button" aria-current={i === at ? "true" : undefined} onClick={() => go(i)}><span>{i + 1}</span>{item.title}</button>
              </li>
            ))}
          </ol>
        </div>
      )}
      {panel === "type" && (
        <div className="mx-popover" data-side="right">
          <div className="mx-type-size">
            <button type="button" aria-label="Smaller text" disabled={!shelf.canShrink} onClick={() => shelf.resize(-2)}><span className="text-xs">A</span></button>
            <button type="button" aria-label="Larger text" disabled={!shelf.canGrow} onClick={() => shelf.resize(2)}><span className="text-lg">A</span></button>
          </div>
          <div className="mx-type-themes" role="radiogroup" aria-label="Page colour">
            {(["white", "sepia", "night"] as const).map((theme) => (
              <button key={theme} type="button" role="radio" aria-checked={shelf.theme === theme} data-theme={theme} onClick={() => shelf.setTheme(theme)}>
                {theme === "white" ? "White" : theme === "sepia" ? "Sepia" : "Night"}
              </button>
            ))}
          </div>
        </div>
      )}
      <article key={at} className="mx-scroll mx-reading" style={{ fontSize: shelf.size }} onClick={() => setPanel(null)}>
        <div>
          <p className="mx-reading-kicker">Chapter {at + 1}</p>
          <h1>{chapter.title}</h1>
          {chapter.text.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {at === count - 1 && <p className="mx-reading-end">The end</p>}
        </div>
      </article>
      <footer className="mx-reader-foot">
        <button type="button" className="mx-icon-button" aria-label="Previous chapter" disabled={at === 0} onClick={() => go(at - 1)}><ChevronLeft /></button>
        <span>Chapter {at + 1} of {count}</span>
        <button type="button" className="mx-icon-button" aria-label="Next chapter" disabled={at === count - 1} onClick={() => go(at + 1)}><ChevronRight /></button>
        <i style={{ width: `${((at + 1) / count) * 100}%` }} />
      </footer>
    </div>
  );
}

export function Books() {
  const shelf = useBooks();
  const [view, setView] = useState("home");
  const [reading, setReading] = useState<string | null>(null);
  const book = books.find((item) => item.id === reading);
  const read = (item: Book) => {
    shelf.turnTo(item.id, shelf.place(item.id));
    setReading(item.id);
  };
  const status = (item: Book) => (shelf.finished(item) ? "Finished" : shelf.started(item) ? `${Math.round(shelf.progress(item) * 100)}%` : "New");
  const grid = (list: Book[]) => (
    <div className="mx-books">
      {list.map((item) => (
        <div key={item.id}>
          <button type="button" aria-label={`Read ${item.title}`} onClick={() => read(item)}><Cover book={item} /></button>
          <p>
            <span data-new={!shelf.started(item) || undefined}>{status(item)}</span>
            {shelf.started(item) && <button type="button" onClick={() => shelf.markUnread(item.id)}>Mark as unread</button>}
          </p>
        </div>
      ))}
    </div>
  );

  if (book) return <Reader book={book} shelf={shelf} onClose={() => setReading(null)} />;

  const current = books.find((item) => shelf.started(item) && !shelf.finished(item));
  const done = books.filter((item) => shelf.finished(item));
  return (
    <Shell
      label="Books"
      color="#ff9500"
      nav={booksNav}
      value={view}
      onNav={setView}
      bar={<div data-drag-region className="mx-bar"><span className="mx-bar-title">{view === "home" ? "Home" : view === "all" ? "All Books" : "Finished"}</span></div>}
    >
      <div className="mx-page mx-books-page">
        {view === "home" ? <>
          <h1 className="mx-title">{current ? "Continue" : "Reading Now"}</h1>
          {current ? (
            <div className="mx-continue">
              <button type="button" aria-label={`Continue ${current.title}`} onClick={() => read(current)}><Cover book={current} /></button>
              <div className="min-w-0">
                <h2>{current.title}</h2>
                <p className="mx-sub">{current.author}</p>
                <p className="mt-2">Chapter {shelf.place(current.id) + 1} of {current.chapters.length}: {current.chapters[shelf.place(current.id)].title}</p>
                <div className="mx-progress" role="img" aria-label={`${Math.round(shelf.progress(current) * 100)}% read`}><span style={{ width: `${shelf.progress(current) * 100}%` }} /></div>
                <button type="button" className="mx-pill mt-3" data-solid onClick={() => read(current)}>Continue</button>
              </div>
            </div>
          ) : <p className="mx-sub mt-1">{done.length === books.length ? "You have finished every book on the shelf. Read one again?" : "Pick a book to start reading. Your place is remembered."}</p>}
          <h2 className="mx-heading">Your Library</h2>
          {grid(books)}
        </> : view === "all" ? <>
          <h1 className="mx-title">All Books</h1>
          <div className="mt-5">{grid(books)}</div>
        </> : <>
          <h1 className="mx-title">Finished</h1>
          {done.length ? <div className="mt-5">{grid(done)}</div> : <EmptyState icon={<CircleCheck />} title="No Finished Books"><p>Books you read to the last chapter appear here.</p></EmptyState>}
        </>}
      </div>
    </Shell>
  );
}

/* --- App Store ------------------------------------------------------------- */

const groupIcons: Record<string, ReactNode> = {
  Essentials: <Star />, Explore: <Compass />, Connect: <MessageCircle />, Create: <Brush />, Media: <Clapperboard />, Utilities: <Wrench />,
};
const storeNav: NavItem[] = [
  { id: "discover", label: "Discover", icon: <Sparkles /> },
  ...storeGroups.map((group, i) => ({ id: group, label: group, icon: groupIcons[group] ?? <LayoutGrid />, heading: i === 0 ? "Categories" : undefined })),
];

function AppIcon({ id, className }: { id: StoreApp["id"]; className?: string }) {
  const { Icon } = APPS[id];
  return <span className={cx("mx-app-icon", className)}><Icon /></span>;
}

export function AppStore() {
  const [view, setView] = useState("discover");
  const [back, setBack] = useState("discover");
  const [query, setQuery] = useState("");
  const launch = useStoreOpen();
  const words = query.trim();
  const shown = storeApps.find((app) => view === `app:${app.id}`);
  const show = (app: StoreApp) => {
    if (!shown) setBack(view);
    setView(`app:${app.id}`);
    setQuery("");
  };
  const rows = (list: StoreApp[]) => (
    <ul className="mx-app-rows">
      {list.map((app) => (
        <li key={app.id}>
          <button type="button" className="mx-app-row" onClick={() => show(app)}>
            <AppIcon id={app.id} />
            <span className="min-w-0 flex-1"><b>{app.title}</b><small>{app.blurb}</small></span>
          </button>
          <button type="button" className="mx-pill mx-get" aria-label={`Open ${app.title}`} onClick={() => launch(app.id)}>Open</button>
        </li>
      ))}
    </ul>
  );

  return (
    <Shell
      label="App Store"
      color="#007aff"
      nav={storeNav}
      value={shown ? back : view}
      page={words ? "search" : view}
      onNav={(id) => { setView(id); setQuery(""); }}
      search={<SearchField label="Search the App Store" value={query} onChange={setQuery} />}
      bar={<div data-drag-region className="mx-bar"><span className="mx-bar-title">{shown ? shown.title : view === "discover" ? "App Store" : view}</span></div>}
    >
      <div className="mx-page">
        {words ? <>
          <h1 className="mx-title">Results for “{words}”</h1>
          {searchStore(words).length ? rows(searchStore(words)) : <EmptyState icon={<Search />} title="No Results"><p>Check the spelling or try a different word.</p></EmptyState>}
        </> : shown ? <>
          <button type="button" className="mx-back" onClick={() => setView(back)}><ChevronLeft />{back === "discover" ? "Discover" : back}</button>
          <header className="mx-product">
            <AppIcon id={shown.id} />
            <div className="min-w-0 flex-1">
              <h1 className="mx-title">{shown.title}</h1>
              <p className="mx-sub">{shown.blurb}</p>
              <button type="button" className="mx-pill mt-3" data-solid onClick={() => launch(shown.id)}>Open</button>
            </div>
          </header>
          <dl className="mx-facts">
            <div><dt>Category</dt><dd>{shown.group}</dd></div>
            <div><dt>Price</dt><dd>Free, already installed</dd></div>
            <div><dt>On Windows</dt><dd>{shown.winTitle}</dd></div>
          </dl>
          <h2 className="mx-heading">More in {shown.group}</h2>
          {rows(storeApps.filter((app) => app.group === shown.group && app.id !== shown.id))}
        </> : view === "discover" ? <>
          <h1 className="mx-title">Discover</h1>
          <p className="mx-sub">Everything here is already on this desktop. Open anything you like.</p>
          <div className="mx-today">
            {storeFeatured.map((card) => {
              const app = storeApps.find((item) => item.id === card.id);
              return app && (
                <article key={card.id} style={gradient(card.colors, 150)}>
                  <button type="button" className="mx-today-text" onClick={() => show(app)}>
                    <small>{card.kicker}</small>
                    <b>{card.headline}</b>
                  </button>
                  <footer>
                    <AppIcon id={app.id} />
                    <span className="min-w-0 flex-1"><b>{app.title}</b><small>{app.blurb}</small></span>
                    <button type="button" className="mx-pill mx-get" aria-label={`Open ${app.title}`} onClick={() => launch(app.id)}>Open</button>
                  </footer>
                </article>
              );
            })}
          </div>
          {storeGroups.map((group) => (
            <Fragment key={group}>
              <div className="mx-heading flex items-baseline justify-between">
                <h2>{group}</h2>
                <button type="button" className="mx-see-all" onClick={() => setView(group)}>See All</button>
              </div>
              {rows(searchStore("", group).slice(0, 4))}
            </Fragment>
          ))}
        </> : <>
          <h1 className="mx-title">{view}</h1>
          <p className="mx-sub">{searchStore("", view).length} apps</p>
          {rows(searchStore("", view))}
        </>}
      </div>
    </Shell>
  );
}

/* --- FaceTime -------------------------------------------------------------- */

export function FaceTime() {
  // `attach` is kept apart so the linter does not take the whole object for a ref.
  const { attach, ...camera } = useCamera();
  const mic = useMicCheck();
  const [prefs, setPrefs] = useCameraPrefs();
  const { openApp } = useDesktopActions();
  const [sheet, setSheet] = useState(false);
  const [saved, setSaved] = useState(false);
  const takePhoto = async () => {
    const photo = await camera.snapshot(prefs.mirror);
    if (!photo) return;
    downloadFile(photo, "FaceTime Photo.png");
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="mx-app @container" data-dark style={accent("#34c759")}>
      <div className="mx-facetime">
        <video ref={attach} autoPlay muted playsInline aria-label="Camera preview" className={cx("mx-ft-video", prefs.mirror && "-scale-x-100", !camera.running && "invisible")} />
        <aside className="mx-ft-panel">
          <div data-drag-region className="mx-side-top" />
          <button type="button" className="mx-ft-new" onClick={() => setSheet(true)}><Video fill="currentColor" />New FaceTime</button>
          <h3>Recents</h3>
          <p className="mx-ft-note">No recent calls</p>
          <h3>Before a Call</h3>
          <button type="button" className="mx-ft-check" aria-pressed={mic.on} onClick={mic.toggle}>
            <Mic />
            <span>{mic.on ? "Microphone is on" : "Check Microphone"}</span>
          </button>
          {mic.on && <div className="mx-meter" role="img" aria-label="Microphone level"><span style={{ width: `${Math.min(100, mic.level * 140)}%` }} /></div>}
          <p className="mx-ft-note" role="status">{mic.error || (mic.on ? "Say something. The bar moves when you are heard. Nothing is recorded." : "See that your camera and microphone work. Nothing is recorded or sent.")}</p>
        </aside>
        <section aria-label="Local preview" className="mx-ft-stage">
          <div data-drag-region className="mx-ft-drag" />
          {!camera.running && (
            <div className="mx-ft-off">
              <span><VideoOff aria-hidden="true" /></span>
              <h2>Camera Is Off</h2>
              <p role="status">{camera.error || "Turn it on to see yourself the way a caller would."}</p>
              <button type="button" className="mx-pill" data-solid disabled={camera.pending} onClick={camera.start}>{camera.pending ? "Starting…" : "Turn On Camera"}</button>
            </div>
          )}
          {saved && <p role="status" className="mx-ft-toast">Photo saved to your downloads</p>}
          <div className="mx-ft-controls">
            <button type="button" aria-pressed={camera.running} aria-label={camera.running ? "Turn camera off" : "Turn camera on"} title={camera.running ? "Turn camera off" : "Turn camera on"} disabled={camera.pending} onClick={camera.toggle}>{camera.running ? <Video /> : <VideoOff />}</button>
            <button type="button" aria-pressed={mic.on} aria-label="Check microphone" title="Check microphone" onClick={mic.toggle}><Mic /></button>
            <button type="button" aria-pressed={prefs.mirror} aria-label="Mirror my video" title="Mirror my video" onClick={() => setPrefs({ mirror: !prefs.mirror })}><FlipHorizontal2 /></button>
            <button type="button" aria-label="Take photo" title="Take photo" disabled={!camera.running} onClick={takePhoto}><Camera /></button>
          </div>
        </section>
        {sheet && (
          <Sheet
            title="Calls Are Not Available Here"
            onClose={() => setSheet(false)}
            actions={<>
              <button type="button" className="mx-pill" onClick={() => setSheet(false)}>OK</button>
              <button type="button" className="mx-pill" data-solid onClick={() => { setSheet(false); openApp("mail"); }}>Send a Message</button>
            </>}
          >
            This FaceTime only previews your own camera, so no call can be placed. To reach Alanna, send a message instead.
          </Sheet>
        )}
      </div>
    </div>
  );
}

/* --- Voice Memos ----------------------------------------------------------- */

const speeds = [1, 1.5, 2, 0.5];

export function VoiceMemos() {
  const voice = useVoiceMemos();
  const { memo, recording } = voice;
  const player = useMemoPlayer(recording ? undefined : memo, 110);
  const levels = useLevelHistory(recording, voice.inputWave, 110);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const progress = player.duration ? player.position / player.duration : 0;

  return (
    <div
      className="mx-app @container"
      style={accent("#007aff")}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key !== " " || onControl(event) || recording || !player.ready) return;
        event.preventDefault();
        player.toggle();
      }}
    >
      <div className="mx-voice">
        <aside className="mx-voice-side">
          <div data-drag-region className="mx-side-top" />
          <h2>All Recordings</h2>
          {voice.memos.length ? (
            <ul>
              {voice.memos.map((item) => (
                <li key={item.id}>
                  <button type="button" aria-current={item.id === memo?.id && !recording ? "true" : undefined} onClick={() => { voice.select(item.id); setRenaming(false); }}>
                    <b>{item.name}</b>
                    <small><span>{memoDate(item)}</span>{item.duration !== undefined && <span>{clock(item.duration)}</span>}</small>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="mx-voice-none">No recordings yet</p>}
          <div className="mx-voice-record">
            {voice.notice && <p role="status">{voice.notice}</p>}
            <button type="button" className="mx-record" data-on={recording || undefined} aria-label={recording ? "Stop recording" : "Record"} title={recording ? "Stop recording" : "Record"} disabled={voice.pending} onClick={recording ? voice.finish : voice.record}><span /></button>
          </div>
        </aside>
        <section className="mx-main">
          <div data-drag-region className="mx-bar justify-end">
            {memo && !recording && <>
              <button type="button" className="mx-icon-button" aria-label="Download recording" title="Download" onClick={() => downloadFile(memo.blob, memoFileName(memo))}><Download /></button>
              <button type="button" className="mx-icon-button" aria-label="Rename recording" title="Rename" aria-pressed={renaming} onClick={() => setRenaming(!renaming)}><Pencil /></button>
              <button type="button" className="mx-icon-button" aria-label="Delete recording" title="Delete" onClick={() => setDeleting(true)}><Trash2 /></button>
            </>}
          </div>
          <div className="mx-voice-stage">
            {recording ? <>
              <h1>New Recording</h1>
              <p className="mx-sub" role="status">Recording…</p>
              <div className="mx-wave" data-live>
                {levels.map((level, i) => <i key={i} style={{ height: `${Math.max(3, Math.min(100, level * 160))}%` }} />)}
              </div>
              <p className="mx-voice-time">{stamp(voice.elapsed)}</p>
              <button type="button" className="mx-pill" data-solid onClick={voice.finish}>Done</button>
            </> : memo ? <>
              {renaming ? (
                <input
                  key={memo.id}
                  autoFocus
                  onFocus={(event) => event.currentTarget.select()}
                  className="mx-voice-name"
                  aria-label="Recording name"
                  defaultValue={memo.name}
                  onBlur={(event) => { voice.rename(memo.id, event.target.value); setRenaming(false); }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                    if (event.key === "Escape") setRenaming(false);
                  }}
                />
              ) : <h1 onDoubleClick={() => setRenaming(true)}>{memo.name}</h1>}
              <p className="mx-sub">{memoDate(memo)}</p>
              <div className="mx-wave" style={{ "--mx-at": `${progress * 100}%` } as CSSProperties}>
                {player.peaks.map((peak, i) => <i key={i} data-played={i / player.peaks.length < progress || undefined} style={{ height: `${Math.max(3, peak * 100)}%` }} />)}
                {player.ready && <>
                  <span className="mx-wave-head" />
                  <input type="range" aria-label="Playback position" min={0} max={player.duration} step={0.01} value={player.position} onChange={(event) => player.seek(Number(event.target.value))} />
                </>}
                {player.failed && <p role="status">This browser cannot play the recording here. Download it to listen.</p>}
              </div>
              <p className="mx-voice-time">{stamp(player.position)}</p>
              <div className="mx-voice-controls">
                <button type="button" className="mx-voice-speed" aria-label={`Playback speed ${player.rate}×. Change speed`} title="Playback speed" disabled={!player.ready} onClick={() => player.setRate(speeds[(speeds.indexOf(player.rate) + 1) % speeds.length])}>{player.rate}×</button>
                <button type="button" className="mx-icon-button" aria-label="Back 5 seconds" title="Back 5 seconds" disabled={!player.ready} onClick={() => player.skip(-5)}><RotateCcw /></button>
                <button type="button" className="mx-icon-button mx-play" aria-label={player.playing ? "Pause" : "Play"} disabled={!player.ready} onClick={player.toggle}>{player.playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button>
                <button type="button" className="mx-icon-button" aria-label="Forward 5 seconds" title="Forward 5 seconds" disabled={!player.ready} onClick={() => player.skip(5)}><RotateCw /></button>
                <span className="mx-voice-length">{clock(player.duration)}</span>
              </div>
            </> : (
              <EmptyState icon={<Mic />} title="No Recordings">
                <p role="status">{voice.pending ? "Waiting for the microphone…" : "Press the red button to record. Recordings stay in this browser."}</p>
              </EmptyState>
            )}
          </div>
        </section>
        {deleting && memo && (
          <Sheet
            title={`Delete “${memo.name}”?`}
            onClose={() => setDeleting(false)}
            actions={<>
              <button type="button" className="mx-pill" onClick={() => setDeleting(false)}>Cancel</button>
              <button type="button" className="mx-pill" data-solid data-danger onClick={() => { setDeleting(false); void voice.remove(memo.id); }}>Delete</button>
            </>}
          >
            The recording is removed from this browser. This cannot be undone.
          </Sheet>
        )}
      </div>
    </div>
  );
}
