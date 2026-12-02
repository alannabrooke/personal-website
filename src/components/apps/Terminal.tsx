"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { prefersReducedMotion } from "@/components/desktop/a11y";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import { APPS, type AppProps } from "@/components/desktop/apps";
import { SHOW_LAB } from "@/components/desktop/Dock";
import { useTimeMachine } from "@/components/desktop/portrait/timeMachine";
import type { AppId } from "@/components/desktop/types";
import { useWindowCommands } from "@/components/desktop/windowCommands";
import { notes, profile, projects, resume, socials } from "@/data/content";
import { labTool, labTools } from "@/lab/registry";

type Line = { id: number; content: ReactNode; prompt?: string };
type Directory = "~" | "~/Projects";
const CLEAR = Symbol("clear");

const OPENABLE: Record<string, AppId> = {
  finder: "finder",
  projects: "finder",
  notes: "notes",
  mail: "mail",
  preview: "preview",
  resume: "preview",
  photos: "photos",
  trash: "trash",
};

const COMMANDS = ["help", "about", "whoami", "projects", "skills", "contact", "socials", "resume", "lab", "open", "ls", "cat", "pwd", "cd", "date", "echo", "clear", "exit"];

/** The site's mark (src/app/icon.svg), for `neofetch`. */
const MARK = String.raw`
       /\
      /  \
     / /\ \
    / /__\ \
   / ______ \
  /_/      \_\  ●
`.slice(1);

/** What `rm -rf /` prints, a line at a time, before the desktop restarts with everything still there. */
const WIPE = [
  "removing ~/Projects ... done",
  "removing ~/About Me.txt ... done",
  "removing ~/Résumé.pdf ... done",
  "removing /System/Library/Taste ... permission denied (it stays)",
  "removing /dev/null ... it was already empty",
  "Nothing left to delete. Restarting to see what survived.",
];

let nextId = 0;
const line = (content: ReactNode, prompt?: string): Line => ({ id: nextId++, content, prompt });

/** How MS-DOS words the shell's error messages. */
function dosWording(text: string) {
  if (text.startsWith("ls:")) return "File not found";
  if (text.startsWith("cd:")) return "Invalid directory";
  if (text.startsWith("usage: cat")) return "Required parameter missing";
  if (text.startsWith("cat:")) return text.includes("binary") ? "Cannot display a binary file. Try: resume" : text.includes("Is a directory") ? "Access denied" : "File not found";
  return text;
}

/** What MS-DOS calls the same commands. */
const DOS_ALIASES: Record<string, string> = { dir: "ls", type: "cat", cls: "clear", ver: "ver", time: "date" };

/** `dos` turns the shell into an MS-DOS Prompt: C:\> prompt, DOS command names, DOS wording. */
export function Terminal({ dos = false }: AppProps & { dos?: boolean }) {
  const { openApp, closeApp, dispatch } = useDesktopActions();
  const [timeMachine, setTimeMachine] = useTimeMachine();
  const screenRef = useRef<HTMLDivElement>(null);
  const [directory, setDirectory] = useState<Directory>("~");
  const prompt = dos
    ? `C:\\${profile.handle.toUpperCase()}${directory === "~" ? "" : "\\PROJECTS"}>`
    : `${profile.handle}@${profile.host} ${directory === "~" ? "~" : "Projects"} %`;
  const [lines, setLines] = useState<Line[]>(() => [
    line(dos
      ? <>{`${profile.name.split(" ")[0]}(R) Windows 98\n   (C)Copyright ${profile.name} 1998-${new Date().getFullYear()}.\n\nType `}<Cmd>HELP</Cmd>{" for a list of commands.\n"}</>
      : <>Portfolio shell. Type <Cmd>help</Cmd> for commands.</>),
  ]);
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [scratch, setScratch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lines]);

  const run = (raw: string): ReactNode | typeof CLEAR | null => {
    const [typed = "", ...args] = raw.trim().split(/\s+/);
    const cmd = (dos && DOS_ALIASES[typed.toLowerCase()]) || typed;
    const arg = args.join(" ");
    const path = arg.replace(/^(['"])(.*)\1$/, "$2");
    const resolvedPath = path.toLowerCase().replace(/\/$/, "");
    switch (cmd.toLowerCase()) {
      case "":
        return null;
      case "help":
        return (
          <div className="grid grid-cols-[110px_1fr] gap-x-2">
            {[
              ["about", "who I am"],
              ["projects", "things I've made"],
              ["skills", "what I work with"],
              ["contact", "how to reach me"],
              ["socials", "where to find me"],
              ["resume", "open my résumé"],
              ["lab", "small tools and demos to play with"],
              ["open <app>", "finder, notes, mail, preview, photos, trash, or a lab tool"],
              ["pwd / ls / cd", "browse the portfolio files"],
              ["cat <file>", "read a portfolio file"],
              ["clear", "clear the screen"],
              ["exit", "close Terminal"],
            ].map(([c, d]) => (
              <Row key={c} c={c} d={d} />
            ))}
            <span className="col-span-2 mt-1 text-white/50">Not every command is on this list. Curiosity is rewarded.</span>
          </div>
        );
      case "about":
      case "whoami":
        return `${profile.name} · ${profile.title}\n${profile.tagline}`;
      case "projects":
        return (
          <div>
            {projects.map((p) => (
              <div key={p.id}>
                <span className="text-[#7cc4ff]">{p.name.padEnd(18)}</span>
                <span className="text-white/50">{p.year}  </span>
                {p.tags.join(", ")}
              </div>
            ))}
            <div className="mt-1 text-white/50">
              Run <Cmd>open finder</Cmd> to browse them.
            </div>
          </div>
        );
      case "skills":
        return resume.skills.join(" · ");
      case "contact":
        return (
          <>
            Email: <span className="text-[#7cc4ff]">{profile.email}</span>
            {"\n"}Or run <Cmd>open mail</Cmd>.
          </>
        );
      case "socials":
        return (
          <div>
            {socials.map((s) => (
              <div key={s.label}>
                {s.label.padEnd(10)}
                <a href={s.href} target="_blank" rel="noopener noreferrer" className="text-[#7cc4ff] underline">
                  {s.href}
                </a>
              </div>
            ))}
          </div>
        );
      case "resume":
        openApp("preview");
        return "Opening Résumé.pdf…";
      case "lab":
        return (
          <div>
            {labTools.map((tool) => (
              <div key={tool.slug}>
                <Cmd>{`open ${tool.slug}`.padEnd(18)}</Cmd>
                <span className="text-white/60">{tool.kicker}</span>
              </div>
            ))}
            <div className="mt-1 text-white/50">The same tools are pages too, at /lab.</div>
          </div>
        );
      case "open": {
        const name = arg.toLowerCase();
        if (name === "lab") {
          window.dispatchEvent(new Event(SHOW_LAB));
          return null;
        }
        // The listed names, a Lab tool, or (unlisted) any app by its id.
        const target = OPENABLE[name] ?? (labTool(name) ? `lab-${name}` as AppId : Object.hasOwn(APPS, name) ? name as AppId : undefined);
        if (!target) return `open: unknown app "${arg}". Try: finder, notes, mail, preview, photos, trash, or a tool from lab`;
        openApp(target);
        return null;
      }
      case "pwd":
        return directory;
      case "cd":
        if (["", "~", "..", "/"].includes(resolvedPath)) {
          setDirectory("~");
          return null;
        }
        if (["projects", "~/projects", "/projects", "./projects"].includes(resolvedPath)) {
          setDirectory("~/Projects");
          return null;
        }
        if (resolvedPath === ".") return null;
        return `cd: no such directory: ${path}`;
      case "ls": {
        const target = resolvedPath === "" || resolvedPath === "." ? directory
          : ["projects", "~/projects", "/projects", "./projects"].includes(resolvedPath) ? "~/Projects"
          : ["~", "..", "/"].includes(resolvedPath) ? "~" : null;
        if (target === "~/Projects") return projects.map((project) => project.name).join("\n");
        if (!target) return `ls: no such file or directory: ${path}`;
        return (
          <span>
            <span className="text-[#7cc4ff]">Projects/</span>    About Me.txt    Résumé.pdf
          </span>
        );
      }
      case "cat":
        if (["about", "about me.txt", "~/about me.txt"].includes(resolvedPath)) return notes[0].body.join("\n");
        if (/r[eé]sum[eé]/i.test(path)) return "cat: binary file. Try: resume";
        if (["projects", "~/projects"].includes(resolvedPath)) return "cat: Projects: Is a directory";
        if (directory === "~/Projects" || resolvedPath.startsWith("projects/")) {
          const filename = resolvedPath.replace(/^projects\//, "");
          const project = projects.find((item) => item.name.toLowerCase() === filename);
          if (project) return project.description;
        }
        return path ? `cat: ${path}: No such file or directory` : "usage: cat <file>";
      case "date":
        return new Date().toString();
      case "echo":
        return arg;
      case "clear":
        return CLEAR;
      case "exit":
        closeApp("terminal");
        return null;
      case "sudo":
        if (/^make me a sandwich/i.test(arg)) return "Okay.";
        return `${profile.handle} is not in the sudoers file. This incident will be reported. 😉`;
      case "rm":
        if (!/^-(rf|fr|r)\s+(\/|~|\*|\.)\*?$/.test(arg)) return arg ? `rm: ${args.at(-1)}: Permission denied` : "usage: rm <file>";
        // Shut down and start up again: the desktop comes back exactly as it was built.
        window.setTimeout(() => {
          dispatch({ type: "power", power: "off" });
          dispatch({ type: "power", power: "booting" });
        }, WIPE.length * 260 + 900);
        return <div className="term-staged">{WIPE.map((text, index) => <div key={text} style={{ "--i": index } as CSSProperties}>{text}</div>)}</div>;
      case "neofetch": {
        const files = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
        const kilobytes = Math.round(files.reduce((sum, file) => sum + (file.transferSize || 0), 0) / 1024);
        const seconds = Math.round(performance.now() / 1000);
        const facts = [
          ["OS", dos ? "Windows 98, in a browser tab" : "A Mac, more or less, in a browser tab"],
          ["Host", window.location.host],
          ["Uptime", seconds < 90 ? `${seconds} seconds` : `${Math.round(seconds / 60)} minutes`],
          ["Apps", `${Object.keys(APPS).length}, ${labTools.length} of them from the Lab`],
          ["Work", `${projects.length} case studies, ${notes.length} notes`],
          ["Display", `${window.innerWidth} x ${window.innerHeight} at ${window.devicePixelRatio}x`],
          ["Loaded", `${files.length} files, ${kilobytes} KB over the network this visit`],
          ["Made with", "Next.js, React, raw WebGL and canvas. No UI library."],
          ["Shell", dos ? "COMMAND.COM" : "zsh, allegedly"],
        ];
        return (
          <div className="flex flex-wrap gap-x-5">
            <pre aria-hidden="true" className="font-[inherit] leading-[1.2] text-[#ff8a78]">{MARK}</pre>
            <div>
              <div><span className="text-[#7cc4ff]">{profile.handle}</span>@<span className="text-[#7cc4ff]">{profile.host}</span></div>
              <div className="text-white/40">{"-".repeat(profile.handle.length + profile.host.length + 1)}</div>
              {facts.map(([name, value]) => <div key={name}><Cmd>{name}</Cmd>: {value}</div>)}
            </div>
          </div>
        );
      }
      case "matrix": {
        const host = screenRef.current?.parentElement;
        if (!host || prefersReducedMotion()) return "Wake up. (No rain: this device asks for less motion.)";
        void import("./matrix").then(({ rain }) => rain(host)).catch(() => {});
        return "Wake up… Press any key to stop.";
      }
      case "time-machine":
      case "timemachine":
        if (arg !== "on" && arg !== "off") return `Time Machine is ${timeMachine ? "on" : "off"}. Usage: time-machine on|off`;
        setTimeMachine(arg === "on");
        return arg === "off" ? "Time Machine is off." : `Time Machine is on. ${dos ? "It shows on the Mac desktop: switch back and hover the portrait." : "Hover the portrait on the desktop."}`;
      case "ver":
        return `${profile.name.split(" ")[0]} Windows 98 [Version 4.10.1998]`;
      default:
        return dos ? "Bad command or file name" : `zsh: command not found: ${cmd}`;
    }
  };

  useWindowCommands("terminal", (command) => {
    if (command === "clear") setLines([]);
    if (command === "terminal-help") {
      const help = run("help");
      if (help !== CLEAR) setLines((current) => [...current, line(help)]);
    }
    inputRef.current?.focus();
  });

  const submit = () => {
    const raw = input;
    const result = run(raw);
    const out = dos && typeof result === "string" ? dosWording(result) : result;
    setInput("");
    setCursor(null);
    if (raw.trim()) setHistory((h) => [...h, raw]);
    if (out === CLEAR) {
      setLines([]);
      return;
    }
    setLines((ls) => [...ls, line(raw, prompt), ...(out !== null ? [line(out)] : [])]);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      submit();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!history.length) return;
      if (cursor === null) setScratch(input);
      const i = cursor === null ? history.length - 1 : Math.max(0, cursor - 1);
      setCursor(i);
      setInput(history[i]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (cursor === null) return;
      const i = cursor + 1;
      if (i >= history.length) {
        setCursor(null);
        setInput(scratch);
      } else {
        setCursor(i);
        setInput(history[i]);
      }
    } else if (e.key === "Tab") {
      const typed = input.toLowerCase();
      if (!typed.trim()) return;
      const suggestions = typed.startsWith("open ") ? [...Object.keys(OPENABLE), ...labTools.map((tool) => tool.slug)].map((name) => `open ${name}`)
        : typed.startsWith("cd ") ? ["cd Projects"] : COMMANDS;
      const matches = suggestions.filter((name) => name.toLowerCase().startsWith(typed));
      if (matches.length === 1) {
        e.preventDefault();
        setInput(matches[0] + " ");
      }
    } else if (e.key === "c" && e.ctrlKey && !window.getSelection()?.toString()) {
      e.preventDefault();
      setLines((current) => [...current, line(input + "^C", prompt)]);
      setInput("");
      setCursor(null);
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  };

  return (
    <div
      ref={screenRef}
      className={dos
        ? "dos-screen h-full select-text overflow-y-auto"
        : "h-full select-text overflow-y-auto bg-[#161b26] px-3 py-2.5 font-mono text-[12.5px] leading-[1.55] text-[#e4eaf5]"}
      onClick={() => {
        if (!window.getSelection()?.toString()) inputRef.current?.focus();
      }}
    >
      {/* A log, so screen readers read out what each command prints. */}
      <div role="log" aria-label="Terminal output">
        {lines.map((l) => (
          <div key={l.id} className="whitespace-pre-wrap break-words">
            {l.prompt ? (
              <>
                <span className="text-[#bde8df]">{l.prompt}</span> {l.content}
              </>
            ) : (
              l.content
            )}
          </div>
        ))}
      </div>
      <div className="flex">
        <span className="whitespace-pre text-[#bde8df]">{prompt} </span>
        <input
          ref={inputRef}
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          aria-label="Terminal input"
          className="field-quiet min-w-0 flex-1 bg-transparent text-[#e6e6e6] caret-[#e6e6e6]"
        />
      </div>
      <div ref={endRef} />
    </div>
  );
}

function Cmd({ children }: { children: ReactNode }) {
  return <span className="text-[#ffd479]">{children}</span>;
}

function Row({ c, d }: { c: string; d: string }) {
  return (
    <>
      <Cmd>{c}</Cmd>
      <span className="text-white/60">{d}</span>
    </>
  );
}
