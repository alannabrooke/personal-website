"use client";

import { ChevronLeft, FileText, Inbox, PanelLeft, Reply, Send, SquarePen, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import { useWindowCommands } from "@/components/desktop/windowCommands";
import { profile } from "@/data/content";
import { cx } from "@/lib/cx";
import { SourceHeading, SourceItem, SourceRail } from "./library/ui";
import { inbox, useMailDrafts, useReadMail } from "./mailDrafts";
import { ToolButton, Toolbar } from "./ui";

type Mailbox = "inbox" | "drafts";

/** Mail: an inbox with a welcome from the site's owner, drafts kept in this browser, and a composer. */
export function MailApp() {
  const { isMobile } = useDesktopActions();
  const { drafts, current, setActiveId, compose, updateDraft, deleteDraft, send } = useMailDrafts();
  const [read, markRead] = useReadMail();
  const [mailbox, setMailbox] = useState<Mailbox>("inbox");
  const [selected, setSelected] = useState<string | null>(isMobile ? null : inbox[0].id);
  const [composing, setComposing] = useState(false);
  const [sidebar, setSidebar] = useState(true);
  // What the line under the composer says: its usual note, a missing message, or that the email app is opening.
  const [notice, setNotice] = useState<"empty" | "sent" | null>(null);
  const bodyField = useRef<HTMLTextAreaElement>(null);
  const formId = useId();
  const noteId = useId();
  const sendMessage = () => {
    if (current.body.trim()) {
      setNotice("sent");
      send();
    } else {
      setNotice("empty");
      bodyField.current?.focus();
    }
  };

  const message = mailbox === "inbox" && !composing ? inbox.find((item) => item.id === selected) : undefined;
  // A message counts as read once it is on screen, including the one shown when Mail opens.
  const shownId = message?.id;
  useEffect(() => {
    if (shownId) markRead(shownId);
  }, [shownId, markRead]);
  const unread = inbox.filter((item) => !read.includes(item.id) && item.id !== message?.id).length;
  const rows = mailbox === "inbox"
    ? inbox.map((item) => ({ id: item.id, from: item.from, subject: item.subject, preview: item.body.slice(1).join(" "), when: item.received, unread: !read.includes(item.id) && item.id !== message?.id }))
    : drafts.map((draft) => ({ id: draft.id, from: `To: ${profile.name}`, subject: draft.subject || "No Subject", preview: draft.body || "This message has no content.", when: "Draft", unread: false }));
  // Phones show one pane at a time: the list, or the open message.
  const showList = !isMobile || (!composing && !message);
  const showReader = !isMobile || composing || Boolean(message);

  const startMessage = (subject?: string) => {
    compose(subject);
    setComposing(true);
    setNotice(null);
  };
  const open = (id: string) => {
    setSelected(id);
    if (mailbox === "inbox") {
      setComposing(false);
    } else {
      setActiveId(id);
      setComposing(true);
    }
  };
  const showMailbox = (next: Mailbox) => {
    setMailbox(next);
    setComposing(false);
    setSelected(next === "inbox" && !isMobile ? inbox[0].id : null);
  };
  const back = () => {
    setComposing(false);
    setSelected(null);
  };

  useWindowCommands("mail", (command) => {
    if (command === "new-message") startMessage();
  });

  return (
    <div className="app-ref @container flex h-full flex-col">
      <Toolbar inset className="border-b border-[var(--app-line)] bg-[var(--app-chrome)]">
        {isMobile && !showList ? (
          <ToolButton label="Back to mailbox" onClick={back}><ChevronLeft className="size-5" /></ToolButton>
        ) : (
          <ToolButton label={sidebar ? "Hide Mailboxes" : "Show Mailboxes"} pressed={sidebar} onClick={() => setSidebar(!sidebar)} className="max-[529px]:hidden">
            <PanelLeft className="size-4" />
          </ToolButton>
        )}
        <div className="mr-auto min-w-0 flex-1 leading-tight">
          <div className="truncate text-[13px] font-bold text-black/85">{composing ? current.subject || "New Message" : mailbox === "inbox" ? "Inbox" : "Drafts"}</div>
          <div className="truncate text-[11px] text-[var(--app-muted)]">
            {composing ? "Saved to Drafts" : mailbox === "inbox" ? `${inbox.length} messages${unread ? `, ${unread} unread` : ""}` : `${drafts.length} ${drafts.length === 1 ? "draft" : "drafts"}`}
          </div>
        </div>
        {composing && (
          <ToolButton label="Delete Draft" onClick={() => { deleteDraft(current.id); back(); }}><Trash2 className="size-4" /></ToolButton>
        )}
        {message && <ToolButton label="Reply" onClick={() => startMessage(`Re: ${message.subject}`)}><Reply className="size-4" /></ToolButton>}
        <ToolButton label="New Message" onClick={() => startMessage()}><SquarePen className="size-4" /></ToolButton>
        {composing && (
          <button type="submit" form={formId} aria-label="Send" title="Send with your email app" className="flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-[var(--app-accent)] px-2.5 text-[12px] font-medium text-white hover:brightness-95">
            <Send className="size-3.5" />
            <span className="max-sm:hidden">Send</span>
          </button>
        )}
      </Toolbar>

      <div className="flex min-h-0 flex-1 flex-col @min-[530px]:flex-row">
        {sidebar && showList && (
          <SourceRail label="Mailboxes" className="@min-[530px]:w-40">
            <SourceHeading>Favorites</SourceHeading>
            <SourceItem selected={mailbox === "inbox"} icon={<Inbox className="size-4" />} onClick={() => showMailbox("inbox")}>
              Inbox{unread > 0 && <span className="ml-1.5 text-[var(--app-muted)]">{unread}</span>}
            </SourceItem>
            <SourceItem selected={mailbox === "drafts"} icon={<FileText className="size-4" />} onClick={() => showMailbox("drafts")}>
              Drafts{drafts.length > 0 && <span className="ml-1.5 text-[var(--app-muted)]">{drafts.length}</span>}
            </SourceItem>
          </SourceRail>
        )}

        {showList && (
          <ul aria-label="Messages" className={cx("min-h-0 shrink-0 overflow-y-auto bg-white p-1.5", isMobile ? "flex-1" : "max-h-44 border-b border-[var(--app-line)] @min-[530px]:max-h-none @min-[530px]:w-[36%] @min-[530px]:max-w-72 @min-[530px]:min-w-48 @min-[530px]:border-r @min-[530px]:border-b-0")}>
            {rows.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-[var(--app-muted)]">No drafts. Messages you start are kept here.</li>}
            {rows.map((row) => {
              const active = composing ? row.id === current.id : row.id === selected;
              return (
                <li key={row.id}>
                  <button
                    type="button"
                    aria-current={active || undefined}
                    onClick={() => open(row.id)}
                    className={cx("relative block w-full rounded-lg py-2 pr-3 pl-6 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--app-accent)]", active ? "bg-[var(--app-accent)] text-white" : "hover:bg-black/[0.04]")}
                  >
                    {row.unread && <><span aria-hidden="true" className="absolute top-3.5 left-2 size-2 rounded-full bg-[#0a7aff]" /><span className="sr-only">Unread. </span></>}
                    <span className="flex items-baseline gap-2">
                      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{row.from}</span>
                      <span className={cx("shrink-0 text-[11px]", active ? "text-white/80" : "text-[var(--app-muted)]")}>{row.when}</span>
                    </span>
                    <span className="block truncate text-[12px]">{row.subject}</span>
                    <span className={cx("line-clamp-2 text-[12px] leading-[16px]", active ? "text-white/80" : "text-[var(--app-muted)]")}>{row.preview}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {showReader && (composing ? (
          // Only the composer is a form, so nothing else in Mail can send by accident.
          <form id={formId} noValidate className="flex min-h-0 min-w-0 flex-1 flex-col bg-white" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
            <p className="mx-5 flex shrink-0 items-center gap-2 border-b border-[var(--app-line)] py-2.5">
              <span className="text-[13px] text-[var(--app-muted)]">To:</span>
              <span title={profile.email} className="max-w-full truncate rounded-md bg-[#dce9fc] px-2 py-0.5 text-[12px] font-medium text-[#0a59c4]">{profile.name}<span className="sr-only"> ({profile.email})</span></span>
            </p>
            <label className="mx-5 flex shrink-0 items-center gap-2 border-b border-[var(--app-line)] py-2.5">
              <span className="text-[13px] text-[var(--app-muted)]">Subject:</span>
              <input
                value={current.subject}
                onChange={(event) => updateDraft({ subject: event.target.value })}
                // Return moves on to the message, as in a mail app. It never sends.
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  bodyField.current?.focus();
                }}
                className="field-quiet min-w-0 flex-1 bg-transparent text-[13px]"
              />
            </label>
            <textarea
              ref={bodyField}
              aria-label="Message"
              aria-required="true"
              aria-invalid={notice === "empty" || undefined}
              aria-describedby={noteId}
              value={current.body}
              onChange={(event) => { updateDraft({ body: event.target.value }); setNotice(null); }}
              placeholder={`Hi ${profile.name.split(" ")[0]},`}
              className="field-quiet min-h-0 flex-1 resize-none bg-transparent px-5 py-4 text-[14px] leading-relaxed placeholder:text-[#6e6e73]"
            />
            <p id={noteId} aria-live="polite" className={cx("shrink-0 border-t border-[var(--app-line)] px-5 py-2 text-[11px]", notice === "empty" ? "font-medium text-[#b3261e]" : "text-[var(--app-muted)]")}>
              {notice === "empty" ? "Write a message before sending."
                : notice === "sent" ? `Opening your email app. If nothing opens, write to ${profile.email}.`
                : "Drafts are saved in this browser. Send hands the message to your own email app."}
            </p>
          </form>
        ) : message ? (
          <article className="min-h-0 min-w-0 flex-1 select-text overflow-y-auto bg-white px-6 py-5">
            <header className="flex items-start gap-3 border-b border-[var(--app-line)] pb-4">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-linear-to-b from-[#a8adb8] to-[#7d828e] text-[15px] font-semibold text-white">{profile.initials}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{message.from}</span>
                  <span className="shrink-0 text-[11px] text-[var(--app-muted)]">{message.received}</span>
                </div>
                <h1 className="text-[13px]">{message.subject}</h1>
                <p className="text-[12px] text-[var(--app-muted)]">To: You</p>
              </div>
            </header>
            <div className="max-w-[62ch] space-y-3.5 pt-4 text-[14px] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">
              {message.body.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
            </div>
            <button type="button" onClick={() => startMessage(`Re: ${message.subject}`)} className="mt-6 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--app-accent)] px-3.5 text-[13px] font-medium text-white hover:brightness-95">
              <Reply className="size-4" />Reply
            </button>
          </article>
        ) : (
          <div className="grid min-w-0 flex-1 place-items-center bg-white text-[15px] font-medium text-black/60">No Message Selected</div>
        ))}
      </div>
    </div>
  );
}
