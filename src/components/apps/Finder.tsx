"use client";

import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  ExternalLink,
  FileText,
  FolderOpen,
  HardDrive,
  LayoutGrid,
  Images,
  List,
  Mail,
  Search,
  StickyNote,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import type { AppProps } from "@/components/desktop/apps";
import { FolderIcon } from "@/components/desktop/icons";
import { useWindowCommands } from "@/components/desktop/windowCommands";
import { profile, projects, type Project } from "@/data/content";
import { cx } from "@/lib/cx";
import { SidebarHeading, SidebarItem, ToolButton, Toolbar } from "./ui";

type View = { kind: "all" } | { kind: "tag"; tag: string } | { kind: "project"; id: string };
type Layout = "grid" | "list" | "gallery";

const TAG_COLORS = ["#ff5f57", "#febc2e", "#28c840", "#2f8cff", "#a15ef7", "#8e8e93"];
const TAGS = [...new Set(projects.flatMap((project) => project.tags))];

export function Finder({ payload }: AppProps) {
  const { openApp, isMobile } = useDesktopActions();
  const [history, setHistory] = useState<View[]>(() => {
    const project = projects.find((p) => p.id === payload);
    return project ? [{ kind: "all" }, { kind: "project", id: project.id }] : [{ kind: "all" }];
  });
  const [index, setIndex] = useState(() => history.length - 1);
  const [layout, setLayout] = useState<Layout>("grid");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [lookId, setLookId] = useState<string | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const pendingSearchFocus = useRef(false);

  const view = history[index];
  const go = (v: View) => {
    setHistory([...history.slice(0, index + 1), v]);
    setIndex(index + 1);
    setSelected(null);
    setLookId(null);
  };

  const navigate = (next: number) => {
    if (!history[next]) return;
    setIndex(next);
    setSelected(null);
    setLookId(null);
  };

  const visible = projects.filter(
    (p) =>
      (view.kind !== "tag" || p.tags.includes(view.tag)) &&
      (!query || `${p.name} ${p.tags.join(" ")} ${p.role}`.toLowerCase().includes(query.trim().toLowerCase())),
  );

  const current = view.kind === "project" ? projects.find((p) => p.id === view.id) : undefined;
  const title = current ? current.name : view.kind === "tag" ? view.tag : "Projects";
  const highlighted = visible.find((p) => p.id === selected);
  const galleryProject = highlighted ?? visible[0];
  const quickLook = visible.find((p) => p.id === lookId);
  const chooseLayout = (value: Layout) => {
    if (current) navigate(0);
    setLayout(value);
  };
  const showQuickLook = (project = highlighted ?? (layout === "gallery" ? galleryProject : undefined)) => {
    if (project) setLookId((id) => id === project.id ? null : project.id);
  };

  useWindowCommands("finder", (command) => {
    switch (command) {
      case "find":
        if (current) {
          pendingSearchFocus.current = true;
          navigate(0);
        } else searchInput.current?.focus();
        break;
      case "back": navigate(index - 1); break;
      case "forward": navigate(index + 1); break;
      case "icons": chooseLayout("grid"); break;
      case "list": chooseLayout("list"); break;
      case "gallery": chooseLayout("gallery"); break;
      case "quick-look": showQuickLook(); break;
    }
  });

  return (
    <div className="flex h-full">
      {!isMobile && (
        <aside className="flex w-[176px] shrink-0 flex-col border-r border-[#e2e2e6] bg-[#f0f0f2]">
          <div data-drag-region className="h-[52px] shrink-0" />
          <div className="flex-1 overflow-y-auto px-2.5 pb-3">
            <SidebarHeading>Favorites</SidebarHeading>
            <SidebarItem
              icon={<FolderOpen className="size-4" />}
              selected={view.kind === "all" || view.kind === "project"}
              onClick={() => go({ kind: "all" })}
            >
              Projects
            </SidebarItem>
            <SidebarItem icon={<StickyNote className="size-4" />} onClick={() => openApp("notes", "about")}>
              About Me
            </SidebarItem>
            <SidebarItem icon={<FileText className="size-4" />} onClick={() => openApp("preview")}>
              Résumé
            </SidebarItem>
            <SidebarItem icon={<Mail className="size-4" />} onClick={() => openApp("mail")}>
              Contact
            </SidebarItem>

            <SidebarHeading>Tags</SidebarHeading>
            {TAGS.map((tag, i) => (
              <SidebarItem
                key={tag}
                selected={view.kind === "tag" && view.tag === tag}
                onClick={() => go({ kind: "tag", tag })}
                icon={<span className="size-2.5 rounded-full" style={{ background: TAG_COLORS[i % TAG_COLORS.length] }} />}
              >
                {tag}
              </SidebarItem>
            ))}
          </div>
        </aside>
      )}

      <section className="relative flex min-w-0 flex-1 flex-col bg-white">
        <Toolbar inset={isMobile} className="border-b border-[#e2e2e6] bg-[#f6f6f7]">
          <ToolButton label="Back" disabled={index === 0} onClick={() => navigate(index - 1)}>
            <ChevronLeft className="size-5" />
          </ToolButton>
          <ToolButton label="Forward" disabled={index === history.length - 1} onClick={() => navigate(index + 1)}>
            <ChevronRight className="size-5" />
          </ToolButton>
          <h2 className="ml-1 min-w-0 flex-1 truncate text-[15px] font-bold text-black/85">{title}</h2>
          {view.kind !== "project" && !isMobile && (
            <div className="flex rounded-md bg-black/[0.04]">
              <ToolButton label="Icons" pressed={layout === "grid"} onClick={() => setLayout("grid")}>
                <LayoutGrid className="size-4" />
              </ToolButton>
              <ToolButton label="List" pressed={layout === "list"} onClick={() => setLayout("list")}>
                <List className="size-4" />
              </ToolButton>
              <ToolButton label="Gallery" pressed={layout === "gallery"} onClick={() => setLayout("gallery")}>
                <Images className="size-4" />
              </ToolButton>
            </div>
          )}
          {!current && !isMobile && (
            <ToolButton label="Quick Look" disabled={!highlighted && layout !== "gallery"} onClick={() => showQuickLook()}>
              <Eye className="size-4" />
            </ToolButton>
          )}
          {view.kind !== "project" && (
            <label className="ml-1 flex h-7 w-40 items-center gap-1.5 rounded-md bg-black/[0.05] px-2 text-black/60 focus-within:outline-2 focus-within:outline-[#0a64dc] max-sm:w-28">
              <Search className="size-3.5 shrink-0" />
              <input
                ref={(element) => {
                  searchInput.current = element;
                  if (element && pendingSearchFocus.current) {
                    pendingSearchFocus.current = false;
                    element.focus();
                  }
                }}
                type="search"
                aria-label="Search projects"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setSelected(null); setLookId(null); }}
                placeholder="Search"
                className="w-full bg-transparent text-[13px] text-black outline-none placeholder:text-black/60"
              />
            </label>
          )}
        </Toolbar>

        <div
          className="min-h-0 flex-1 overflow-y-auto"
          onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}
          onKeyDown={(e) => {
            if (current || (e.target as HTMLElement).closest("input, a")) return;
            const id = (e.target as HTMLElement).closest<HTMLElement>("[data-project]")?.dataset.project;
            const project = visible.find((p) => p.id === id) ?? highlighted;
            if (!project) return;
            if (e.key === "Enter") {
              e.preventDefault();
              go({ kind: "project", id: project.id });
            } else if (e.key === " ") {
              e.preventDefault();
              setSelected(project.id);
              showQuickLook(project);
            } else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
              e.preventDefault();
              const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
              const index = visible.indexOf(project);
              const next = visible[index + step];
              if (!next) return;
              setSelected(next.id);
              e.currentTarget.querySelector<HTMLElement>(`[data-project="${CSS.escape(next.id)}"]`)?.focus();
            }
          }}
        >
          {current ? (
            <ProjectDetail project={current} />
          ) : visible.length === 0 ? (
            <p className="p-10 text-center text-[13px] text-black/60">No items</p>
          ) : layout === "grid" || isMobile ? (
            <div
              className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] content-start gap-y-4 p-5"
              onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}
            >
              {visible.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-project={p.id}
                  aria-pressed={selected === p.id}
                  // One click selects and the next opens, so a double click still opens. Clicks sent by
                  // assistive technology (a detail of 0) open at once.
                  onClick={(e) => (isMobile || e.detail === 0 || selected === p.id ? go({ kind: "project", id: p.id }) : setSelected(p.id))}
                  className="flex flex-col items-center gap-1.5 rounded-md focus-visible:outline-2 focus-visible:outline-[#0a64dc]"
                >
                  <span className={cx("flex h-[70px] w-[84px] items-center justify-center rounded-md p-1.5", selected === p.id && "bg-black/[0.08]")}>
                    <FolderIcon color={p.color} />
                  </span>
                  <span
                    className={cx(
                      "max-w-[104px] truncate rounded px-1.5 text-[12px] leading-[18px]",
                      selected === p.id ? "bg-[#0a64dc] text-white" : "text-black/85",
                    )}
                  >
                    {p.name}
                  </span>
                </button>
              ))}
            </div>
          ) : layout === "gallery" && galleryProject ? (
            <div className="flex min-h-full flex-col bg-[#fafafa]">
              <div className="flex flex-1 items-center justify-center">
                <ProjectDetail project={galleryProject} />
              </div>
              <div aria-label="Gallery projects" className="flex shrink-0 gap-2 overflow-x-auto border-t border-[#e2e2e6] bg-[#f2f2f4] px-3 py-2.5">
                {visible.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    data-project={p.id}
                    aria-pressed={p.id === galleryProject.id}
                    onClick={() => setSelected(p.id)}
                    onDoubleClick={() => go({ kind: "project", id: p.id })}
                    className={cx("flex w-24 shrink-0 flex-col items-center gap-1 rounded-lg border border-transparent p-1.5 text-[11px]", p.id === galleryProject.id && "border-[#8ab4f5] bg-[#dce9fc]")}
                  >
                    <span className="block h-11 w-[47px]"><FolderIcon color={p.color} /></span>
                    <span className="max-w-full truncate">{p.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 bg-white text-[11px] text-black/60">
                <tr className="border-b border-black/10">
                  <th className="py-1.5 pl-5 font-normal">Name</th>
                  <th className="py-1.5 font-normal">Year</th>
                  <th className="py-1.5 pr-5 font-normal">Kind</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((p, i) => (
                  <tr
                    key={p.id}
                    data-project={p.id}
                    tabIndex={0}
                    aria-selected={selected === p.id}
                    onClick={(e) => (e.detail === 0 || selected === p.id ? go({ kind: "project", id: p.id }) : setSelected(p.id))}
                    className={cx(
                      "cursor-default focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0a64dc]",
                      selected === p.id ? "bg-[#0a64dc] text-white" : i % 2 ? "bg-[#f4f4f6]" : "",
                    )}
                  >
                    <td className="flex items-center gap-2 py-1 pl-5">
                      <span className="block h-4 w-[17px]">
                        <FolderIcon color={p.color} />
                      </span>
                      {p.name}
                    </td>
                    <td className={cx("py-1", selected !== p.id && "text-black/60")}>{p.year}</td>
                    <td className={cx("py-1 pr-5", selected !== p.id && "text-black/60")}>Folder</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <footer className="shrink-0 border-t border-black/10 bg-[#fafafa] text-[11px] text-black/55">
          <nav aria-label="Path" className="flex items-center gap-1 overflow-hidden px-3 py-[5px] whitespace-nowrap">
            <HardDrive aria-hidden="true" className="size-3 shrink-0" />
            <span className="max-sm:hidden">Macintosh HD</span>
            <ChevronRight aria-hidden="true" className="size-3 shrink-0 text-black/30 max-sm:hidden" />
            <span className="max-sm:hidden">Users</span>
            <ChevronRight aria-hidden="true" className="size-3 shrink-0 text-black/30 max-sm:hidden" />
            <span className="max-sm:hidden">{profile.handle}</span>
            <ChevronRight aria-hidden="true" className="size-3 shrink-0 text-black/30" />
            <button type="button" onClick={() => go({ kind: "all" })} className="rounded px-0.5 hover:bg-black/[0.06]">Projects</button>
            {view.kind !== "all" && (
              <>
                <ChevronRight aria-hidden="true" className="size-3 shrink-0 text-black/30" />
                <span className="truncate text-black/80">{title}</span>
              </>
            )}
            {!current && <span className="ml-auto shrink-0 pl-3">{visible.length} {visible.length === 1 ? "item" : "items"}</span>}
          </nav>
        </footer>
        {quickLook && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#000000]/30 p-4" onClick={() => setLookId(null)}>
            <section
              role="dialog"
              aria-label={`Quick Look: ${quickLook.name}`}
              className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-white/80 bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => { if (e.key === "Escape") setLookId(null); }}
            >
              <div className="flex items-center gap-2 border-b border-[#e2e2e6] bg-[#f6f6f7] px-3 py-2">
                <button type="button" ref={(button) => { button?.focus(); }} aria-label="Close Quick Look" onClick={() => setLookId(null)} className="rounded-md p-1.5 text-[#6e6e73] hover:bg-black/5">
                  <X className="size-4" />
                </button>
                <span className="mr-auto text-[13px] font-semibold">Quick Look</span>
                <button type="button" onClick={() => go({ kind: "project", id: quickLook.id })} className="rounded-md bg-[#dce9fc] px-2.5 py-1 text-[12px] text-[#0a59c4]">Open Project</button>
              </div>
              <ProjectDetail project={quickLook} />
            </section>
          </div>
        )}
      </section>
    </div>
  );
}

function ProjectDetail({ project }: { project: Project }) {
  const { openApp } = useDesktopActions();
  const caseStudy = `/work/${project.id}`;
  return (
    <article className="mx-auto max-w-xl select-text px-8 py-8">
      <div className="flex items-center gap-5">
        <div className="h-[76px] w-[81px] shrink-0">
          <FolderIcon color={project.color} />
        </div>
        <div className="min-w-0">
          <h3 className="text-[22px] font-bold leading-tight">{project.name}</h3>
          <p className="text-[13px] text-black/60">
            {project.role} · {project.year}
          </p>
        </div>
      </div>
      <p className="mt-6 text-[14px] leading-relaxed text-black/80">{project.description}</p>
      <div className="mt-5 flex flex-wrap gap-1.5">
        {project.tags.map((t) => (
          <span key={t} className="rounded-full bg-black/[0.06] px-2.5 py-0.5 text-[12px] text-black/65">
            {t}
          </span>
        ))}
      </div>
      <div className="mt-7 flex flex-wrap gap-2">
        {/* A real link to the page, so it can be copied or opened in a tab. A plain click shows it in the desktop's own browser. */}
        <a
          href={caseStudy}
          target="_blank"
          rel="noopener"
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            openApp("safari", new URL(caseStudy, window.location.origin).href);
          }}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#0a64dc] px-3.5 py-1.5 text-[13px] font-medium text-white shadow-sm hover:bg-[#095fc5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a64dc]"
        >
          <BookOpen aria-hidden="true" className="size-3.5" /> Read the case study
        </a>
        {project.href && (
          <a
            href={project.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-black/15 bg-white px-3.5 py-1.5 text-[13px] font-medium text-black/80 shadow-sm hover:bg-black/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a64dc]"
          >
            Open website <ExternalLink aria-hidden="true" className="size-3.5" />
          </a>
        )}
      </div>
    </article>
  );
}
