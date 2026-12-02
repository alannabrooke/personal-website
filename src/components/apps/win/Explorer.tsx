"use client";

import { useRef, useState, type ReactNode } from "react";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import type { AppProps } from "@/components/desktop/apps";
import { emptyPersonalTrash, updatePersonalNote, usePersonalNotes } from "@/components/desktop/personalNotes";
import { PixelIcon, type PixelIconName } from "@/components/desktop/win98/icons";
import { useWindowCommands } from "@/components/desktop/windowCommands";
import { useWindowTitle } from "@/components/desktop/windowTitles";
import { projects, socials, type Project } from "@/data/content";
import { cx } from "@/lib/cx";
import {
  WIN_SEP, WinApp, WinButton, WinDetails, WinDialog, WinStatus, WinStatusField, WinTabs, WinTool, WinToolbar, WinToolSep,
  useExitItem, useHelpMenu, type WinMenu,
} from "./kit";

type Place = { kind: "projects" } | { kind: "tag"; tag: string } | { kind: "project"; id: string };
type Layout = "icons" | "list" | "details";

const TAGS = [...new Set(projects.flatMap((project) => project.tags))];
const ROOT = "C:\\My Documents\\Projects";

function Icon({ name, size = 16 }: { name: PixelIconName; size?: number }) {
  return <span className="block shrink-0" style={{ width: size, height: size }}><PixelIcon name={name} /></span>;
}

/** The Windows 98 "web view" panel: a banner for the folder and details of what is selected. */
function WebView({ icon, title, children }: { icon: PixelIconName; title: string; children: ReactNode }) {
  return (
    <aside className="explorer-web hidden @min-[600px]:block">
      <Icon name={icon} size={32} />
      <h2>{title}</h2>
      <div className="explorer-web-rule" />
      {children}
    </aside>
  );
}

/** Projects as a Windows Explorer folder window. */
export function Explorer({ payload }: AppProps) {
  const { openApp, isMobile } = useDesktopActions();
  const [history, setHistory] = useState<Place[]>(() => {
    const project = projects.find((item) => item.id === payload);
    return project ? [{ kind: "projects" }, { kind: "project", id: project.id }] : [{ kind: "projects" }];
  });
  const [index, setIndex] = useState(() => history.length - 1);
  const [layout, setLayout] = useState<Layout>("icons");
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [properties, setProperties] = useState<string | null>(null);
  const [folders, setFolders] = useState(true);
  const findInput = useRef<HTMLInputElement>(null);

  const place = history[index];
  const current = place.kind === "project" ? projects.find((item) => item.id === place.id) : undefined;
  const visible = projects.filter((project) =>
    (place.kind !== "tag" || project.tags.includes(place.tag)) &&
    (!query || `${project.name} ${project.tags.join(" ")} ${project.role}`.toLowerCase().includes(query.trim().toLowerCase())));
  const highlighted = current ? undefined : visible.find((project) => project.id === selected);
  const title = current ? current.name : place.kind === "tag" ? `Tagged ${place.tag}` : "Projects";
  const address = current ? `${ROOT}\\${current.name}` : place.kind === "tag" ? `Find: Projects tagged "${place.tag}"` : ROOT;
  const details = properties ? projects.find((item) => item.id === properties) : undefined;
  useWindowTitle("finder", current || place.kind === "tag" ? title : "Exploring - Projects");

  const go = (next: Place) => {
    setHistory([...history.slice(0, index + 1), next]);
    setIndex(index + 1);
    setSelected(null);
  };
  const step = (to: number) => {
    if (!history[to]) return;
    setIndex(to);
    setSelected(null);
  };
  const up = () => go({ kind: "projects" });
  const openProject = (id: string) => go({ kind: "project", id });
  const atRoot = place.kind === "projects";

  useWindowCommands("finder", (command) => {
    switch (command) {
      case "find": findInput.current?.focus(); break;
      case "back": step(index - 1); break;
      case "forward": step(index + 1); break;
      case "icons": setLayout("icons"); break;
      case "list": setLayout("list"); break;
      case "gallery": setLayout("details"); break;
      case "quick-look": if (highlighted) setProperties(highlighted.id); break;
    }
  });

  const exit = useExitItem("finder", "&Close");
  const help = useHelpMenu("Windows");
  const target = current ?? highlighted;
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&Open", disabled: !highlighted, action: () => highlighted && openProject(highlighted.id) },
        { label: "Visit &Website", disabled: !target?.href, action: () => target?.href && window.open(target.href, "_blank", "noopener") },
        { label: "P&roperties", disabled: !target, action: () => target && setProperties(target.id) },
        WIN_SEP,
        exit,
      ],
    },
    { label: "&Edit", items: [{ label: "&Find…", action: () => findInput.current?.focus() }] },
    {
      label: "&View",
      items: [
        { label: "&Folders", checked: folders, action: () => setFolders(!folders) },
        WIN_SEP,
        { label: "Lar&ge Icons", checked: layout === "icons", radio: true, action: () => setLayout("icons") },
        { label: "&List", checked: layout === "list", radio: true, action: () => setLayout("list") },
        { label: "&Details", checked: layout === "details", radio: true, action: () => setLayout("details") },
      ],
    },
    {
      label: "&Go",
      items: [
        { label: "&Back", disabled: index === 0, action: () => step(index - 1) },
        { label: "&Forward", disabled: index === history.length - 1, action: () => step(index + 1) },
        { label: "&Up One Level", disabled: atRoot, action: up },
        WIN_SEP,
        { label: "&About Me", action: () => openApp("notes", "about") },
        { label: "&Résumé", action: () => openApp("preview") },
        { label: "&Mail", action: () => openApp("mail") },
        WIN_SEP,
        ...socials.map((social) => ({ label: social.label, action: () => window.open(social.href, "_blank", "noopener") })),
      ],
    },
    help,
  ];

  const tree = (
    <nav aria-label="All Folders" className="explorer-tree win-sunken hidden @min-[480px]:block">
      <div className="explorer-tree-title">All Folders</div>
      <ul>
        <TreeItem icon="computer" label="Desktop" depth={0} open />
        <TreeItem icon="folder" label="My Documents" depth={1} open />
        <TreeItem icon="folder" label="Projects" depth={2} open selected={atRoot} onClick={up} />
        {projects.map((project) => (
          <TreeItem key={project.id} icon="folder" label={project.name} depth={3} selected={current?.id === project.id} onClick={() => openProject(project.id)} />
        ))}
        <TreeItem icon="document" label="About Me.txt" depth={2} onClick={() => openApp("notes", "about")} />
        <TreeItem icon="preview" label="Résumé.pdf" depth={2} onClick={() => openApp("preview")} />
        <TreeItem icon="programs" label="Tags" depth={1} open />
        {TAGS.map((tag) => (
          <TreeItem key={tag} icon="folder" label={tag} depth={2} selected={place.kind === "tag" && place.tag === tag} onClick={() => go({ kind: "tag", tag })} />
        ))}
        <TreeItem icon="mail" label="Inbox" depth={1} onClick={() => openApp("mail")} />
        <TreeItem icon="trash" label="Recycle Bin" depth={1} onClick={() => openApp("trash")} />
      </ul>
    </nav>
  );

  return (
    <WinApp
      menus={menus}
      face
      className="gap-[3px] pt-[2px]"
      toolbar={<>
        <WinToolbar label="Standard buttons">
          <WinTool text icon="back" label="Back" disabled={index === 0} onClick={() => step(index - 1)} />
          <WinTool text icon="forward" label="Forward" disabled={index === history.length - 1} onClick={() => step(index + 1)} />
          <WinTool text icon="up" label="Up" disabled={atRoot} onClick={up} />
          <WinToolSep />
          <WinTool text icon="panes" label="Folders" pressed={folders} onClick={() => setFolders(!folders)} className="@max-[420px]:hidden!" />
          <WinTool text icon="properties" label="Properties" disabled={!target} onClick={() => target && setProperties(target.id)} />
          <WinTool
            text
            icon={layout === "icons" ? "largeIcons" : layout === "list" ? "list" : "details"}
            label="Views"
            disabled={Boolean(current)}
            onClick={() => setLayout(layout === "icons" ? "list" : layout === "list" ? "details" : "icons")}
          />
        </WinToolbar>
        <WinToolbar label="Address bar">
          <label className="win-address">
            <span>A<u>d</u>dress</span>
            <span className="win-sunken">
              <Icon name="folder" />
              <input className="win-plain" readOnly value={address} aria-label="Address" />
            </span>
          </label>
          {!current && (
            <label className="win-address max-w-40 @max-[420px]:hidden!">
              <span>F<u>i</u>nd</span>
              <span className="win-sunken">
                <input ref={findInput} type="search" className="win-plain" value={query} onChange={(event) => { setQuery(event.target.value); setSelected(null); }} aria-label="Find projects" />
              </span>
            </label>
          )}
        </WinToolbar>
      </>}
      status={
        <WinStatus>
          <WinStatusField grow>
            {current ? `${current.role}, ${current.year}` : highlighted ? `1 object(s) selected: ${highlighted.role}, ${highlighted.year}` : `${visible.length} object(s)`}
          </WinStatusField>
          <WinStatusField width={120}><span className="flex items-center gap-1"><Icon name="computer" />My Computer</span></WinStatusField>
        </WinStatus>
      }
    >
      {folders && !isMobile && tree}
      <div className="win-sunken flex min-w-0 flex-1" onPointerDown={(event) => event.target === event.currentTarget && setSelected(null)}>
        {current ? (
          <ProjectPage project={current} onProperties={() => setProperties(current.id)} />
        ) : (
          <>
            <WebView icon="folder" title={place.kind === "tag" ? place.tag : "Projects"}>
              {highlighted ? (
                <>
                  <p><b>{highlighted.name}</b><br />File Folder</p>
                  <p>{highlighted.role}<br />{highlighted.year}</p>
                  <p>{highlighted.description}</p>
                  <p><button type="button" className="win-link" onClick={() => openProject(highlighted.id)}>Open this folder</button></p>
                </>
              ) : (
                <>
                  <p>Select an item to view its description.</p>
                  <p>Each folder is something Alanna designed or built. Double-click one to open it.</p>
                </>
              )}
            </WebView>
            <div
              className="min-w-0 flex-1 overflow-auto"
              onPointerDown={(event) => event.target === event.currentTarget && setSelected(null)}
            >
              {visible.length === 0 ? (
                <p className="p-4 text-[var(--button-shadow)]">{query ? "No folders match your search." : "This folder is empty."}</p>
              ) : layout === "details" && !isMobile ? (
                <WinDetails
                  label="Projects"
                  rows={visible}
                  rowKey={(row) => row.id}
                  selected={selected}
                  onSelect={setSelected}
                  onOpen={openProject}
                  columns={[
                    { id: "name", label: "Name", cell: (row) => <span className="flex items-center gap-1"><Icon name="folder" />{row.name}</span> },
                    { id: "type", label: "Type", width: 150, cell: (row) => row.role },
                    { id: "tags", label: "Tags", width: 150, cell: (row) => row.tags.join(", ") },
                    { id: "year", label: "Modified", width: 64, cell: (row) => row.year },
                  ]}
                />
              ) : (
                <div className={layout === "list" && !isMobile ? "explorer-list" : "win-icons"} onPointerDown={(event) => event.target === event.currentTarget && setSelected(null)}>
                  {visible.map((project) => (
                    <button
                      key={project.id}
                      type="button"
                      className="win-icon"
                      aria-pressed={selected === project.id}
                      onClick={() => (isMobile ? openProject(project.id) : setSelected(project.id))}
                      onDoubleClick={() => openProject(project.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          openProject(project.id);
                        }
                      }}
                    >
                      <span className="win-icon-art"><PixelIcon name="folder" /></span>
                      <span>{project.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
      {details && <ProjectProperties project={details} onClose={() => setProperties(null)} />}
    </WinApp>
  );
}

function TreeItem({ icon, label, depth, open, selected, onClick }: { icon: PixelIconName; label: string; depth: number; open?: boolean; selected?: boolean; onClick?: () => void }) {
  return (
    <li>
      <button type="button" aria-current={selected || undefined} disabled={!onClick} onClick={onClick} style={{ paddingLeft: 2 + depth * 14 }}>
        <span aria-hidden="true" className={cx("explorer-tree-box", open === undefined && "invisible")}>{open ? "-" : "+"}</span>
        <Icon name={icon} />
        <span>{label}</span>
      </button>
    </li>
  );
}

/** A project folder, shown the way Windows 98 showed folders customised as a web page. */
function ProjectPage({ project, onProperties }: { project: Project; onProperties: () => void }) {
  return (
    <article className="explorer-page">
      <header>
        <span className="block size-8 shrink-0"><PixelIcon name="folder" /></span>
        <div>
          <h2>{project.name}</h2>
          <p>{project.role} · {project.year}</p>
        </div>
      </header>
      <div className="explorer-page-body">
        <p>{project.description}</p>
        <table>
          <tbody>
            <tr><th scope="row">Role</th><td>{project.role}</td></tr>
            <tr><th scope="row">Year</th><td>{project.year}</td></tr>
            <tr><th scope="row">Tags</th><td>{project.tags.join(", ")}</td></tr>
          </tbody>
        </table>
        <p className="flex flex-wrap gap-2">
          <a className="win-button" data-default href={`/work/${project.id}`} target="_blank" rel="noopener">Read Case Study</a>
          {project.href && <a className="win-button" href={project.href} target="_blank" rel="noopener noreferrer">Open Website</a>}
          <WinButton onClick={onProperties}>Properties</WinButton>
        </p>
      </div>
    </article>
  );
}

function ProjectProperties({ project, onClose }: { project: Project; onClose: () => void }) {
  const [tab, setTab] = useState<"general" | "summary">("general");
  return (
    <WinDialog title={`${project.name} Properties`} width={330} onClose={onClose} buttons={<WinButton primary onClick={onClose}>OK</WinButton>}>
      <WinTabs tabs={[{ id: "general", label: "General" }, { id: "summary", label: "Summary" }] as const} value={tab} onChange={setTab}>
        {tab === "general" ? (
          <div className="explorer-props">
            <div className="flex items-center gap-3">
              <span className="block size-8 shrink-0"><PixelIcon name="folder" /></span>
              <b>{project.name}</b>
            </div>
            <div className="win-etch" />
            <dl>
              <dt>Type:</dt><dd>File Folder</dd>
              <dt>Location:</dt><dd>{ROOT}</dd>
              <dt>Role:</dt><dd>{project.role}</dd>
              <dt>Created:</dt><dd>{project.year}</dd>
              <dt>Tags:</dt><dd>{project.tags.join(", ")}</dd>
            </dl>
          </div>
        ) : (
          <p className="select-text leading-normal">{project.description}</p>
        )}
      </WinTabs>
    </WinDialog>
  );
}

/** Trash as the Recycle Bin: a details list of deleted notes. */
export function RecycleBin() {
  const { openApp } = useDesktopActions();
  const deleted = usePersonalNotes().filter((note) => note.deleted);
  const [selected, setSelected] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const picked = deleted.find((note) => note.id === selected);
  const restore = () => {
    if (picked) updatePersonalNote(picked.id, { deleted: false });
    setSelected(null);
  };

  const exit = useExitItem("trash", "&Close");
  const help = useHelpMenu("Windows");
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "R&estore", disabled: !picked, action: restore },
        { label: "Empty Recycle &Bin", disabled: deleted.length === 0, action: () => setConfirming(true) },
        WIN_SEP,
        exit,
      ],
    },
    { label: "&Go", items: [{ label: "&Notepad", action: () => openApp("notes") }, { label: "&Projects", action: () => openApp("finder") }] },
    help,
  ];

  return (
    <WinApp
      menus={menus}
      face
      className="pt-[2px]"
      toolbar={
        <WinToolbar label="Standard buttons">
          <WinTool text icon="undo" label="Restore" disabled={!picked} onClick={restore} />
          <WinTool text icon="delete" label="Empty" disabled={deleted.length === 0} onClick={() => setConfirming(true)} />
        </WinToolbar>
      }
      status={<WinStatus><WinStatusField grow>{picked ? "1 object(s) selected" : `${deleted.length} object(s)`}</WinStatusField></WinStatus>}
    >
      <div className="win-sunken flex min-w-0 flex-1">
        <WebView icon="trash" title="Recycle Bin">
          <p>This folder contains notes you have deleted from Notepad.</p>
          <p>To put a note back, select it and click Restore.</p>
          {deleted.length > 0 && <p><button type="button" className="win-link" onClick={() => setConfirming(true)}>Empty Recycle Bin</button></p>}
        </WebView>
        <WinDetails
          label="Deleted notes"
          rows={deleted}
          rowKey={(row) => row.id}
          selected={selected}
          onSelect={setSelected}
          onOpen={(id) => { updatePersonalNote(id, { deleted: false }); setSelected(null); }}
          empty="The Recycle Bin is empty."
          columns={[
            { id: "name", label: "Name", cell: (row) => <span className="flex items-center gap-1"><Icon name="document" />{row.title || "Untitled"}.txt</span> },
            { id: "from", label: "Original Location", width: 130, cell: () => "C:\\My Documents" },
            { id: "date", label: "Date Deleted", width: 90, cell: (row) => new Date(row.updated).toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "2-digit" }) },
            { id: "type", label: "Type", width: 96, cell: () => "Text Document" },
          ]}
        />
      </div>
      {confirming && deleted.length > 0 && (
        <WinDialog
          title="Confirm Multiple File Delete"
          icon="warning"
          width={340}
          onClose={() => setConfirming(false)}
          buttons={<>
            <WinButton primary onClick={() => { emptyPersonalTrash(); setConfirming(false); setSelected(null); }}>Yes</WinButton>
            <WinButton onClick={() => setConfirming(false)}>No</WinButton>
          </>}
        >
          Are you sure you want to delete {deleted.length === 1 ? "this item" : `these ${deleted.length} items`}? This cannot be undone.
        </WinDialog>
      )}
    </WinApp>
  );
}
