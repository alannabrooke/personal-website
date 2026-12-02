"use client";

import { useEffect, useState } from "react";
import { useDesktopActions } from "@/components/desktop/DesktopContext";
import { PixelIcon } from "@/components/desktop/win98/icons";
import { useWindowCommands } from "@/components/desktop/windowCommands";
import { useWindowTitle } from "@/components/desktop/windowTitles";
import { profile } from "@/data/content";
import { inbox, useMailDrafts, useReadMail } from "../mailDrafts";
import {
  WIN_SEP, WinApp, WinButton, WinDetails, WinDialog, WinGlyph, WinStatus, WinStatusField, WinTool, WinToolbar, WinToolSep,
  useExitItem, useHelpMenu, type WinMenu,
} from "./kit";

type Folder = "inbox" | "drafts";
type Row = { id: string; from: string; subject: string; received: string };

/** Mail as Outlook Express: folders, a message list, a preview pane, and a New Message window. */
export function OutlookExpress() {
  const { openApp, isMobile } = useDesktopActions();
  const { drafts, current, setActiveId, compose, updateDraft, deleteDraft, send } = useMailDrafts();
  const [folder, setFolder] = useState<Folder>("inbox");
  const [selected, setSelected] = useState<string | null>(inbox[0].id);
  const [composing, setComposing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [read, markRead] = useReadMail();

  const message = folder === "inbox" ? inbox.find((item) => item.id === selected) : undefined;
  const pickedDraft = folder === "drafts" ? drafts.find((draft) => draft.id === selected) : undefined;
  // A message counts as read once it is in the preview pane, including the one shown at start.
  const shownId = composing ? undefined : message?.id;
  useEffect(() => {
    if (shownId) markRead(shownId);
  }, [shownId, markRead]);
  const isUnread = (id: string) => folder === "inbox" && id !== shownId && !read.includes(id);
  const unread = inbox.filter((item) => item.id !== shownId && !read.includes(item.id)).length;
  useWindowTitle("mail", composing ? `${current.subject || "New Message"}` : `${folder === "inbox" ? "Inbox" : "Drafts"} - Outlook Express`);

  const newMessage = (subject?: string) => {
    compose(subject);
    setComposing(true);
  };
  const openDraft = (id: string) => {
    setActiveId(id);
    setComposing(true);
  };
  const select = (id: string) => {
    setSelected(id);
  };
  const showFolder = (next: Folder) => {
    setFolder(next);
    setSelected(next === "inbox" ? inbox[0].id : drafts[0]?.id ?? null);
  };

  useWindowCommands("mail", (command) => {
    if (command === "new-message") newMessage();
  });

  const exit = useExitItem("mail");
  const help = useHelpMenu("Outlook Express");

  if (composing) {
    const menus: WinMenu[] = [
      {
        label: "&File",
        items: [
          { label: "&Send Message", action: send },
          { label: "Save and &Close", action: () => { setComposing(false); showFolder("drafts"); } },
          WIN_SEP,
          exit,
        ],
      },
      { label: "&Tools", items: [{ label: "&Address Book…", action: () => openApp("contacts") }] },
      help,
    ];
    return (
      <WinApp
        menus={menus}
        face
        className="flex-col"
        toolbar={
          <WinToolbar label="Message">
            <WinTool text icon="send" label="Send" onClick={send} />
            <WinToolSep />
            <WinTool text icon="save" label="Close" onClick={() => { setComposing(false); showFolder("drafts"); }} />
            <WinTool text icon="delete" label="Discard" onClick={() => { deleteDraft(current.id); setComposing(false); showFolder("inbox"); }} />
            <WinTool text icon="addressBook" label="Addresses" onClick={() => openApp("contacts")} className="@max-[380px]:hidden!" />
          </WinToolbar>
        }
        status={<WinStatus><WinStatusField grow>Saved to Drafts as you type. Send opens your own e-mail program.</WinStatusField></WinStatus>}
      >
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={(event) => { event.preventDefault(); send(); }}>
          <div className="oe-headers">
            <span className="oe-header-label"><WinGlyph name="addressBook" />To:</span>
            <span className="win-sunken oe-recipient" title={profile.email}>{profile.name}</span>
            <label htmlFor="oe-subject" className="oe-header-label">Subject:</label>
            <input id="oe-subject" value={current.subject} onChange={(event) => updateDraft({ subject: event.target.value })} />
          </div>
          <div className="win-sunken flex min-h-0 flex-1">
            <textarea
              aria-label="Message"
              value={current.body}
              onChange={(event) => updateDraft({ body: event.target.value })}
              placeholder={`Hi ${profile.name.split(" ")[0]},`}
              className="win-plain oe-body"
            />
          </div>
        </form>
      </WinApp>
    );
  }

  const rows: Row[] = folder === "inbox"
    ? inbox
    : drafts.map((draft) => ({ id: draft.id, from: "You", subject: draft.subject || "(No subject)", received: "Draft" }));
  const menus: WinMenu[] = [
    {
      label: "&File",
      items: [
        { label: "&New Message", action: () => newMessage() },
        { label: "&Open", disabled: !pickedDraft, action: () => pickedDraft && openDraft(pickedDraft.id) },
        { label: "&Delete", disabled: !pickedDraft, action: () => pickedDraft && setConfirmDelete(pickedDraft.id) },
        WIN_SEP,
        exit,
      ],
    },
    {
      label: "&View",
      items: [
        { label: "&Inbox", checked: folder === "inbox", radio: true, action: () => showFolder("inbox") },
        { label: "&Drafts", checked: folder === "drafts", radio: true, action: () => showFolder("drafts") },
      ],
    },
    {
      label: "&Message",
      items: [
        { label: "&New Message", action: () => newMessage() },
        { label: "&Reply to Sender", disabled: !message, action: () => message && newMessage(`Re: ${message.subject}`) },
      ],
    },
    { label: "&Tools", items: [{ label: "&Address Book…", action: () => openApp("contacts") }] },
    help,
  ];

  return (
    <WinApp
      menus={menus}
      face
      className="gap-[3px] pt-[2px]"
      toolbar={
        <WinToolbar label="Standard buttons">
          <WinTool text icon="mail" label="New Mail" onClick={() => newMessage()} />
          <WinToolSep />
          <WinTool text icon="reply" label="Reply" disabled={!message} onClick={() => message && newMessage(`Re: ${message.subject}`)} />
          <WinTool text icon="open" label="Open" disabled={!pickedDraft} onClick={() => pickedDraft && openDraft(pickedDraft.id)} />
          <WinTool text icon="delete" label="Delete" disabled={!pickedDraft} onClick={() => pickedDraft && setConfirmDelete(pickedDraft.id)} />
          <WinToolSep />
          <WinTool text icon="addressBook" label="Addresses" onClick={() => openApp("contacts")} className="@max-[400px]:hidden!" />
        </WinToolbar>
      }
      status={
        <WinStatus>
          <WinStatusField grow>{rows.length} message(s), {folder === "inbox" ? unread : 0} unread</WinStatusField>
          <WinStatusField width={110}>Working Online</WinStatusField>
        </WinStatus>
      }
    >
      {!isMobile && (
        <nav aria-label="Folders" className="oe-folders win-sunken hidden @min-[520px]:block">
          <div className="oe-folders-title">Folders</div>
          <div className="oe-folder" style={{ paddingLeft: 4 }}><span className="block size-4"><PixelIcon name="mail" /></span>Outlook Express</div>
          <div className="oe-folder" style={{ paddingLeft: 18 }}><span className="block size-4"><PixelIcon name="folder" /></span>Local Folders</div>
          <button type="button" className="oe-folder" style={{ paddingLeft: 32 }} aria-current={folder === "inbox" || undefined} onClick={() => showFolder("inbox")}>
            <WinGlyph name="mail" /><span>Inbox{unread > 0 && <b> ({unread})</b>}</span>
          </button>
          <button type="button" className="oe-folder" style={{ paddingLeft: 32 }} aria-current={folder === "drafts" || undefined} onClick={() => showFolder("drafts")}>
            <WinGlyph name="document" /><span>Drafts{drafts.length > 0 && ` (${drafts.length})`}</span>
          </button>
        </nav>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <div role="tablist" aria-label="Folders" className={isMobile ? "oe-folder-tabs flex" : "oe-folder-tabs flex @min-[520px]:hidden"}>
          <button type="button" role="tab" aria-selected={folder === "inbox"} onClick={() => showFolder("inbox")}>Inbox</button>
          <button type="button" role="tab" aria-selected={folder === "drafts"} onClick={() => showFolder("drafts")}>Drafts ({drafts.length})</button>
        </div>
        <div className="flex h-[38%] min-h-[74px] flex-none">
          <WinDetails
            label="Messages"
            rows={rows}
            rowKey={(row) => row.id}
            selected={selected}
            onSelect={select}
            onOpen={(id) => { if (folder === "drafts") openDraft(id); }}
            empty="There are no items in this view."
            columns={[
              { id: "from", label: "From", width: "30%", cell: (row) => (
                <span className={isUnread(row.id) ? "flex items-center gap-1 font-bold" : "flex items-center gap-1"}><WinGlyph name="mail" />{row.from}</span>
              ) },
              { id: "subject", label: "Subject", cell: (row) => <span className={isUnread(row.id) ? "font-bold" : undefined}>{row.subject}</span> },
              { id: "received", label: "Received", width: 72, cell: (row) => row.received },
            ]}
          />
        </div>
        <section aria-label="Preview" className="win-sunken flex min-h-0 flex-1 flex-col">
          {message ? (
            <>
              <header className="oe-preview-head">
                <span><b>From:</b> {message.from}</span>
                <span><b>To:</b> You</span>
                <span className="basis-full"><b>Subject:</b> {message.subject}</span>
              </header>
              <div className="oe-preview-body">
                {message.body.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
                <p><WinButton primary onClick={() => newMessage(`Re: ${message.subject}`)}>Reply</WinButton></p>
              </div>
            </>
          ) : pickedDraft ? (
            <>
              <header className="oe-preview-head">
                <span><b>To:</b> {profile.name}</span>
                <span className="basis-full"><b>Subject:</b> {pickedDraft.subject || "(No subject)"}</span>
              </header>
              <div className="oe-preview-body">
                <p>{pickedDraft.body || "This draft has no text yet."}</p>
                <p><WinButton primary onClick={() => openDraft(pickedDraft.id)}>Continue Writing</WinButton></p>
              </div>
            </>
          ) : (
            <p className="p-3 text-[var(--button-shadow)]">There is no message selected.</p>
          )}
        </section>
      </div>
      {confirmDelete && (
        <WinDialog
          title="Outlook Express"
          icon="question"
          width={320}
          onClose={() => setConfirmDelete(null)}
          buttons={<>
            <WinButton primary onClick={() => { deleteDraft(confirmDelete); setConfirmDelete(null); setSelected(null); }}>Yes</WinButton>
            <WinButton onClick={() => setConfirmDelete(null)}>No</WinButton>
          </>}
        >
          Are you sure you want to permanently delete this draft?
        </WinDialog>
      )}
    </WinApp>
  );
}
