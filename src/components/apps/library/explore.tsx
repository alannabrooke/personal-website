"use client";

import "@/styles/apps/explore.css";
import {
  ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, Clock, CloudSun, Compass, Droplets, Eye, Gauge, Globe, Lock, Map as MapIcon,
  Minus, PanelLeft, Plus, RotateCw, Search, Star, Sun, Sunrise, Thermometer, Umbrella, Wind, X,
} from "lucide-react";
import { useId, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import { cx } from "@/lib/cx";
import { embedSandbox } from "./shared";
import {
  addressPage, allSymbols, chartShape, clockText, comingDays, comingHours, compass, conditionText, externalHref, findProject, frameSandbox, homePage,
  homePlace, linkedPage, mapLayers, pageAddress, pageName, placeCoordinates, placePayload, placeRegion, price, projectPage, projectSite, projects, quoteOf, readingList,
  seriesDate, signed, skyOf, stockRanges, stockSeries, timeText, useAtlas, useBrowser, useBrowserShelf, useFrameCheck, usePlaceSearch, useTodayKey,
  useWatchlist, useWeather, useWikipedia, uvText, windText, youtubeId,
  type ForecastEntry, type FrameState, type MapLayer, type Page, type Place, type Quote, type Sky, type StockRange, type WikiState,
} from "./explore-data";

/** A square toolbar button that only shows a picture. */
function IconButton({ label, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...props} className={cx("ex-icon", className)} />;
}

/* --- Safari ---------------------------------------------------------------- */

type Shelf = ReturnType<typeof useBrowserShelf>;
/** Opens a page. With Command or Control held it opens in a new tab. */
type Open = (page: Page, event?: { metaKey: boolean; ctrlKey: boolean }) => void;

const tileColors = ["#ff9f0a", "#30b0c7", "#5e5ce6", "#ff375f", "#34c759", "#007aff"];

/** The coloured square that stands in for a site's icon, as Safari draws when a site has none. */
function Tile({ title, address, small }: { title: string; address: string; small?: boolean }) {
  const known = address.includes("github.com") ? { background: "#1f2328", text: "G" }
    : address.includes("linkedin.com") ? { background: "#0a66c2", text: "in" }
    : address.includes("wikipedia.org") ? { background: "#ffffff", color: "#1d1d1f", text: "W", serif: true }
    : address.includes("mozilla.org") ? { background: "#15141a", text: "M" }
    : null;
  const hash = [...address].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
  const look: { background: string; color?: string; text: string; serif?: boolean } = known ?? { background: tileColors[hash % tileColors.length], text: title.trim().charAt(0).toUpperCase() || "?" };
  return (
    <span aria-hidden="true" className={cx("sf-tile", small && "sf-tile-small", look.serif && "sf-tile-serif")} style={{ background: look.background, color: look.color }}>
      {look.text}
    </span>
  );
}

function PageIcon({ page }: { page: Page }) {
  if (page.kind === "home") return <Compass aria-hidden="true" />;
  if (page.kind === "favorites") return <Star aria-hidden="true" />;
  if (page.kind === "project") return <span aria-hidden="true" className="sf-dot" style={{ background: findProject(page.id)?.color }} />;
  if (page.kind === "web") return <Globe aria-hidden="true" />;
  return <BookOpen aria-hidden="true" />;
}

function FavoriteGrid({ shelf, open }: { shelf: Shelf; open: Open }) {
  if (!shelf.favorites.length) return (
    <p className="sf-note">
      No favorites yet. Open a page and choose the star in the toolbar to keep it here.{" "}
      <button type="button" className="sf-link" onClick={shelf.restoreFavorites}>Restore the defaults</button>
    </p>
  );
  return (
    <ul className="sf-favorites">
      {shelf.favorites.map((favorite) => (
        <li key={favorite.address}>
          <button type="button" className="sf-favorite" onClick={(event) => open(addressPage(favorite.address), event)}>
            <Tile {...favorite} />
            <span>{favorite.title}</span>
          </button>
          <button type="button" className="sf-favorite-remove" aria-label={`Remove ${favorite.title} from Favorites`} title="Remove" onClick={() => shelf.removeFavorite(favorite.address)}>
            <X aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function StartPage({ shelf, open }: { shelf: Shelf; open: Open }) {
  return (
    <div className="sf-start">
      <section aria-labelledby="sf-favorites">
        <h2 id="sf-favorites">Favorites</h2>
        <FavoriteGrid shelf={shelf} open={open} />
      </section>
      <section aria-labelledby="sf-projects">
        <h2 id="sf-projects">Projects</h2>
        <div className="sf-projects">
          {projects.map((project) => (
            <button type="button" key={project.id} className="sf-project" onClick={(event) => open(projectPage(project), event)}>
              <span aria-hidden="true" className="sf-project-art" style={{ "--tint": project.color } as CSSProperties}>{project.name.charAt(0)}</span>
              <span className="min-w-0 flex-1">
                <b>{project.name}</b>
                <small>{project.role} · {project.year}</small>
              </span>
              <ChevronRight aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>
      <section aria-labelledby="sf-reading">
        <h2 id="sf-reading">Reading List</h2>
        <ul className="sf-reading">
          {readingList.map((item) => (
            <li key={item.title}>
              <button type="button" onClick={(event) => open({ kind: "article", title: item.title }, event)}>
                <Tile title="W" address="wikipedia.org" small />
                <span className="min-w-0 flex-1">
                  <b>{item.title}</b>
                  <small>{item.note}</small>
                </span>
                <small>en.wikipedia.org</small>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function ProjectPage({ id, open }: { id: string; open: Open }) {
  const index = projects.findIndex((project) => project.id === id);
  const project = projects[index];
  if (!project) return <div className="sf-doc"><p className="sf-note">This project page does not exist.</p></div>;
  const previous = projects[index - 1], next = projects[index + 1];
  const site = projectSite(project);
  return (
    <article className="sf-doc">
      <header className="sf-hero" style={{ "--tint": project.color } as CSSProperties}>
        <p>Project · {project.year}</p>
        <h1>{project.name}</h1>
        <p>{project.role}</p>
      </header>
      <p className="sf-lede">{project.description}</p>
      <ul className="sf-tags" aria-label="Made with">
        {project.tags.map((tag) => <li key={tag}>{tag}</li>)}
      </ul>
      {project.href && (
        <p className="sf-actions">
          {site && <button type="button" className="sf-cta" onClick={(event) => open(site, event)}>Visit Website <ChevronRight aria-hidden="true" /></button>}
          <a className={site ? "sf-link" : "sf-cta"} href={project.href} target="_blank" rel="noopener noreferrer">{site ? "Open in a new tab" : <>Open Website <ArrowUpRight aria-hidden="true" /></>}</a>
        </p>
      )}
      <nav className="sf-pager" aria-label="More projects">
        {previous ? <button type="button" onClick={(event) => open(projectPage(previous), event)}><ChevronLeft aria-hidden="true" /><span><small>Previous</small>{previous.name}</span></button> : <span />}
        {next && <button type="button" className="sf-pager-next" onClick={(event) => open(projectPage(next), event)}><span><small>Next</small>{next.name}</span><ChevronRight aria-hidden="true" /></button>}
      </nav>
    </article>
  );
}

function WikiPage({ page, wiki, open }: { page: Extract<Page, { kind: "search" | "article" }>; wiki: WikiState; open: Open }) {
  if (wiki.status === "error") return (
    <div className="sf-blocked">
      <span className="sf-blocked-icon"><Compass aria-hidden="true" /></span>
      <h2>Wikipedia did not respond</h2>
      <p role="status">Check your connection and reload, or open the page directly.</p>
      <a className="sf-cta" href={pageAddress(page)} target="_blank" rel="noopener noreferrer">Open Wikipedia <ArrowUpRight aria-hidden="true" /></a>
    </div>
  );
  if (wiki.status !== "done") return (
    <div className="sf-doc" role="status" aria-label="Loading Wikipedia">
      <div className="sf-skeleton" style={{ width: "55%", height: 30 }} />
      {[92, 100, 96, 70].map((width, index) => <div key={index} className="sf-skeleton" style={{ width: `${width}%` }} />)}
    </div>
  );
  if (page.kind === "article") return (
    <article className="sf-doc sf-article">
      <p className="sf-kicker">Wikipedia</p>
      <h1>{page.title}</h1>
      {wiki.description && <p className="sf-deck">{wiki.description}</p>}
      <p className="sf-prose">{wiki.extract ?? "No summary is available."}</p>
      <a className="sf-cta" href={pageAddress(page)} target="_blank" rel="noopener noreferrer">Continue on Wikipedia <ArrowUpRight aria-hidden="true" /></a>
    </article>
  );
  return (
    <div className="sf-doc">
      <p className="sf-kicker">Wikipedia search</p>
      <h1 className="sf-results-title">Results for “{page.query}”</h1>
      {wiki.hits?.length ? (
        <ul className="sf-results">
          {wiki.hits.map((hit) => (
            <li key={hit.id}>
              <button type="button" onClick={(event) => open({ kind: "article", title: hit.title }, event)}>
                <b>{hit.title}</b>
                <span>{hit.snippet}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="sf-note">No results for “{page.query}”. Try different words.</p>}
    </div>
  );
}

function WebPage({ url, frame, onLoad }: { url: string; frame: FrameState; onLoad: () => void }) {
  const video = youtubeId(url);
  const host = pageName({ kind: "web", url });
  if (video) return <iframe title="YouTube player" className="h-full min-h-56 w-full border-0" src={`https://www.youtube-nocookie.com/embed/${video}`} allowFullScreen referrerPolicy="strict-origin-when-cross-origin" onLoad={onLoad} />;
  if (frame.status === "frame") return <iframe title={host} className="h-full w-full border-0 bg-white" src={frame.src} sandbox={frameSandbox} referrerPolicy="no-referrer" onLoad={onLoad} />;
  if (frame.status !== "blocked") return (
    <div className="sf-doc" role="status" aria-label={`Opening ${host}`}>
      <div className="sf-skeleton" style={{ width: "55%", height: 30 }} />
      {[92, 100, 96, 70].map((width, index) => <div key={index} className="sf-skeleton" style={{ width: `${width}%` }} />)}
    </div>
  );
  const refused = frame.reason === "refused";
  return (
    <div className="sf-blocked">
      <span className="sf-blocked-icon"><Compass aria-hidden="true" /></span>
      <h2>{refused ? host : `Safari can’t open ${host}`}</h2>
      <p>{refused ? "This site does not allow being shown inside another page, so it opens in a new tab." : "The site did not respond. Check the address, or try it in a new tab."}</p>
      <a className="sf-cta" href={url} target="_blank" rel="noopener noreferrer">Open {host} <ArrowUpRight aria-hidden="true" /></a>
    </div>
  );
}

function SafariSidebar({ shelf, page, open }: { shelf: Shelf; page: Page; open: Open }) {
  const current = pageAddress(page);
  const row = (key: string, target: Page, icon: ReactNode, text: string) => (
    <li key={key}>
      <button type="button" className="ex-row" aria-current={pageAddress(target) === current || undefined} onClick={(event) => open(target, event)}>
        {icon}
        <span>{text}</span>
      </button>
    </li>
  );
  return (
    <aside className="ex-side sf-side" aria-label="Bookmarks">
      <h3>Favorites</h3>
      <ul>
        {row("home", homePage, <Compass aria-hidden="true" />, "Start Page")}
        {shelf.favorites.map((favorite) => row(favorite.address, addressPage(favorite.address), <Star aria-hidden="true" />, favorite.title))}
      </ul>
      <h3>Projects</h3>
      <ul>{projects.map((project) => row(project.id, projectPage(project), <span aria-hidden="true" className="sf-dot" style={{ background: project.color }} />, project.name))}</ul>
      <h3>Reading List</h3>
      <ul>{readingList.map((item) => row(item.title, { kind: "article", title: item.title }, <BookOpen aria-hidden="true" />, item.title))}</ul>
      <h3>
        History
        {shelf.history.length > 0 && <button type="button" onClick={shelf.clearHistory}>Clear</button>}
      </h3>
      {shelf.history.length ? (
        <ul>{shelf.history.slice(0, 12).map((visit) => row(`history ${visit.address}`, addressPage(visit.address), <Clock aria-hidden="true" />, visit.title))}</ul>
      ) : <p className="ex-side-note">Pages you visit appear here.</p>}
    </aside>
  );
}

export function SafariApp({ payload }: { payload?: string }) {
  const { isMobile } = useDesktopActions();
  const browser = useBrowser(linkedPage(payload));
  const shelf = useBrowserShelf();
  const [input, setInput] = useState<string | null>(null);
  const [sidebar, setSidebar] = useState(false);
  const { page } = browser;
  const wiki = useWikipedia(page, browser.loadKey);
  // Websites that have finished loading, by tab visit and address. They stay in the
  // window while another tab is in front, so coming back does not load them again.
  const [arrived, setArrived] = useState<Record<string, string>>({});
  const siteKey = (loadKey: string, target: Page) => `${loadKey} ${pageAddress(target)}`;
  const here = siteKey(browser.loadKey, page);
  const live = new Set(browser.tabs.map((tab) => siteKey(tab.loadKey, tab.page)));
  /** Records a loaded site, and forgets the ones no tab is showing any more. */
  const landed = (key: string, src: string) => setArrived((sites) => key in sites ? sites : {
    ...Object.fromEntries(Object.entries(sites).filter(([site]) => live.has(site))),
    [key]: src,
  });
  const frame = useFrameCheck(page, browser.loadKey, !(here in arrived));
  const loading = wiki.status === "loading" || frame.status === "checking" || frame.status === "frame";
  const outside = externalHref(page);
  const favorite = shelf.isFavorite(page);
  const address = page.kind === "home" ? "" : pageAddress(page);
  // At rest the field shows only the site, the way Safari does. Focus shows the whole address.
  const resting = page.kind === "search" ? page.query : page.kind === "web" || page.kind === "article" ? new URL(address).hostname.replace(/^www\./, "") : address;

  const open: Open = (next, event) => {
    setInput(null);
    if (event?.metaKey || event?.ctrlKey) browser.newTab(next);
    else browser.go(next);
  };
  const leave = (action: () => void) => () => { setInput(null); action(); };

  const field = (
    <form className="sf-address" data-loading={loading || undefined} onSubmit={(event) => {
      event.preventDefault();
      open(addressPage(input ?? address));
      (document.activeElement as HTMLElement | null)?.blur();
    }}>
      {page.kind === "web" || page.kind === "article" ? <Lock aria-hidden="true" /> : <Search aria-hidden="true" />}
      <input
        aria-label="Search or enter website name"
        placeholder="Search or enter website name"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        value={input ?? resting}
        onChange={(event) => setInput(event.target.value)}
        onFocus={(event) => {
          const element = event.currentTarget;
          setInput(address);
          requestAnimationFrame(() => element.select());
        }}
        onBlur={() => setInput(null)}
        onKeyDown={(event) => {
          if (event.key === "Escape") event.currentTarget.blur();
        }}
      />
      <button type="button" aria-label="Reload this page" title="Reload this page" onClick={browser.reload}><RotateCw aria-hidden="true" /></button>
    </form>
  );
  const back = <IconButton label="Back" disabled={!browser.canBack} onClick={leave(browser.back)}><ChevronLeft aria-hidden="true" /></IconButton>;
  const forward = <IconButton label="Forward" disabled={!browser.canForward} onClick={leave(browser.forward)}><ChevronRight aria-hidden="true" /></IconButton>;
  const bookmarks = <IconButton label={sidebar ? "Hide sidebar" : "Show sidebar"} aria-pressed={sidebar} onClick={() => setSidebar(!sidebar)}>{isMobile ? <BookOpen aria-hidden="true" /> : <PanelLeft aria-hidden="true" />}</IconButton>;
  const star = (
    <IconButton label={favorite ? "Remove from Favorites" : "Add to Favorites"} aria-pressed={favorite} disabled={page.kind === "home"} onClick={() => favorite ? shelf.removeFavorite(pageAddress(page)) : shelf.addFavorite(page)}>
      <Star aria-hidden="true" fill={favorite ? "currentColor" : "none"} />
    </IconButton>
  );
  const leaveSite = outside && <a className="ex-icon" href={outside} target="_blank" rel="noopener noreferrer" aria-label="Open this page in a new browser tab" title="Open in a new browser tab"><ArrowUpRight aria-hidden="true" /></a>;
  const newTab = <IconButton label="New tab" onClick={leave(() => browser.newTab())}><Plus aria-hidden="true" /></IconButton>;
  const tabStrip = browser.tabs.length > 1 && (
    <div role="tablist" aria-label="Tabs" className="sf-tabs">
      {browser.tabs.map((tab) => {
        const name = pageName(tab.page);
        return (
          <div key={tab.id} className="sf-tab" data-active={tab.id === browser.activeId || undefined}>
            <button type="button" className="sf-tab-close" aria-label={`Close ${name} tab`} onClick={leave(() => browser.closeTab(tab.id))}><X aria-hidden="true" /></button>
            <button type="button" role="tab" aria-selected={tab.id === browser.activeId} className="sf-tab-name" onClick={leave(() => browser.selectTab(tab.id))}>
              <PageIcon page={tab.page} />
              <span>{name}</span>
            </button>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="app-ref sf @container">
      {!isMobile && (
        <div data-drag-region className="sf-toolbar">
          <div className="sf-toolbar-side">{bookmarks}{back}{forward}</div>
          {field}
          <div className="sf-toolbar-side sf-toolbar-end">{leaveSite}{star}{newTab}</div>
        </div>
      )}
      {!isMobile && tabStrip}
      <div className="sf-body">
        {sidebar && <SafariSidebar shelf={shelf} page={page} open={open} />}
        <div className="sf-pages">
          {browser.tabs.map((tab) => {
            const front = tab.id === browser.activeId;
            const key = siteKey(tab.loadKey, tab.page);
            // Only a website that finished loading is worth keeping behind the front tab.
            if (!front && !(key in arrived)) return null;
            const shown: FrameState = key in arrived ? { status: "frame", src: arrived[key] } : frame;
            const { page: at } = tab;
            return (
              <div className="sf-page" data-kind={at.kind} data-background={!front || undefined} key={tab.loadKey}>
                {at.kind === "web" ? <WebPage url={at.url} frame={shown} onLoad={() => landed(key, shown.status === "frame" ? shown.src : at.url)} />
                  : at.kind === "home" ? <StartPage shelf={shelf} open={open} />
                  : at.kind === "favorites" ? <div className="sf-start"><section aria-labelledby="sf-favorites"><h2 id="sf-favorites">Favorites</h2><FavoriteGrid shelf={shelf} open={open} /></section></div>
                  : at.kind === "project" ? <ProjectPage id={at.id} open={open} />
                  : <WikiPage page={at} wiki={wiki} open={open} />}
              </div>
            );
          })}
        </div>
      </div>
      {isMobile && (
        <div className="sf-phone-bar">
          {tabStrip}
          {field}
          <div aria-label="Browser controls" className="sf-phone-controls">{back}{forward}{star}{bookmarks}{leaveSite}{newTab}</div>
        </div>
      )}
    </div>
  );
}

/* --- Maps ------------------------------------------------------------------ */

export function Maps({ payload }: { payload?: string }) {
  const { openApp } = useDesktopActions();
  const atlas = useAtlas(payload);
  const search = usePlaceSearch();
  const { place, view } = atlas;
  const row = (item: Place, icon: ReactNode, found = false) => (
    <li key={item.id}>
      <button type="button" className="ex-row mp-row" aria-current={item.id === place.id || undefined} onClick={() => {
        atlas.show(item, found);
        if (found) search.reset();
      }}>
        {icon}
        <span><b>{item.name}</b><small>{placeRegion(item)}</small></span>
      </button>
    </li>
  );

  return (
    <div className="app-ref @container h-full">
      <div className="mp">
        <aside className="ex-side mp-side" aria-label="Places">
          <div data-drag-region className="mp-side-top" />
          <form role="search" className="ex-search" onSubmit={(event) => { event.preventDefault(); search.search(); }}>
            <Search aria-hidden="true" />
            <input aria-label="Search for a city" placeholder="Search Maps" value={search.query} onChange={(event) => event.target.value ? search.setQuery(event.target.value) : search.reset()} onKeyDown={(event) => { if (event.key === "Escape") search.reset(); }} />
            {search.query && <button type="button" aria-label="Clear search" onClick={search.reset}><X aria-hidden="true" /></button>}
          </form>
          <div className="mp-lists">
            {search.status !== "idle" && <>
              <h3>Results</h3>
              {search.message ? <p role="status" className="ex-side-note">{search.message}</p> : <ul>{search.results.map((item) => row(item, <span className="mp-pin mp-pin-red"><MapIcon aria-hidden="true" /></span>, true))}</ul>}
            </>}
            <h3>Favorites</h3>
            {atlas.pins.length ? <ul>{atlas.pins.map((item) => row(item, <span className="mp-pin"><Star aria-hidden="true" fill="currentColor" /></span>))}</ul> : <p className="ex-side-note">Choose the star on a place to keep it here.</p>}
            {atlas.recents.length > 0 && <>
              <h3>Recents <button type="button" onClick={atlas.clearRecents}>Clear</button></h3>
              <ul>{atlas.recents.map((item) => row(item, <span className="mp-pin mp-pin-grey"><Clock aria-hidden="true" /></span>))}</ul>
            </>}
          </div>
          <a className="mp-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
        </aside>
        <div className="mp-main">
          <div data-drag-region className="mp-toolbar">
            <div className="mp-title">
              <b>{place.name}</b>
              <span>{placeRegion(place)}</span>
            </div>
            <select aria-label="Map style" className="ex-popup" value={atlas.layer} onChange={(event) => atlas.setLayer(event.target.value as MapLayer)}>
              {mapLayers.map((layer) => <option key={layer.id} value={layer.id}>{layer.label}</option>)}
            </select>
            <IconButton label={atlas.pinned ? "Remove from Favorites" : "Add to Favorites"} aria-pressed={atlas.pinned} onClick={atlas.togglePin}>
              <Star aria-hidden="true" fill={atlas.pinned ? "currentColor" : "none"} />
            </IconButton>
          </div>
          <div className="mp-map">
            <iframe src={view.embed} title={`Map of ${place.name}`} sandbox={embedSandbox} loading="lazy" referrerPolicy="no-referrer" />
            <section className="mp-card" aria-label="Place details">
              <h2>{place.name}</h2>
              <p>{placeRegion(place) || "Place"}</p>
              <p className="mp-coords">{placeCoordinates(place)}</p>
              <div>
                <button type="button" className="mp-card-main" onClick={() => openApp("weather", placePayload(place))}><CloudSun aria-hidden="true" />Weather</button>
                <a href={view.link} target="_blank" rel="noopener noreferrer" aria-label="Open in OpenStreetMap" title="Open in OpenStreetMap"><ArrowUpRight aria-hidden="true" /></a>
              </div>
            </section>
            <p className="mp-scale" aria-label={`The map is about ${view.width} wide`}>{view.width} across</p>
            <div className="mp-zoom" role="group" aria-label="Zoom">
              <button type="button" aria-label="Zoom in" title="Zoom in" disabled={!atlas.canZoomIn} onClick={atlas.zoomIn}><Plus aria-hidden="true" /></button>
              <button type="button" aria-label="Zoom out" title="Zoom out" disabled={!atlas.canZoomOut} onClick={atlas.zoomOut}><Minus aria-hidden="true" /></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* --- Weather --------------------------------------------------------------- */

/** A small colour picture of the sky, in the spirit of the Weather app's symbols. */
function SkyIcon({ code, day = true, className }: { code: number; day?: boolean; className?: string }) {
  const sky: Sky = skyOf(code);
  const cloud = <path d="M7.2 19a4.2 4.2 0 0 1-.5-8.37 5.6 5.6 0 0 1 10.76-1.2A4.8 4.8 0 0 1 17.2 19z" fill="#ffffff" />;
  const sun = (cx0: number, cy0: number, r: number) => (
    <g stroke="#ffd60a" strokeWidth="1.6" strokeLinecap="round">
      <circle cx={cx0} cy={cy0} r={r} fill="#ffd60a" stroke="none" />
      {Array.from({ length: 8 }, (_, ray) => {
        const angle = ray * Math.PI / 4;
        return <line key={ray} x1={cx0 + Math.cos(angle) * (r + 2)} y1={cy0 + Math.sin(angle) * (r + 2)} x2={cx0 + Math.cos(angle) * (r + 3.6)} y2={cy0 + Math.sin(angle) * (r + 3.6)} />;
      })}
    </g>
  );
  const moon = (x: number, y: number, scale: number) => <path transform={`translate(${x} ${y}) scale(${scale})`} d="M9 0a9 9 0 1 0 8.6 11.6A7 7 0 0 1 9 0z" fill="#f2f2f7" />;
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={cx("wx-icon", className)}>
      {sky === "clear" && (day ? sun(12, 12, 5) : moon(3.4, 3.4, 0.95))}
      {sky === "partly" && <>{day ? sun(16.5, 8, 3.4) : moon(12, 2.5, 0.55)}<g transform="translate(-1.5 1.5) scale(.92)">{cloud}</g></>}
      {sky !== "clear" && sky !== "partly" && <g transform="translate(0 -3)">{cloud}</g>}
      {sky === "fog" && <path d="M5 19.5h14M7 22.5h10" stroke="#ffffff" strokeOpacity=".7" strokeWidth="1.6" strokeLinecap="round" />}
      {(sky === "rain" || sky === "drizzle") && <path d={sky === "rain" ? "M8 18.5l-1 3.5M12.5 18.5l-1 3.5M17 18.5l-1 3.5" : "M9 19l-.5 1.8M15 19l-.5 1.8"} stroke="#64d2ff" strokeWidth="1.7" strokeLinecap="round" />}
      {sky === "snow" && <g fill="#ffffff">{[7.5, 12, 16.5].map((x) => <circle key={x} cx={x} cy={x === 12 ? 21.6 : 19.6} r="1.2" />)}</g>}
      {sky === "thunder" && <path d="M13 16.5l-3.2 4h2.4l-1 3 3.6-4.4h-2.4z" fill="#ffd60a" />}
    </svg>
  );
}

/** Which sky gradient to paint behind a forecast. */
function skyTheme(entry?: ForecastEntry) {
  const now = entry?.forecast?.current;
  if (!now) return "clear";
  if (now.is_day !== 1) return "night";
  const sky = skyOf(now.weather_code);
  return sky === "clear" || sky === "partly" ? "clear" : sky === "cloudy" || sky === "fog" || sky === "snow" ? "cloudy" : "rain";
}

const warmth = (celsius: number) => celsius < 0 ? "#7aa7ff" : celsius < 10 ? "#64d2ff" : celsius < 18 ? "#7fe0a0" : celsius < 25 ? "#ffd60a" : celsius < 32 ? "#ff9f0a" : "#ff6259";

function WeatherTile({ icon, title, value, note }: { icon: ReactNode; title: string; value: ReactNode; note?: ReactNode }) {
  return (
    <section className="wx-card wx-tile">
      <h3>{icon}{title}</h3>
      <p className="wx-tile-value">{value}</p>
      {note && <p className="wx-tile-note">{note}</p>}
    </section>
  );
}

export function Weather({ payload }: { payload?: string }) {
  const { openApp } = useDesktopActions();
  const weather = useWeather(payload);
  const search = usePlaceSearch();
  const [list, setList] = useState(false);
  const { place, forecast, degrees } = weather;
  const now = forecast?.current;
  const hours = forecast ? comingHours(forecast) : [];
  const days = forecast ? comingDays(forecast) : [];
  const today = days[0];
  const coldest = Math.min(...days.map((day) => day.low)), hottest = Math.max(...days.map((day) => day.high));
  const wet = hours.slice(1, 13).find((hour) => hour.rain >= 50);
  const cities = useRef<HTMLElement>(null);
  const choose = (next: Place) => {
    weather.setPlace(next);
    search.reset();
    // In a narrow window the city list covers the forecast, so it closes once a city is picked.
    if (cities.current && getComputedStyle(cities.current).position === "absolute") setList(false);
  };

  return (
    <div className="app-ref wx @container" data-sky={skyTheme(weather.all[place.id])}>
      <div data-drag-region className="wx-toolbar">
        <IconButton label={list ? "Hide city list" : "Show city list"} aria-pressed={list} onClick={() => setList(!list)}><PanelLeft aria-hidden="true" /></IconButton>
        <form role="search" className="ex-search wx-search" onSubmit={(event) => { event.preventDefault(); search.search(); }}>
          <Search aria-hidden="true" />
          <input aria-label="Search for a city" placeholder="Search for a city" value={search.query} onChange={(event) => event.target.value ? search.setQuery(event.target.value) : search.reset()} onKeyDown={(event) => { if (event.key === "Escape") search.reset(); }} />
          {search.query && <button type="button" aria-label="Clear search" onClick={search.reset}><X aria-hidden="true" /></button>}
          {search.status !== "idle" && (
            <div className="wx-found">
              {search.message ? <p role="status">{search.message}</p> : (
                <ul>{search.results.map((item) => <li key={item.id}><button type="button" onClick={() => choose(item)}><b>{item.name}</b><small>{placeRegion(item)}</small></button></li>)}</ul>
              )}
            </div>
          )}
        </form>
        <IconButton label="Show in Maps" onClick={() => openApp("maps", placePayload(place))}><MapIcon aria-hidden="true" /></IconButton>
        <button type="button" className="ex-icon wx-unit" aria-label={weather.celsius ? "Show Fahrenheit" : "Show Celsius"} title={weather.celsius ? "Show Fahrenheit" : "Show Celsius"} onClick={() => weather.setCelsius(!weather.celsius)}>{weather.unit}</button>
        <IconButton label="Refresh" onClick={weather.refresh}><RotateCw aria-hidden="true" className={cx(weather.loading && "animate-spin")} /></IconButton>
      </div>
      <div className="wx-body">
        {list && (
          <aside ref={cities} className="wx-list" aria-label="My cities">
            {weather.places.map((item) => {
              const entry = weather.all[item.id];
              const there = entry?.forecast;
              return (
                <div key={item.id} className="wx-city" data-sky={skyTheme(entry)} data-active={item.id === place.id || undefined}>
                  <button type="button" aria-pressed={item.id === place.id} onClick={() => choose(item)}>
                    <span><b>{item.id === homePlace.id ? "Home" : item.name}</b><small>{item.id === homePlace.id ? item.name : there ? clockText(there.current.time, true) : placeRegion(item)}</small><small>{there ? conditionText(there.current.weather_code) : ""}</small></span>
                    <span><b className="wx-city-temp">{there ? degrees(there.current.temperature_2m) : "--"}</b>{there && <small>H:{degrees(there.daily.temperature_2m_max[0])} L:{degrees(there.daily.temperature_2m_min[0])}</small>}</span>
                  </button>
                  {weather.places.length > 1 && <button type="button" className="wx-city-remove" aria-label={`Remove ${item.name}`} title="Remove" onClick={() => weather.remove(item)}><X aria-hidden="true" /></button>}
                </div>
              );
            })}
          </aside>
        )}
        <div className="wx-main">
          <header className="wx-now">
            <h2>{place.name}</h2>
            <p className="wx-temp">{now ? degrees(now.temperature_2m) : "--"}</p>
            {now && today ? <>
              <p className="wx-cond">{conditionText(now.weather_code)}</p>
              <p className="wx-cond">H:{degrees(today.high)} L:{degrees(today.low)}</p>
            </> : <p role="status" className="wx-cond">{weather.failed ? "The forecast is unavailable. Try Refresh." : "Loading forecast…"}</p>}
            {!weather.isSaved && <button type="button" className="wx-add" onClick={weather.save}><Plus aria-hidden="true" />Add to My Cities</button>}
          </header>
          {forecast && now && today && <>
            <section className="wx-card" aria-label="Hourly forecast">
              <p className="wx-summary">{wet ? `Rain is likely around ${wet.label}.` : `${conditionText(now.weather_code)} right now.`} Today&apos;s high is {degrees(today.high)}.</p>
              <ul className="wx-hours">
                {hours.map((hour) => (
                  <li key={hour.time}>
                    <span>{hour.label}</span>
                    <SkyIcon code={hour.code} day={hour.day} />
                    <small>{hour.rain >= 20 ? `${hour.rain}%` : ""}</small>
                    <b>{degrees(hour.temperature)}</b>
                  </li>
                ))}
              </ul>
            </section>
            <section className="wx-card" aria-label="10-day forecast">
              <h3><Sun aria-hidden="true" />{days.length}-Day Forecast</h3>
              <ul className="wx-days">
                {days.map((day) => (
                  <li key={day.date}>
                    <b>{day.label}</b>
                    <span className="wx-day-sky"><SkyIcon code={day.code} />{day.rain >= 20 && <small>{day.rain}%</small>}</span>
                    <span className="wx-low">{degrees(day.low)}</span>
                    <span className="wx-range" aria-hidden="true">
                      <span style={{
                        left: `${(day.low - coldest) / Math.max(1, hottest - coldest) * 100}%`,
                        right: `${(hottest - day.high) / Math.max(1, hottest - coldest) * 100}%`,
                        background: `linear-gradient(90deg, ${warmth(day.low)}, ${warmth(day.high)})`,
                      }} />
                    </span>
                    <span>{degrees(day.high)}</span>
                  </li>
                ))}
              </ul>
            </section>
            <div className="wx-tiles">
              <WeatherTile icon={<Thermometer aria-hidden="true" />} title="Feels Like" value={degrees(now.apparent_temperature)} note={Math.abs(now.apparent_temperature - now.temperature_2m) < 1.5 ? "Similar to the actual temperature." : now.apparent_temperature > now.temperature_2m ? "Humidity makes it feel warmer." : "Wind makes it feel cooler."} />
              <WeatherTile icon={<Sun aria-hidden="true" />} title="UV Index" value={Math.round(today.uv)} note={`${uvText(today.uv)} at its peak today.`} />
              <WeatherTile icon={<Wind aria-hidden="true" />} title="Wind" value={windText(now.wind_speed_10m, weather.celsius)} note={`From the ${compass(now.wind_direction_10m)}.`} />
              <WeatherTile icon={<Sunrise aria-hidden="true" />} title="Sunrise" value={clockText(today.sunrise, true)} note={`Sunset: ${clockText(today.sunset, true)}`} />
              <WeatherTile icon={<Umbrella aria-hidden="true" />} title="Precipitation" value={weather.celsius ? `${now.precipitation} mm` : `${(now.precipitation / 25.4).toFixed(2)} in`} note={`${today.rain}% chance of rain today.`} />
              <WeatherTile icon={<Droplets aria-hidden="true" />} title="Humidity" value={`${now.relative_humidity_2m}%`} note={`The dew point is ${degrees(now.temperature_2m - (100 - now.relative_humidity_2m) / 5)} right now.`} />
              <WeatherTile icon={<Gauge aria-hidden="true" />} title="Pressure" value={`${Math.round(now.pressure_msl)} hPa`} note="At sea level." />
              <WeatherTile icon={<Eye aria-hidden="true" />} title="Tomorrow" value={days[1] ? `${degrees(days[1].high)} / ${degrees(days[1].low)}` : "--"} note={days[1] ? `${conditionText(days[1].code)}. ${days[1].rain}% chance of rain.` : undefined} />
            </div>
          </>}
          <p className="wx-credit">
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Weather data by Open-Meteo</a>
            {forecast && <span> · Updated {timeText(forecast.at)}{weather.failed ? " (refresh failed)" : ""}</span>}
          </p>
        </div>
      </div>
    </div>
  );
}

/* --- Stocks ---------------------------------------------------------------- */

function Spark({ quote }: { quote: Quote }) {
  return (
    <svg aria-hidden="true" viewBox="0 -6 100 112" preserveAspectRatio="none" className="sk-spark" data-up={quote.up}>
      <polyline points={chartShape([...quote.values]).line} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function StockChart({ quote, range, today }: { quote: Quote; range: StockRange; today: string }) {
  const gradient = useId();
  const [scrub, setScrub] = useState<number | null>(null);
  const values = stockSeries(quote.symbol, range);
  const shape = chartShape(values);
  const last = values.length - 1;
  const up = values[last] >= values[0];
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setScrub(Math.min(last, Math.max(0, Math.round((event.clientX - box.left) / box.width * last))));
  };
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    setScrub(Math.min(last, Math.max(0, (scrub ?? last) + (event.key === "ArrowLeft" ? -1 : 1))));
  };
  const labels = [0, 1, 2, 3].map((part) => Math.round(last * part / 3));

  return (
    <div className="sk-chart" data-up={up}>
      <div
        className="sk-plot"
        role="img"
        tabIndex={0}
        aria-label={`${quote.symbol} over ${stockRanges.find((item) => item.id === range)?.label}, sample data. From ${price(values[0])} to ${price(values[last])}, low ${price(shape.min)}, high ${price(shape.max)}. Use the arrow keys to read values.`}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setScrub(null)}
        onBlur={() => setScrub(null)}
        onKeyDown={keys}
      >
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs><linearGradient id={gradient} x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".34" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
          {shape.ticks.map((tick) => <line key={tick} className="sk-grid" x1="0" x2="100" y1={shape.y(tick)} y2={shape.y(tick)} vectorEffect="non-scaling-stroke" />)}
          <polygon points={`0,100 ${shape.line} 100,100`} fill={`url(#${gradient})`} />
          <polyline points={shape.line} vectorEffect="non-scaling-stroke" />
        </svg>
        {scrub !== null && <>
          <span className="sk-cross" style={{ left: `${shape.x(scrub)}%` }} />
          <span className="sk-dot" style={{ left: `${shape.x(scrub)}%`, top: `${shape.y(values[scrub])}%` }} />
          <output className="sk-tip" style={{ left: `clamp(48px, ${shape.x(scrub)}%, calc(100% - 48px))` }}>
            <b>{price(values[scrub])}</b>
            {today && <span>{seriesDate(today, last - scrub, true)}</span>}
          </output>
        </>}
      </div>
      <div className="sk-yaxis" aria-hidden="true">
        {shape.ticks.map((tick) => <span key={tick} style={{ top: `${shape.y(tick)}%` }}>{Number.isInteger(tick) ? tick : tick.toFixed(1)}</span>)}
      </div>
      <div className="sk-xaxis" aria-hidden="true">
        {today && labels.map((index) => <span key={index}>{seriesDate(today, last - index)}</span>)}
      </div>
    </div>
  );
}

export function Stocks() {
  const list = useWatchlist();
  const today = useTodayKey();
  const [selection, setSelection] = useState("");
  const [range, setRange] = useState<StockRange>("1Y");
  const [query, setQuery] = useState("");
  const quote = quoteOf(selection) ?? (list.watchlist[0] ? quoteOf(list.watchlist[0]) : null);
  const watched = quote ? list.watchlist.includes(quote.symbol) : false;
  const wanted = query.trim().toLowerCase();
  const found = wanted ? allSymbols.map((symbol) => quoteOf(symbol)).filter((item): item is Quote => !!item && (item.symbol.toLowerCase().includes(wanted) || item.name.toLowerCase().includes(wanted))) : [];
  const series = quote ? stockSeries(quote.symbol, range) : [];
  const moved = series.length ? series[series.length - 1] - series[0] : 0;

  return (
    <div className="app-ref sk-root @container">
      <div className="sk">
        <aside className="sk-side" aria-label="Watchlist">
          <div data-drag-region className="sk-side-top" />
          <form role="search" className="ex-search sk-search" onSubmit={(event) => {
            event.preventDefault();
            if (found[0]) { setSelection(found[0].symbol); setQuery(""); }
          }}>
            <Search aria-hidden="true" />
            <input aria-label="Search symbols" placeholder="Search" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setQuery(""); }} />
            {query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")}><X aria-hidden="true" /></button>}
          </form>
          {wanted ? (
            <ul className="sk-list">
              {found.map((item) => {
                const listed = list.watchlist.includes(item.symbol);
                return (
                  <li key={item.symbol} className="sk-found">
                    <button type="button" onClick={() => { setSelection(item.symbol); setQuery(""); }}><b>{item.symbol}</b><small>{item.name}</small></button>
                    <button type="button" className="sk-add" disabled={listed} aria-label={listed ? `${item.symbol} is in the watchlist` : `Add ${item.symbol} to the watchlist`} title={listed ? "In watchlist" : "Add to watchlist"} onClick={() => list.add(item.symbol)}>
                      {listed ? "Added" : <Plus aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
              {!found.length && <li className="sk-none">No symbols match “{query.trim()}”.</li>}
            </ul>
          ) : (
            <>
              <p className="sk-date"><b>{today ? new Date(`${today}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" }) : "Stocks"}</b><span>Sample data</span></p>
              <ul className="sk-list">
                {list.quotes.map((item) => (
                  <li key={item.symbol}>
                    <button type="button" className="sk-row" aria-pressed={item.symbol === quote?.symbol} onClick={() => setSelection(item.symbol)}>
                      <span className="min-w-0 flex-1"><b>{item.symbol}</b><small>{item.name}</small></span>
                      <Spark quote={item} />
                      <span className="sk-figures"><b>{price(item.last)}</b><span className="sk-badge" data-up={item.up}>{signed(item.percent, "%")}</span></span>
                    </button>
                  </li>
                ))}
                {!list.quotes.length && <li className="sk-none">Your watchlist is empty. Search for a symbol to add one, or <button type="button" onClick={list.restore}>restore the defaults</button>.</li>}
              </ul>
            </>
          )}
        </aside>
        <div className="sk-main">
          <div data-drag-region className="sk-head">
            {quote && <>
              <h2>{quote.symbol}<span>{quote.name}</span></h2>
              <button type="button" className="sk-watch" onClick={() => watched ? list.remove(quote.symbol) : list.add(quote.symbol)}>
                {watched ? <><Minus aria-hidden="true" />Remove</> : <><Plus aria-hidden="true" />Add to Watchlist</>}
              </button>
            </>}
          </div>
          {quote ? (
            <div className="sk-detail">
              <p className="sk-price">
                <b>{price(quote.last)}</b>
                <span data-up={quote.up}>{signed(quote.change)} ({signed(quote.percent, "%")})</span>
                <small>Sample data · USD</small>
              </p>
              <div role="group" aria-label="Chart range" className="sk-ranges">
                {stockRanges.map((item) => <button type="button" key={item.id} aria-pressed={item.id === range} title={item.label} onClick={() => setRange(item.id)}>{item.id}</button>)}
                <span data-up={moved >= 0}>{signed(moved)} over this period</span>
              </div>
              <StockChart key={`${quote.symbol} ${range}`} quote={quote} range={range} today={today} />
              <dl className="sk-stats">
                <div><dt>Previous</dt><dd>{price(quote.previous)}</dd></div>
                <div><dt>High</dt><dd>{price(Math.max(...series))}</dd></div>
                <div><dt>Low</dt><dd>{price(Math.min(...series))}</dd></div>
                <div><dt>Average</dt><dd>{price(series.reduce((sum, value) => sum + value, 0) / series.length)}</dd></div>
                <div><dt>52W High</dt><dd>{price(quote.yearHigh)}</dd></div>
                <div><dt>52W Low</dt><dd>{price(quote.yearLow)}</dd></div>
              </dl>
              <p className="sk-disclaimer">These prices are made up for this site. They are not live quotes and not financial advice.</p>
            </div>
          ) : <p className="sk-empty">Add a symbol to your watchlist to see its chart.</p>}
        </div>
      </div>
    </div>
  );
}
