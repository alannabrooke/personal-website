"use client";

/**
 * The Windows programs of the Explore group: Internet Explorer, Atlas, Weather
 * and Stock Ticker. They share all their data and logic with the Mac apps
 * through ../library/explore-data. Styles: src/styles/win98/explore.css.
 */

import "@/styles/win98/explore.css";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import { useWindowTitle } from "@/components/desktop/windowTitles";
import { githubLink, linkedinLink, profile } from "@/data/content";
import {
  addressPage, chartShape, clockText, comingDays, comingHours, compass, conditionText, externalHref, frameSandbox, homePage, isInternal,
  linkedPage, mapLayers, pageAddress, pageName, placeLatitude, placeLongitude, placeName, placePayload, placeRegion, price, projectPage, projectSite, projects, quoteOf,
  seriesDate, signed, skyOf, stockRanges, stockSeries, timeText, useAtlas, useBrowser, useBrowserShelf, usePlaceSearch, useTodayKey, useWatchlist,
  useFrameCheck, useWeather, useWikipedia, uvText, windText, youtubeId,
  type FrameState, type Page, type Place, type PlaceSearch, type Quote, type StockRange, type WikiState,
} from "../library/explore-data";
import { useLibraryStorage } from "../library/storage";
import { embedSandbox } from "../library/shared";
import {
  WIN_SEP, WinApp, WinButton, WinCheck, WinDetails, WinDialog, WinGlyph, WinGroup, WinMenuBar, WinStatus, WinStatusField, WinTabs, WinTool,
  WinToolSep, WinToolbar, useExitItem, useHelpMenu, type WinMenu,
} from "./kit";

/* --- Internet Explorer ------------------------------------------------------ */

type Nav = {
  go: (page: Page) => void;
  /** Shows a link's address in the status bar while the pointer is over it. */
  hint: (text: string) => void;
};

/** A blue underlined link to a page inside the browser. */
function PageLink({ to, nav, children }: { to: Page; nav: Nav; children: ReactNode }) {
  const address = pageAddress(to);
  const show = () => nav.hint(address);
  const hide = () => nav.hint("");
  return <button type="button" className="ie-link" onClick={() => nav.go(to)} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>{children}</button>;
}

/** A link that leaves the site in a new browser tab. */
function OutLink({ href, nav, children }: { href: string; nav: Nav; children: ReactNode }) {
  const show = () => nav.hint(`${href} (opens in a new window)`);
  const hide = () => nav.hint("");
  return <a className="ie-link" href={href} target="_blank" rel="noopener noreferrer" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>{children}</a>;
}

// The visitor counter goes up once each time the site is loaded and the browser is opened.
let counted = false;

function useVisitCount() {
  const [visits, setVisits] = useLibraryStorage("home-page-visits", 0);
  useEffect(() => {
    if (counted) return;
    counted = true;
    setVisits((count) => count + 1);
  }, [setVisits]);
  return visits;
}

function HomePage({ nav, visits, onGuestbook }: { nav: Nav; visits: number; onGuestbook: () => void }) {
  const [query, setQuery] = useState("");
  return (
    <div className="ie-doc ie-home">
      <h1>Alanna&apos;s Home Page</h1>
      <p className="ie-welcome"><span aria-hidden="true">* * *</span> Welcome to my corner of the World Wide Web! <span aria-hidden="true">* * *</span></p>
      <hr />
      <p>
        Hi! I am <b>{profile.name}</b>, a {profile.title.toLowerCase()} in {profile.location}. {profile.tagline} Pull up a chair, have a look around, and
        do not forget to <button type="button" className="ie-link" onClick={onGuestbook}>sign my guestbook</button>.
      </p>
      <h2>My Projects</h2>
      <ul>
        {projects.map((project) => (
          <li key={project.id}><PageLink to={projectPage(project)} nav={nav}>{project.name}</PageLink> ({project.year}) - {project.role}</li>
        ))}
      </ul>
      <h2>Cool Links</h2>
      <ul>
        <li><OutLink href={githubLink.href} nav={nav}>My GitHub</OutLink> - where the code lives</li>
        <li><OutLink href={linkedinLink.href} nav={nav}>My LinkedIn</OutLink> - the grown-up version of this page</li>
        <li><PageLink to={{ kind: "favorites" }} nav={nav}>My favorite places on the Web</PageLink></li>
      </ul>
      <h2>Search the Web</h2>
      <form className="ie-search" onSubmit={(event) => {
        event.preventDefault();
        if (query.trim()) nav.go({ kind: "search", query: query.trim() });
      }}>
        <label htmlFor="ie-home-search">Look something up in Wikipedia:</label>
        <input id="ie-home-search" value={query} onChange={(event) => setQuery(event.target.value)} />
        <WinButton type="submit" disabled={!query.trim()}>Search</WinButton>
      </form>
      <hr />
      <p className="ie-construction"><span>This page is always under construction</span></p>
      <p className="ie-small">
        This browser has dropped by <span className="ie-counter" aria-label={`${visits}`}>{String(visits).padStart(6, "0")}</span> times.
      </p>
      <p className="ie-small">Best viewed at 800 x 600 in 256 colors.</p>
    </div>
  );
}

function ProjectDoc({ id, nav }: { id: string; nav: Nav }) {
  const index = projects.findIndex((project) => project.id === id);
  const project = projects[index];
  if (!project) return <div className="ie-doc"><h1>Page not found</h1><p><PageLink to={homePage} nav={nav}>Back to the home page</PageLink></p></div>;
  const previous = projects[index - 1], next = projects[index + 1];
  const site = projectSite(project);
  return (
    <div className="ie-doc">
      <p className="ie-small"><PageLink to={homePage} nav={nav}>Alanna&apos;s Home Page</PageLink> &gt; My Projects &gt; {project.name}</p>
      <h1 className="ie-project-title"><span aria-hidden="true" style={{ background: project.color }} />{project.name}</h1>
      <hr />
      <table className="ie-table">
        <tbody>
          <tr><th scope="row">Role</th><td>{project.role}</td></tr>
          <tr><th scope="row">Year</th><td>{project.year}</td></tr>
          <tr><th scope="row">Made with</th><td>{project.tags.join(", ")}</td></tr>
          <tr><th scope="row">Web site</th><td>{site ? <PageLink to={site} nav={nav}>{project.href}</PageLink> : project.href ? <OutLink href={project.href} nav={nav}>{project.href}</OutLink> : "Not on the Web yet"}</td></tr>
        </tbody>
      </table>
      <p>{project.description}</p>
      {site ? <p><b><PageLink to={site} nav={nav}>Visit the {project.name} Web site</PageLink></b> (or <OutLink href={project.href ?? ""} nav={nav}>open it in a new window</OutLink>)</p>
        : project.href && <p><b><OutLink href={project.href} nav={nav}>Open the {project.name} Web site</OutLink></b> (in a new window)</p>}
      <hr />
      <p className="ie-pager">
        [ {previous ? <PageLink to={projectPage(previous)} nav={nav}>&lt;&lt; {previous.name}</PageLink> : <span>&lt;&lt; Previous</span>}
        {" | "}<PageLink to={homePage} nav={nav}>Home</PageLink>{" | "}
        {next ? <PageLink to={projectPage(next)} nav={nav}>{next.name} &gt;&gt;</PageLink> : <span>Next &gt;&gt;</span>} ]
      </p>
    </div>
  );
}

function FavoritesDoc({ nav, shelf }: { nav: Nav; shelf: ReturnType<typeof useBrowserShelf> }) {
  return (
    <div className="ie-doc">
      <h1>My Favorite Places</h1>
      <hr />
      {shelf.favorites.length ? (
        <ul>
          {shelf.favorites.map((favorite) => <li key={favorite.address}><PageLink to={addressPage(favorite.address)} nav={nav}>{favorite.title}</PageLink><br /><span className="ie-small">{favorite.address}</span></li>)}
        </ul>
      ) : <p>There is nothing here yet. Open a page, then choose Add to Favorites from the Favorites menu.</p>}
      <p><PageLink to={homePage} nav={nav}>Back to the home page</PageLink></p>
    </div>
  );
}

/** The plain grey-on-white page Internet Explorer shows when it cannot show a page. */
function NoticeDoc({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="ie-doc ie-notice">
      <h1><WinGlyph name="info" size={32} />{title}</h1>
      {children}
      <hr />
      <p className="ie-small">Internet Explorer</p>
    </div>
  );
}

function WikiDoc({ page, wiki, nav }: { page: Extract<Page, { kind: "search" | "article" }>; wiki: WikiState; nav: Nav }) {
  if (wiki.status === "idle") return (
    <NoticeDoc title="Action canceled">
      <p>You stopped this page before it finished loading.</p>
      <ul><li>Click the Refresh button to try again.</li></ul>
    </NoticeDoc>
  );
  if (wiki.status === "loading") return <div className="ie-doc" role="status" aria-label="Opening page" />;
  if (wiki.status === "error") return (
    <NoticeDoc title="The page cannot be displayed">
      <p role="status">The page you are looking for is currently unavailable. Wikipedia did not respond, or you are not connected to the Internet.</p>
      <ul>
        <li>Click the Refresh button, or try again later.</li>
        <li>Open the page in a new window: <OutLink href={pageAddress(page)} nav={nav}>{pageAddress(page)}</OutLink></li>
      </ul>
    </NoticeDoc>
  );
  if (page.kind === "article") return (
    <div className="ie-doc">
      <p className="ie-small">From Wikipedia, the free encyclopedia</p>
      <h1>{page.title}</h1>
      {wiki.description && <p><i>{wiki.description}</i></p>}
      <hr />
      <p>{wiki.extract ?? "No summary is available."}</p>
      <p><OutLink href={pageAddress(page)} nav={nav}>Read the full article at Wikipedia</OutLink></p>
    </div>
  );
  return (
    <div className="ie-doc">
      <h1>Search Results</h1>
      <p>You searched Wikipedia for <b>{page.query}</b>.</p>
      <hr />
      {wiki.hits?.length ? (
        <ol>
          {wiki.hits.map((hit) => <li key={hit.id}><PageLink to={{ kind: "article", title: hit.title }} nav={nav}>{hit.title}</PageLink><br /><span className="ie-small">{hit.snippet}</span></li>)}
        </ol>
      ) : <p>No pages matched your search. Check the spelling, or try different words.</p>}
    </div>
  );
}

function WebDoc({ url, frame, nav, onLoad }: { url: string; frame: FrameState; nav: Nav; onLoad: () => void }) {
  const video = youtubeId(url);
  const host = pageName({ kind: "web", url });
  if (video) return <iframe title="YouTube player" className="ie-frame" src={`https://www.youtube-nocookie.com/embed/${video}`} allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />;
  if (frame.status === "frame") return <iframe title={host} className="ie-frame" src={frame.src} sandbox={frameSandbox} referrerPolicy="no-referrer" onLoad={onLoad} />;
  if (frame.status === "idle") return (
    <NoticeDoc title="Action canceled">
      <p>You stopped this page before it finished loading.</p>
      <ul><li>Click the Refresh button to try again.</li></ul>
    </NoticeDoc>
  );
  if (frame.status === "checking") return <div className="ie-doc" role="status" aria-label="Opening page" />;
  if (frame.reason === "unreachable") return (
    <NoticeDoc title="The page cannot be displayed">
      <p><b>{host}</b> did not respond. The address may be wrong, or the site may be having problems.</p>
      <ul>
        <li>Check the address, then click the Refresh button.</li>
        <li>Try it in a new window: <OutLink href={url} nav={nav}>{url}</OutLink></li>
      </ul>
    </NoticeDoc>
  );
  return (
    <NoticeDoc title="This page opens in a new window">
      <p><b>{host}</b> does not allow itself to be shown inside another page, so Internet Explorer cannot display it here.</p>
      <ul><li>Open it in a new window: <OutLink href={url} nav={nav}>{url}</OutLink></li></ul>
    </NoticeDoc>
  );
}

/** The spinning "e" at the end of the menu bar. */
function Throbber({ busy }: { busy: boolean }) {
  return (
    <span className="ie-throbber" data-busy={busy || undefined} aria-hidden="true">
      <svg viewBox="0 0 22 22" width="22" height="22">
        <text x="11" y="17" textAnchor="middle" fontFamily="Arial Black, Arial, sans-serif" fontWeight="900" fontSize="18" fill="#1c5fd0">e</text>
        <ellipse className="ie-orbit" cx="11" cy="11" rx="10" ry="4" fill="none" stroke="#f0a800" strokeWidth="1.6" transform="rotate(-24 11 11)" />
      </svg>
    </span>
  );
}

const iePrefs = { buttons: true, addressBar: true, statusBar: true, text: "medium" as "smaller" | "medium" | "larger" };
type ExplorerBar = "search" | "favorites" | "history";

export function InternetExplorer({ payload }: { payload?: string }) {
  const { openApp } = useDesktopActions();
  const browser = useBrowser(linkedPage(payload));
  const shelf = useBrowserShelf();
  const visits = useVisitCount();
  const [prefs, setPrefs] = useLibraryStorage("internet-explorer", iePrefs);
  const [bar, setBar] = useState<ExplorerBar | null>(null);
  const [input, setInput] = useState<string | null>(null);
  const [stopped, setStopped] = useState("");
  const [hover, setHover] = useState("");
  const [dialog, setDialog] = useState<"open" | "add" | "organize" | "delete" | null>(null);
  const [draft, setDraft] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [barQuery, setBarQuery] = useState("");
  const addressField = useRef<HTMLInputElement>(null);
  const doc = useRef<HTMLDivElement>(null);

  const { page } = browser;
  const halted = stopped === browser.loadKey;
  const wiki = useWikipedia(page, browser.loadKey, !halted);
  const frame = useFrameCheck(page, browser.loadKey, !halted);
  // The load a framed site has finished, so the throbber keeps turning until the site appears.
  const [arrived, setArrived] = useState("");
  const loading = wiki.status === "loading" || frame.status === "checking" || (frame.status === "frame" && arrived !== browser.loadKey);
  const address = pageAddress(page);
  const outside = externalHref(page);
  const title = page.kind === "home" ? "Alanna's Home Page" : page.kind === "article" ? `${page.title} - Wikipedia` : page.kind === "search" ? `Search results for ${page.query}` : page.kind === "favorites" ? "My Favorite Places" : pageName(page);
  useWindowTitle("safari", `${title} - Microsoft Internet Explorer`);

  const leave = (action: () => void) => () => {
    setInput(null);
    setHover("");
    action();
  };
  const go = (next: Page) => leave(() => browser.go(next))();
  const nav: Nav = { go, hint: setHover };
  const toggleBar = (which: ExplorerBar) => setBar(bar === which ? null : which);
  const picking = shelf.favorites.find((favorite) => favorite.address === picked);
  const keys = (event: KeyboardEvent) => {
    if (!event.altKey) return;
    const action = event.key === "ArrowLeft" ? browser.back : event.key === "ArrowRight" ? browser.forward : event.key === "Home" ? () => browser.go(homePage) : event.code === "KeyD" ? () => addressField.current?.select() : null;
    if (!action) return;
    event.preventDefault();
    leave(action)();
  };

  const exit = useExitItem("safari", "&Close");
  const help = useHelpMenu("Internet Explorer");
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&Open…", action: () => { setDraft(""); setDialog("open"); } },
        { label: "Open in &New Window", disabled: !outside, action: () => { if (outside) window.open(outside, "_blank", "noopener,noreferrer"); } },
        WIN_SEP,
        { label: "Send &Mail to Alanna", action: () => openApp("mail") },
        WIN_SEP,
        exit,
      ],
    },
    {
      label: "&Edit",
      items: [
        { label: "&Copy Address", action: () => { void navigator.clipboard?.writeText(outside ?? address); } },
        {
          label: "Select &All",
          action: () => {
            const selection = window.getSelection();
            if (!selection || !doc.current) return;
            selection.removeAllRanges();
            const range = document.createRange();
            range.selectNodeContents(doc.current);
            selection.addRange(range);
          },
        },
      ],
    },
    {
      label: "&View",
      items: [
        { label: "&Standard Buttons", checked: prefs.buttons, action: () => setPrefs({ ...prefs, buttons: !prefs.buttons }) },
        { label: "&Address Bar", checked: prefs.addressBar, action: () => setPrefs({ ...prefs, addressBar: !prefs.addressBar }) },
        { label: "Stat&us Bar", checked: prefs.statusBar, action: () => setPrefs({ ...prefs, statusBar: !prefs.statusBar }) },
        WIN_SEP,
        { label: "Searc&h Bar", checked: bar === "search", action: () => toggleBar("search") },
        { label: "&Favorites Bar", checked: bar === "favorites", action: () => toggleBar("favorites") },
        { label: "H&istory Bar", checked: bar === "history", action: () => toggleBar("history") },
        WIN_SEP,
        { label: "Text: &Larger", radio: true, checked: prefs.text === "larger", action: () => setPrefs({ ...prefs, text: "larger" }) },
        { label: "Text: &Medium", radio: true, checked: prefs.text === "medium", action: () => setPrefs({ ...prefs, text: "medium" }) },
        { label: "Text: Small&er", radio: true, checked: prefs.text === "smaller", action: () => setPrefs({ ...prefs, text: "smaller" }) },
        WIN_SEP,
        { label: "&Back", hint: "Alt+Left", disabled: !browser.canBack, action: leave(browser.back) },
        { label: "For&ward", hint: "Alt+Right", disabled: !browser.canForward, action: leave(browser.forward) },
        { label: "H&ome Page", hint: "Alt+Home", action: () => go(homePage) },
        WIN_SEP,
        { label: "Sto&p", disabled: !loading, action: () => setStopped(browser.loadKey) },
        { label: "&Refresh", action: leave(browser.reload) },
      ],
    },
    {
      label: "F&avorites",
      items: [
        { label: "&Add to Favorites…", action: () => { setDraft(pageName(page, "Alanna's Home Page")); setDialog("add"); } },
        { label: "&Organize Favorites…", action: () => { setPicked(null); setDialog("organize"); } },
        WIN_SEP,
        ...projects.map((project) => ({ label: project.name, action: () => go(projectPage(project)) })),
        ...(shelf.favorites.length ? [WIN_SEP] : []),
        ...shelf.favorites.slice(0, 12).map((favorite) => ({ label: favorite.title, action: () => go(addressPage(favorite.address)) })),
      ],
    },
    help,
  ];

  const barTitle = bar === "search" ? "Search" : bar === "favorites" ? "Favorites" : "History";
  const barRow = (key: string, target: Page, text: string, icon: "document" | "globe" | "folder" = "document") => (
    <li key={key}>
      <button type="button" className="ie-bar-row" aria-current={pageAddress(target) === address || undefined} title={pageAddress(target)} onClick={() => go(target)}>
        <WinGlyph name={icon} />
        <span>{text}</span>
      </button>
    </li>
  );

  return (
    <div className="ie" data-text={prefs.text} onKeyDown={keys}>
      <WinApp
        className="ie-body"
        face
        toolbar={<>
          <div className="ie-menu-row">
            <WinMenuBar menus={menus} />
            <Throbber busy={loading} />
          </div>
          {prefs.buttons && (
            <WinToolbar label="Standard buttons" className="ie-buttons">
              <WinTool text icon="back" label="Back" disabled={!browser.canBack} onClick={leave(browser.back)} />
              <WinTool text icon="forward" label="Forward" disabled={!browser.canForward} onClick={leave(browser.forward)} />
              <WinTool text icon="stop" label="Stop" disabled={!loading} onClick={() => setStopped(browser.loadKey)} />
              <WinTool text icon="refresh" label="Refresh" onClick={leave(browser.reload)} />
              <WinTool text icon="home" label="Home" onClick={() => go(homePage)} />
              <WinToolSep />
              <WinTool text icon="search" label="Search" pressed={bar === "search"} onClick={() => toggleBar("search")} />
              <WinTool text icon="favorites" label="Favorites" pressed={bar === "favorites"} onClick={() => toggleBar("favorites")} />
              <WinTool text icon="history" label="History" pressed={bar === "history"} onClick={() => toggleBar("history")} />
              <WinToolSep />
              <WinTool text icon="mail" label="Mail" onClick={() => openApp("mail")} />
            </WinToolbar>
          )}
          {prefs.addressBar && (
            <WinToolbar label="Address bar">
              <form className="win-address" onSubmit={(event) => {
                event.preventDefault();
                go(addressPage(input ?? address));
              }}>
                <label htmlFor="ie-address">A<u>d</u>dress</label>
                <span className="win-sunken">
                  <WinGlyph name={isInternal(page) ? "document" : "globe"} />
                  <input
                    id="ie-address"
                    aria-label="Address"
                    ref={addressField}
                    className="win-plain"
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    value={input ?? address}
                    onChange={(event) => setInput(event.target.value)}
                    onFocus={(event) => event.currentTarget.select()}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setInput(null);
                    }}
                  />
                </span>
                <WinButton type="submit" className="ie-go"><WinGlyph name="forward" />Go</WinButton>
              </form>
            </WinToolbar>
          )}
        </>}
        status={prefs.statusBar && (
          <WinStatus>
            <WinStatusField grow>
              <span className="ie-status"><WinGlyph name="document" />{hover || (loading ? `Opening page ${address}…` : halted ? "Stopped" : "Done")}</span>
            </WinStatusField>
            <WinStatusField width={96}><span className="ie-progress" data-busy={loading || undefined} /></WinStatusField>
            <WinStatusField width={138}>
              <span className="ie-status"><WinGlyph name={isInternal(page) ? "computer" : "globe"} />{isInternal(page) ? "Local intranet zone" : "Internet zone"}</span>
            </WinStatusField>
          </WinStatus>
        )}
      >
        {bar && (
          <aside className="ie-bar" aria-label={`${barTitle} bar`}>
            <header>
              <span>{barTitle}</span>
              <button type="button" aria-label={`Close ${barTitle} bar`} title="Close" onClick={() => setBar(null)}><WinGlyph name="close" size={8} /></button>
            </header>
            {bar === "search" && (
              <form className="ie-bar-search" onSubmit={(event) => {
                event.preventDefault();
                if (barQuery.trim()) go({ kind: "search", query: barQuery.trim() });
              }}>
                <label htmlFor="ie-bar-query">Find a Web page containing:</label>
                <input id="ie-bar-query" autoFocus value={barQuery} onChange={(event) => setBarQuery(event.target.value)} />
                <WinButton type="submit" disabled={!barQuery.trim()}>Search</WinButton>
                <p>Searches Wikipedia. The results open in the page on the right.</p>
              </form>
            )}
            {bar === "favorites" && <>
              <div className="ie-bar-tools">
                <WinTool side icon="plus" label="Add…" onClick={() => { setDraft(pageName(page, "Alanna's Home Page")); setDialog("add"); }} />
                <WinTool side icon="properties" label="Organize…" onClick={() => { setPicked(null); setDialog("organize"); }} />
              </div>
              <ul className="ie-bar-list">
                {barRow("home", homePage, "Alanna's Home Page")}
                <li className="ie-bar-folder"><WinGlyph name="open" /><span>My Projects</span></li>
                <li><ul>{projects.map((project) => barRow(project.id, projectPage(project), project.name))}</ul></li>
                {shelf.favorites.map((favorite) => barRow(favorite.address, addressPage(favorite.address), favorite.title, "globe"))}
              </ul>
            </>}
            {bar === "history" && <>
              <ul className="ie-bar-list">
                <li className="ie-bar-folder"><WinGlyph name="calendar" /><span>Recently visited</span></li>
                <li>
                  {shelf.history.length ? <ul>{shelf.history.map((visit) => barRow(visit.address, addressPage(visit.address), visit.title, "globe"))}</ul>
                    : <p className="ie-bar-note">Pages you visit will be listed here.</p>}
                </li>
              </ul>
              <div className="ie-bar-foot"><WinButton disabled={!shelf.history.length} onClick={shelf.clearHistory}>Clear History</WinButton></div>
            </>}
          </aside>
        )}
        <div className="win-sunken ie-view">
          <div ref={doc} className="ie-scroll" key={browser.loadKey} tabIndex={-1}>
            {page.kind === "home" ? <HomePage nav={nav} visits={visits} onGuestbook={() => openApp("mail")} />
              : page.kind === "favorites" ? <FavoritesDoc nav={nav} shelf={shelf} />
              : page.kind === "project" ? <ProjectDoc id={page.id} nav={nav} />
              : page.kind === "web" ? <WebDoc url={page.url} frame={frame} nav={nav} onLoad={() => setArrived(browser.loadKey)} />
              : <WikiDoc page={page} wiki={wiki} nav={nav} />}
          </div>
        </div>

        {dialog === "open" && (
          <WinDialog title="Open" width={360} onClose={() => setDialog(null)} buttons={<>
            <WinButton primary disabled={!draft.trim()} onClick={() => { setDialog(null); go(addressPage(draft)); }}>OK</WinButton>
            <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
          </>}>
          <form className="ie-form" onSubmit={(event) => {
            event.preventDefault();
            if (!draft.trim()) return;
            setDialog(null);
            go(addressPage(draft));
          }}>
            <p>Type the Internet address of a document, or some words to search for, and Internet Explorer will open it for you.</p>
            <label htmlFor="ie-open">Open:</label>
            <input id="ie-open" autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} />
          </form>
          </WinDialog>
        )}
        {dialog === "add" && (
          <WinDialog title="Add Favorite" icon="info" width={350} onClose={() => setDialog(null)} buttons={<>
            <WinButton primary onClick={() => { shelf.addFavorite(page, draft); setDialog(null); }}>OK</WinButton>
            <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
          </>}>
            <form className="ie-form" onSubmit={(event) => {
              event.preventDefault();
              shelf.addFavorite(page, draft);
              setDialog(null);
            }}>
              <p>Internet Explorer will add this page to your Favorites list.</p>
              <label htmlFor="ie-favorite-name">Name:</label>
              <input id="ie-favorite-name" autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} />
            </form>
          </WinDialog>
        )}
        {dialog === "organize" && (
          <WinDialog title="Organize Favorites" width={400} onClose={() => setDialog(null)} buttons={<>
            <WinButton disabled={!picking} onClick={() => picking && leave(() => { setDialog(null); browser.go(addressPage(picking.address)); })()}>Open</WinButton>
            <WinButton disabled={!picking} onClick={() => setDialog("delete")}>Delete…</WinButton>
            <WinButton onClick={shelf.restoreFavorites}>Defaults</WinButton>
            <WinButton primary onClick={() => setDialog(null)}>Close</WinButton>
          </>}>
            <div className="flex h-40">
              <WinDetails
                label="Favorites"
                rows={shelf.favorites}
                rowKey={(row) => row.address}
                selected={picked}
                onSelect={setPicked}
                onOpen={(key) => { setDialog(null); go(addressPage(key)); }}
                empty="You have no favorites. Choose Defaults to bring the starting ones back."
                columns={[
                  { id: "name", label: "Name", width: 150, cell: (row) => <span className="flex items-center gap-1"><WinGlyph name="globe" />{row.title}</span> },
                  { id: "address", label: "Address", cell: (row) => row.address },
                ]}
              />
            </div>
          </WinDialog>
        )}
        {dialog === "delete" && picking && (
          <WinDialog title="Confirm Delete" icon="question" width={330} onClose={() => setDialog("organize")} buttons={<>
            <WinButton primary autoFocus onClick={() => { shelf.removeFavorite(picking.address); setPicked(null); setDialog("organize"); }}>Yes</WinButton>
            <WinButton onClick={() => setDialog("organize")}>No</WinButton>
          </>}>
            Are you sure you want to delete &apos;{picking.title}&apos; from your Favorites?
          </WinDialog>
        )}
      </WinApp>
    </div>
  );
}

/* --- Atlas ------------------------------------------------------------------ */

const atlasPrefs = { toolbar: true, statusBar: true, finder: true };

export function Atlas({ payload }: { payload?: string }) {
  const { openApp } = useDesktopActions();
  const atlas = useAtlas(payload);
  const search = usePlaceSearch();
  const [prefs, setPrefs] = useLibraryStorage("atlas", atlasPrefs);
  const [confirm, setConfirm] = useState(false);
  const { place, view } = atlas;
  useWindowTitle("maps", `${place.name} - Atlas`);

  const openStreetMap = () => window.open(view.link, "_blank", "noopener,noreferrer");
  const pushpin = () => atlas.pinned ? setConfirm(true) : atlas.togglePin();
  const placeRow = (item: Place, found = false) => (
    <li key={item.id}>
      <button type="button" aria-current={item.id === place.id || undefined} title={placeName(item)} onClick={() => atlas.show(item, found)}>
        <WinGlyph name={found ? "globe" : "pin"} />
        <span>{found ? placeName(item) : item.name}</span>
      </button>
    </li>
  );

  const exit = useExitItem("maps");
  const help = useHelpMenu("Atlas");
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&Open in OpenStreetMap", action: openStreetMap },
        { label: "Show &Weather", action: () => openApp("weather", placePayload(place)) },
        WIN_SEP,
        exit,
      ],
    },
    { label: "&Edit", items: [{ label: "&Copy Coordinates", action: () => { void navigator.clipboard?.writeText(`${place.latitude}, ${place.longitude}`); } }] },
    {
      label: "&View",
      items: [
        { label: "&Toolbar", checked: prefs.toolbar, action: () => setPrefs({ ...prefs, toolbar: !prefs.toolbar }) },
        { label: "&Status Bar", checked: prefs.statusBar, action: () => setPrefs({ ...prefs, statusBar: !prefs.statusBar }) },
        { label: "&Find Pane", checked: prefs.finder, action: () => setPrefs({ ...prefs, finder: !prefs.finder }) },
        WIN_SEP,
        { label: "Zoom &In", disabled: !atlas.canZoomIn, action: atlas.zoomIn },
        { label: "Zoom &Out", disabled: !atlas.canZoomOut, action: atlas.zoomOut },
        WIN_SEP,
        ...mapLayers.map((layer) => ({ label: `${layer.label} Map`, radio: true, checked: atlas.layer === layer.id, action: () => atlas.setLayer(layer.id) })),
      ],
    },
    {
      label: "&Places",
      items: [
        { label: atlas.pinned ? "&Remove Pushpin…" : "&Add Pushpin", action: pushpin },
        WIN_SEP,
        ...atlas.pins.map((item) => ({ label: item.name, radio: true, checked: item.id === place.id, action: () => atlas.show(item) })),
        ...(atlas.recents.length ? [WIN_SEP, ...atlas.recents.map((item) => ({ label: placeName(item), action: () => atlas.show(item) })), WIN_SEP, { label: "&Clear Recent Places", action: atlas.clearRecents }] : []),
      ],
    },
    help,
  ];

  return (
    <WinApp
      menus={menus}
      face
      className="atlas"
      toolbar={prefs.toolbar && (
        <WinToolbar label="Atlas tools">
          <WinTool text icon="search" label="Find" pressed={prefs.finder} onClick={() => setPrefs({ ...prefs, finder: !prefs.finder })} />
          <WinToolSep />
          <WinTool text icon="zoomIn" label="Zoom In" disabled={!atlas.canZoomIn} onClick={atlas.zoomIn} />
          <WinTool text icon="zoomOut" label="Zoom Out" disabled={!atlas.canZoomOut} onClick={atlas.zoomOut} />
          <WinToolSep />
          <WinTool text icon="pin" label="Pushpin" pressed={atlas.pinned} onClick={pushpin} />
          <WinTool text icon={<PixelSky sky="partly" size={20} />} label="Weather" onClick={() => openApp("weather", placePayload(place))} />
          <WinToolSep />
          <label className="atlas-style">
            Map style:
            <select value={atlas.layer} onChange={(event) => atlas.setLayer(event.target.value as typeof atlas.layer)}>
              {mapLayers.map((layer) => <option key={layer.id} value={layer.id}>{layer.label}</option>)}
            </select>
          </label>
        </WinToolbar>
      )}
      status={prefs.statusBar && (
        <WinStatus>
          <WinStatusField grow>{search.message || `Map of ${placeName(place)}`}</WinStatusField>
          <WinStatusField width={172}>{placeLatitude(place)}, {placeLongitude(place)}</WinStatusField>
          <WinStatusField width={150}>Zoom {atlas.zoom}: {view.width} across</WinStatusField>
        </WinStatus>
      )}
    >
      {prefs.finder && (
        <aside className="atlas-find" aria-label="Find a place">
          <h2>Find a place</h2>
          <form onSubmit={(event) => { event.preventDefault(); search.search(); }}>
            <label htmlFor="atlas-query">Type a city name:</label>
            <div>
              <input id="atlas-query" value={search.query} onChange={(event) => event.target.value ? search.setQuery(event.target.value) : search.reset()} />
              <WinButton type="submit" primary disabled={!search.ready || search.status === "pending"}>Find</WinButton>
            </div>
          </form>
          <h3 id="atlas-found">Places found:</h3>
          <ul className="win-sunken atlas-list" aria-labelledby="atlas-found">
            {search.results.map((item) => placeRow(item, true))}
            {!search.results.length && <li className="atlas-none" role="status">{search.message || "Type a name and choose Find."}</li>}
          </ul>
          <h3 id="atlas-pins">Pushpins:</h3>
          <ul className="win-sunken atlas-list" aria-labelledby="atlas-pins">
            {atlas.pins.map((item) => placeRow(item))}
            {!atlas.pins.length && <li className="atlas-none">Choose Pushpin to mark a place.</li>}
          </ul>
        </aside>
      )}
      <div className="atlas-map">
        <div className="atlas-caption">
          <WinGlyph name="pin" />
          <b>{place.name}</b>
          <span>{placeRegion(place)}</span>
        </div>
        <div className="win-sunken atlas-frame">
          <iframe src={view.embed} title={`Map of ${place.name}`} sandbox={embedSandbox} loading="lazy" referrerPolicy="no-referrer" />
        </div>
        <p className="atlas-credit">Map data <a className="win-link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></p>
      </div>

      {confirm && (
        <WinDialog title="Atlas" icon="question" width={320} onClose={() => setConfirm(false)} buttons={<>
          <WinButton primary autoFocus onClick={() => { atlas.togglePin(); setConfirm(false); }}>Yes</WinButton>
          <WinButton onClick={() => setConfirm(false)}>No</WinButton>
        </>}>
          Remove the pushpin for {place.name}? It will also leave your Weather city list.
        </WinDialog>
      )}
    </WinApp>
  );
}

/* --- Weather ---------------------------------------------------------------- */

type PixelSkyName = ReturnType<typeof skyOf>;

const cloudShape = "2.5,9.5 2.5,8.5 4.5,6.5 5.5,6.5 6.5,4.5 10.5,4.5 11.5,6.5 12.5,6.5 13.5,8.5 13.5,10.5 12.5,11.5 3.5,11.5 2.5,10.5";

/** A weather picture drawn on a 16 by 16 pixel grid. */
function PixelSky({ sky, day = true, size = 32 }: { sky: PixelSkyName; day?: boolean; size?: number }) {
  const cloud = (dx: number, dy: number, fill = "#ffffff") => <polygon transform={`translate(${dx} ${dy})`} points={cloudShape} fill={fill} stroke="#000000" />;
  const sun = (dx: number, dy: number) => (
    <g transform={`translate(${dx} ${dy})`}>
      {[[7, 0], [7, 14], [0, 7], [14, 7], [2, 2], [12, 2], [2, 12], [12, 12]].map(([x, y]) => <rect key={`${x} ${y}`} x={x} y={y} width="2" height="2" fill="#e08a00" />)}
      <polygon points="6.5,3.5 9.5,3.5 12.5,6.5 12.5,9.5 9.5,12.5 6.5,12.5 3.5,9.5 3.5,6.5" fill="#ffd400" stroke="#000000" />
    </g>
  );
  const moon = (dx: number, dy: number) => <polygon transform={`translate(${dx} ${dy})`} points="6.5,2.5 9.5,2.5 7.5,5.5 7.5,9.5 9.5,12.5 12.5,12.5 10.5,14.5 6.5,14.5 3.5,11.5 3.5,5.5" fill="#fff7b0" stroke="#000000" />;
  const wet = sky === "rain" || sky === "drizzle" || sky === "snow" || sky === "thunder" || sky === "fog";
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" className="wxw-sky">
      {sky === "clear" && (day ? sun(0, 0) : moon(0, -1))}
      {sky === "partly" && <>{day ? <g transform="translate(5 -1) scale(.7)">{sun(0, 0)}</g> : <g transform="translate(6 -1) scale(.65)">{moon(0, 0)}</g>}{cloud(-1, 2)}</>}
      {sky !== "clear" && sky !== "partly" && cloud(0, wet ? -3 : 0, sky === "cloudy" || sky === "fog" ? "#dcdcdc" : sky === "thunder" ? "#9a9a9a" : "#ffffff")}
      {sky === "rain" && [[4, 10], [7, 10], [10, 10], [3, 13], [6, 13], [9, 13]].map(([x, y]) => <rect key={`${x} ${y}`} x={x} y={y} width="1" height="2" fill="#1c5fd0" />)}
      {sky === "drizzle" && [[5, 10], [9, 10], [7, 13]].map(([x, y]) => <rect key={`${x} ${y}`} x={x} y={y} width="1" height="2" fill="#1c5fd0" />)}
      {sky === "snow" && [[4, 11], [8, 10], [12, 11], [6, 14], [10, 14]].map(([x, y]) => <path key={`${x} ${y}`} d={`M${x - 1} ${y + 0.5}h3M${x + 0.5} ${y - 1}v3`} stroke="#1c9ad6" />)}
      {sky === "thunder" && <polygon points="8.5,8.5 5.5,12.5 7.5,12.5 6.5,15.5 10.5,10.5 8.5,10.5 9.5,8.5" fill="#ffd400" stroke="#000000" />}
      {sky === "fog" && <>{[10, 12, 14].map((y) => <rect key={y} x={y === 12 ? 4 : 2} y={y} width="11" height="1" fill="#808080" />)}</>}
    </svg>
  );
}

const SEGMENTS: Record<string, string> = { "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcdfg", "-": "g" };
const SEGMENT_BOXES: Record<string, [number, number, number, number]> = { a: [2, 0, 8, 2], b: [10, 1, 2, 9], c: [10, 10, 2, 9], d: [2, 18, 8, 2], e: [0, 10, 2, 9], f: [0, 1, 2, 9], g: [2, 9, 8, 2] };

/** The temperature as green seven-segment digits on black, like a desk thermometer. */
function Lcd({ value, unit }: { value: number | null; unit: string }) {
  const digits = value === null ? "--" : String(value);
  return (
    <span className="win-sunken wxw-lcd" role="img" aria-label={value === null ? "No reading" : `${value} ${unit === "°C" ? "degrees Celsius" : "degrees Fahrenheit"}`}>
      {[...digits].map((digit, index) => (
        <svg key={index} viewBox="0 0 12 20" width="24" height="40" shapeRendering="crispEdges">
          {Object.entries(SEGMENT_BOXES).map(([segment, [x, y, width, height]]) => <rect key={segment} x={x} y={y} width={width} height={height} fill={SEGMENTS[digit]?.includes(segment) ? "#3cff7a" : "#0b3316"} />)}
        </svg>
      ))}
      <span aria-hidden="true">{unit}</span>
    </span>
  );
}

function FindCityDialog({ search, onChoose, onClose }: { search: PlaceSearch; onChoose: (place: Place, keep: boolean) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [keep, setKeep] = useState(true);
  const choice = search.results.find((item) => String(item.id) === picked);
  return (
    <WinDialog title="Find City" width={360} onClose={onClose} buttons={<>
      <WinButton primary disabled={!choice} onClick={() => choice && onChoose(choice, keep)}>OK</WinButton>
      <WinButton onClick={onClose}>Cancel</WinButton>
    </>}>
      <form className="wxw-find" onSubmit={(event) => { event.preventDefault(); setPicked(null); search.search(); }}>
        <label htmlFor="wxw-query">City name:</label>
        <input id="wxw-query" autoFocus value={search.query} onChange={(event) => search.setQuery(event.target.value)} />
        <WinButton type="submit" disabled={!search.ready || search.status === "pending"}>Find</WinButton>
      </form>
      <div className="flex h-32">
        <WinDetails
          label="Cities found"
          rows={search.results}
          rowKey={(row) => String(row.id)}
          selected={picked}
          onSelect={setPicked}
          onOpen={(key) => { const place = search.results.find((item) => String(item.id) === key); if (place) onChoose(place, keep); }}
          empty={search.message || "Type a city name and choose Find."}
          columns={[
            { id: "city", label: "City", width: 130, cell: (row) => row.name },
            { id: "region", label: "Region", cell: (row) => placeRegion(row) },
          ]}
        />
      </div>
      <p className="mt-2"><WinCheck label="Add this city to my list" checked={keep} onChange={(event) => setKeep(event.target.checked)} /></p>
    </WinDialog>
  );
}

const weatherTabs = [{ id: "today", label: "Today" }, { id: "hourly", label: "Hourly" }, { id: "days", label: "5 Day" }] as const;
const weatherPrefs = { statusBar: true };

export function WeatherWin({ payload }: { payload?: string }) {
  const { openApp } = useDesktopActions();
  const weather = useWeather(payload);
  const search = usePlaceSearch();
  const [prefs, setPrefs] = useLibraryStorage("weather-program", weatherPrefs);
  const [tab, setTab] = useState<typeof weatherTabs[number]["id"]>("today");
  const [dialog, setDialog] = useState<"find" | "remove" | null>(null);
  const { place, forecast, degrees, celsius } = weather;
  useWindowTitle("weather", `${place.name} - Weather`);

  const now = forecast?.current;
  const hours = forecast ? comingHours(forecast) : [];
  const days = forecast ? comingDays(forecast).slice(0, 5) : [];
  const today = days[0];
  const cities = weather.isSaved ? weather.places : [place, ...weather.places];
  const closeFind = () => { setDialog(null); search.reset(); };
  const waiting = <p role="status" className="wxw-wait">{weather.failed ? "The forecast is unavailable. Choose Refresh to try again." : "Getting the forecast…"}</p>;

  const exit = useExitItem("weather");
  const help = useHelpMenu("Weather");
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&Refresh", action: weather.refresh },
        { label: "Show on &Map", action: () => openApp("maps", placePayload(place)) },
        WIN_SEP,
        exit,
      ],
    },
    {
      label: "&View",
      items: [
        ...weatherTabs.map((item) => ({ label: item.label, radio: true, checked: tab === item.id, action: () => setTab(item.id) })),
        WIN_SEP,
        { label: "&Celsius", radio: true, checked: celsius, action: () => weather.setCelsius(true) },
        { label: "&Fahrenheit", radio: true, checked: !celsius, action: () => weather.setCelsius(false) },
        WIN_SEP,
        { label: "&Status Bar", checked: prefs.statusBar, action: () => setPrefs({ statusBar: !prefs.statusBar }) },
      ],
    },
    {
      label: "&City",
      items: [
        { label: "&Find City…", action: () => setDialog("find") },
        { label: "&Add to City List", disabled: weather.isSaved, action: weather.save },
        { label: "&Remove from City List…", disabled: !weather.isSaved || weather.places.length < 2, action: () => setDialog("remove") },
        WIN_SEP,
        ...weather.places.map((item) => ({ label: item.name, radio: true, checked: item.id === place.id, action: () => weather.setPlace(item) })),
      ],
    },
    help,
  ];

  return (
    <WinApp
      menus={menus}
      face
      className="wxw"
      status={prefs.statusBar && (
        <WinStatus>
          <WinStatusField grow>{weather.loading ? "Getting the forecast…" : weather.failed ? "The forecast could not be updated." : forecast ? `Updated ${timeText(forecast.at)}` : ""}</WinStatusField>
          <WinStatusField width={150}>Source: <a className="win-link" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></WinStatusField>
        </WinStatus>
      )}
    >
      <div className="wxw-city">
        <label htmlFor="wxw-city">City:</label>
        <select id="wxw-city" value={place.id} onChange={(event) => {
          const next = cities.find((item) => String(item.id) === event.target.value);
          if (next) weather.setPlace(next);
        }}>
          {cities.map((item) => <option key={item.id} value={item.id}>{placeName(item)}</option>)}
        </select>
        <WinButton onClick={() => setDialog("find")}>Find…</WinButton>
        <WinButton onClick={weather.refresh}>Refresh</WinButton>
      </div>
      <WinTabs tabs={weatherTabs} value={tab} onChange={setTab} className="wxw-tabs">
        {tab === "today" && (now && today ? (
          <div className="wxw-today">
            <WinGroup label="Current conditions" className="wxw-now">
              <div>
                <PixelSky sky={skyOf(now.weather_code)} day={now.is_day === 1} size={64} />
                <Lcd value={Number.parseInt(degrees(now.temperature_2m), 10)} unit={weather.unit} />
                <p>
                  <b>{conditionText(now.weather_code)}</b>
                  <span>Feels like {degrees(now.apparent_temperature)}</span>
                  <span>High {degrees(today.high)}, low {degrees(today.low)}</span>
                  <span>As of {clockText(now.time, true)} local time</span>
                </p>
              </div>
            </WinGroup>
            <WinGroup label="Details">
              <dl className="wxw-facts">
                <div><dt>Humidity:</dt><dd>{now.relative_humidity_2m}%</dd></div>
                <div><dt>Wind:</dt><dd>{compass(now.wind_direction_10m)} {windText(now.wind_speed_10m, celsius)}</dd></div>
                <div><dt>Pressure:</dt><dd>{Math.round(now.pressure_msl)} hPa</dd></div>
                <div><dt>Precipitation:</dt><dd>{celsius ? `${now.precipitation} mm` : `${(now.precipitation / 25.4).toFixed(2)} in`}</dd></div>
                <div><dt>Chance of rain:</dt><dd>{today.rain}%</dd></div>
                <div><dt>UV index:</dt><dd>{Math.round(today.uv)} ({uvText(today.uv)})</dd></div>
                <div><dt>Sunrise:</dt><dd>{clockText(today.sunrise, true)}</dd></div>
                <div><dt>Sunset:</dt><dd>{clockText(today.sunset, true)}</dd></div>
              </dl>
            </WinGroup>
            <WinGroup label="Coming up">
              <ol className="wxw-next">
                {hours.slice(1, 7).map((hour) => (
                  <li key={hour.time}>
                    <span>{hour.label}</span>
                    <PixelSky sky={skyOf(hour.code)} day={hour.day} size={32} />
                    <span>{degrees(hour.temperature)}</span>
                  </li>
                ))}
              </ol>
            </WinGroup>
          </div>
        ) : waiting)}
        {tab === "hourly" && (hours.length ? (
          <div className="flex h-full min-h-0">
            <WinDetails
              label="Hourly forecast"
              rows={hours}
              rowKey={(row) => row.time}
              columns={[
                { id: "time", label: "Time", width: 62, cell: (row) => row.label },
                { id: "sky", label: "Conditions", cell: (row) => <span className="flex items-center gap-1"><PixelSky sky={skyOf(row.code)} day={row.day} size={16} />{conditionText(row.code)}</span> },
                { id: "temp", label: "Temp.", width: 54, align: "right", cell: (row) => degrees(row.temperature) },
                { id: "rain", label: "Rain", width: 50, align: "right", cell: (row) => `${row.rain}%` },
              ]}
            />
          </div>
        ) : waiting)}
        {tab === "days" && (days.length ? (
          <ol className="win-sunken wxw-days">
            {days.map((day) => (
              <li key={day.date} title={day.long}>
                <b>{day.label}</b>
                <PixelSky sky={skyOf(day.code)} size={32} />
                <span>{conditionText(day.code)}</span>
                <span className="wxw-high">High {degrees(day.high)}</span>
                <span className="wxw-low">Low {degrees(day.low)}</span>
                <span>Rain {day.rain}%</span>
              </li>
            ))}
          </ol>
        ) : waiting)}
      </WinTabs>

      {dialog === "find" && (
        <FindCityDialog search={search} onClose={closeFind} onChoose={(next, keep) => {
          weather.setPlace(next);
          if (keep) weather.savePlace(next);
          closeFind();
        }} />
      )}
      {dialog === "remove" && (
        <WinDialog title="Weather" icon="question" width={320} onClose={() => setDialog(null)} buttons={<>
          <WinButton primary autoFocus onClick={() => { weather.remove(place); setDialog(null); }}>Yes</WinButton>
          <WinButton onClick={() => setDialog(null)}>No</WinButton>
        </>}>
          Remove {place.name} from your city list? Its pushpin in Atlas goes too.
        </WinDialog>
      )}
    </WinApp>
  );
}

/* --- Stock Ticker ----------------------------------------------------------- */

/** A small triangle that points up in green or down in red. */
function Trend({ up }: { up: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 8 8" width="8" height="8" shapeRendering="crispEdges" className="tk-trend">
      <polygon points={up ? "4,1 7.5,7 0.5,7" : "0.5,1 7.5,1 4,7"} fill={up ? "#008000" : "#c00000"} />
    </svg>
  );
}

function TickerChart({ quote, range, today, onRead }: { quote: Quote; range: StockRange; today: string; onRead: (text: string) => void }) {
  const values = stockSeries(quote.symbol, range);
  const shape = chartShape(values);
  const last = values.length - 1;
  const columns = [1, 2, 3, 4, 5].map((part) => part * 100 / 6);
  const read = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.min(last, Math.max(0, Math.round((event.clientX - box.left) / box.width * last)));
    onRead(`${quote.symbol} ${today ? `on ${seriesDate(today, last - index, true)}` : ""}: ${price(values[index])}`);
  };
  return (
    <div className="win-sunken tk-chart">
      <div className="tk-plot" role="img" aria-label={`${quote.symbol} over ${stockRanges.find((item) => item.id === range)?.label}, sample data. From ${price(values[0])} to ${price(values[last])}, low ${price(shape.min)}, high ${price(shape.max)}.`} onPointerMove={read} onPointerLeave={() => onRead("")}>
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" shapeRendering="crispEdges">
          {shape.ticks.map((tick) => <line key={tick} x1="0" x2="100" y1={shape.y(tick)} y2={shape.y(tick)} vectorEffect="non-scaling-stroke" />)}
          {columns.map((x) => <line key={x} x1={x} x2={x} y1="0" y2="100" vectorEffect="non-scaling-stroke" />)}
          <polyline points={shape.line} vectorEffect="non-scaling-stroke" />
        </svg>
        {shape.ticks.map((tick) => <span key={tick} className="tk-y" style={{ top: `${shape.y(tick)}%` }}>{Number.isInteger(tick) ? tick : tick.toFixed(1)}</span>)}
        <span className="tk-title">{quote.symbol} {price(quote.last)}</span>
      </div>
      <div className="tk-x" aria-hidden="true">
        {today && [0, 1, 2, 3].map((part) => {
          const index = Math.round(last * part / 3);
          return <span key={part}>{seriesDate(today, last - index)}</span>;
        })}
      </div>
    </div>
  );
}

const tickerPrefs = { toolbar: true, tape: true, statusBar: true, range: "1Y" as StockRange };

export function StockTicker() {
  const list = useWatchlist();
  const today = useTodayKey();
  const [prefs, setPrefs] = useLibraryStorage("stock-ticker", tickerPrefs);
  const [selection, setSelection] = useState("");
  const [dialog, setDialog] = useState<"add" | "remove" | "restore" | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [readout, setReadout] = useState("");
  const quote = list.quotes.find((item) => item.symbol === selection) ?? list.quotes[0] ?? null;
  const at = quote ? list.watchlist.indexOf(quote.symbol) : -1;
  const range = stockRanges.find((item) => item.id === prefs.range) ?? stockRanges[3];
  const offers = list.available.map((symbol) => quoteOf(symbol)).filter((item): item is Quote => !!item);
  useWindowTitle("stocks", quote ? `${quote.symbol} (${quote.name}) - Stock Ticker` : "Stock Ticker");

  const add = (symbol: string) => {
    list.add(symbol);
    setSelection(symbol);
    setDialog(null);
  };
  const askAdd = () => { setPicked(null); setDialog("add"); };
  const tone = (item: Quote, text: string) => <span className={item.up ? "tk-up" : "tk-down"}>{text}</span>;
  const tape = list.quotes.map((item) => (
    <span key={item.symbol}>
      <b>{item.symbol}</b> {price(item.last)} <span className={item.up ? "tk-up" : "tk-down"}>{item.up ? "▲" : "▼"} {price(Math.abs(item.change))}</span>
    </span>
  ));

  const exit = useExitItem("stocks");
  const help = useHelpMenu("Stock Ticker");
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&Add Symbol…", disabled: !offers.length, action: askAdd },
        { label: "&Remove Symbol…", hint: "Del", disabled: !quote, action: () => setDialog("remove") },
        WIN_SEP,
        { label: "Restore &Default List…", action: () => setDialog("restore") },
        WIN_SEP,
        exit,
      ],
    },
    {
      label: "&View",
      items: [
        { label: "&Toolbar", checked: prefs.toolbar, action: () => setPrefs({ ...prefs, toolbar: !prefs.toolbar }) },
        { label: "Ticker Ta&pe", checked: prefs.tape, action: () => setPrefs({ ...prefs, tape: !prefs.tape }) },
        { label: "&Status Bar", checked: prefs.statusBar, action: () => setPrefs({ ...prefs, statusBar: !prefs.statusBar }) },
        WIN_SEP,
        ...stockRanges.map((item) => ({ label: `Chart: ${item.label}`, radio: true, checked: item.id === range.id, action: () => setPrefs({ ...prefs, range: item.id }) })),
      ],
    },
    {
      label: "&Symbol",
      items: [
        { label: "Move &Up", disabled: at < 1, action: () => quote && list.move(quote.symbol, -1) },
        { label: "Move &Down", disabled: at < 0 || at >= list.watchlist.length - 1, action: () => quote && list.move(quote.symbol, 1) },
        ...(list.quotes.length ? [WIN_SEP] : []),
        ...list.quotes.map((item) => ({ label: `${item.symbol}  ${item.name}`, radio: true, checked: item.symbol === quote?.symbol, action: () => setSelection(item.symbol) })),
      ],
    },
    help,
  ];

  return (
    <WinApp
      menus={menus}
      face
      className="tk"
      toolbar={prefs.toolbar && (
        <WinToolbar label="Stock Ticker tools">
          <WinTool side icon="plus" label="Add" disabled={!offers.length} onClick={askAdd} />
          <WinTool side icon="delete" label="Remove" disabled={!quote} onClick={() => setDialog("remove")} />
          <WinToolSep />
          <WinTool icon={<Trend up />} label="Move up" disabled={at < 1} onClick={() => quote && list.move(quote.symbol, -1)} />
          <WinTool icon={<Trend up={false} />} label="Move down" disabled={at < 0 || at >= list.watchlist.length - 1} onClick={() => quote && list.move(quote.symbol, 1)} />
          <WinToolSep />
          {stockRanges.map((item) => <WinTool key={item.id} side label={item.label} pressed={item.id === range.id} onClick={() => setPrefs({ ...prefs, range: item.id })} />)}
        </WinToolbar>
      )}
      status={prefs.statusBar && (
        <WinStatus>
          <WinStatusField grow>{readout || "Sample data for show. These are not live quotes."}</WinStatusField>
          <WinStatusField width={84}>{list.quotes.length} symbol{list.quotes.length === 1 ? "" : "s"}</WinStatusField>
          <WinStatusField width={50}>USD</WinStatusField>
        </WinStatus>
      )}
    >
      <div className="tk-list" onKeyDown={(event) => {
        if (event.key === "Delete" && quote) setDialog("remove");
      }}>
        <WinDetails
          label="Watchlist"
          rows={list.quotes}
          rowKey={(row) => row.symbol}
          selected={quote?.symbol}
          onSelect={setSelection}
          onOpen={setSelection}
          empty="Your list is empty. Choose Add to follow a company."
          columns={[
            { id: "symbol", label: "Symbol", width: 76, cell: (row) => <span className="flex items-center gap-1"><Trend up={row.up} />{row.symbol}</span> },
            { id: "name", label: "Name", cell: (row) => row.name },
            { id: "last", label: "Last", width: 64, align: "right", cell: (row) => price(row.last) },
            { id: "change", label: "Change", width: 64, align: "right", cell: (row) => tone(row, signed(row.change)) },
            { id: "percent", label: "% Change", width: 72, align: "right", cell: (row) => tone(row, signed(row.percent, "%")) },
          ]}
        />
      </div>
      {quote ? (
        <WinGroup label={`${quote.name} (${quote.symbol}), ${range.label.toLowerCase()}`} className="tk-detail">
          <dl className="tk-facts">
            <div><dt>Last:</dt><dd>{price(quote.last)}</dd></div>
            <div><dt>Change:</dt><dd>{tone(quote, `${signed(quote.change)} (${signed(quote.percent, "%")})`)}</dd></div>
            <div><dt>Previous:</dt><dd>{price(quote.previous)}</dd></div>
            <div><dt>52-week range:</dt><dd>{price(quote.yearLow)} to {price(quote.yearHigh)}</dd></div>
          </dl>
          <TickerChart key={`${quote.symbol} ${range.id}`} quote={quote} range={range.id} today={today} onRead={setReadout} />
        </WinGroup>
      ) : <p className="tk-empty">There is nothing to chart. Choose Add to follow a company.</p>}
      {prefs.tape && list.quotes.length > 0 && (
        <div className="win-sunken tk-tape" aria-hidden="true">
          <div style={{ animationDuration: `${list.quotes.length * 7}s` }}>{tape}{tape}</div>
        </div>
      )}

      {dialog === "add" && (
        <WinDialog title="Add Symbol" width={340} onClose={() => setDialog(null)} buttons={<>
          <WinButton primary disabled={!picked} onClick={() => picked && add(picked)}>Add</WinButton>
          <WinButton onClick={() => setDialog(null)}>Cancel</WinButton>
        </>}>
          <p className="mb-2">Choose a company to follow:</p>
          <div className="flex h-36">
            <WinDetails
              label="Companies"
              rows={offers}
              rowKey={(row) => row.symbol}
              selected={picked}
              onSelect={setPicked}
              onOpen={add}
              columns={[
                { id: "symbol", label: "Symbol", width: 70, cell: (row) => row.symbol },
                { id: "name", label: "Name", cell: (row) => row.name },
                { id: "last", label: "Last", width: 60, align: "right", cell: (row) => price(row.last) },
              ]}
            />
          </div>
        </WinDialog>
      )}
      {dialog === "remove" && quote && (
        <WinDialog title="Stock Ticker" icon="question" width={320} onClose={() => setDialog(null)} buttons={<>
          <WinButton primary autoFocus onClick={() => { list.remove(quote.symbol); setDialog(null); }}>Yes</WinButton>
          <WinButton onClick={() => setDialog(null)}>No</WinButton>
        </>}>
          Remove {quote.symbol} ({quote.name}) from your list?
        </WinDialog>
      )}
      {dialog === "restore" && (
        <WinDialog title="Stock Ticker" icon="warning" width={330} onClose={() => setDialog(null)} buttons={<>
          <WinButton primary autoFocus onClick={() => { list.restore(); setSelection(""); setDialog(null); }}>Yes</WinButton>
          <WinButton onClick={() => setDialog(null)}>No</WinButton>
        </>}>
          Replace your list with the starting symbols? Your own changes will be lost.
        </WinDialog>
      )}
    </WinApp>
  );
}
