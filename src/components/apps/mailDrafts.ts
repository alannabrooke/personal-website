"use client";

import { useCallback, useState } from "react";
import { profile, socials } from "@/data/content";
import { useLibraryStorage } from "./library/storage";

/** Message drafts, kept in this browser. Shared by Mail (Mac) and Outlook Express (Windows). */
export type Draft = { id: string; subject: string; body: string };

const DRAFT_KEY = "portfolio.mail-drafts.v1";
let inMemoryDrafts: Draft[] = [];
let memoryOnly = false;

function readDrafts(): Draft[] {
  if (memoryOnly) return inMemoryDrafts;
  try {
    const value: unknown = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((draft): draft is Draft =>
      draft && typeof draft.id === "string" && typeof draft.subject === "string" && typeof draft.body === "string",
    ) : [];
  } catch {
    return inMemoryDrafts;
  }
}

function writeDrafts(next: Draft[]) {
  inMemoryDrafts = next;
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
    memoryOnly = false;
  } catch {
    memoryOnly = true;
  }
}

export function useMailDrafts() {
  const [drafts, setDrafts] = useState(readDrafts);
  const [activeId, setActiveId] = useState(() => drafts[0]?.id ?? crypto.randomUUID());
  const current = drafts.find((draft) => draft.id === activeId) ?? { id: activeId, subject: "", body: "" };

  /** Starts a new message (optionally with a subject, for replies) and returns its id. */
  const compose = (subject = "") => {
    // Replying twice continues the reply already started, so empty copies do not pile up.
    const untouched = subject ? readDrafts().find((draft) => draft.subject === subject && !draft.body) : undefined;
    if (untouched) {
      setActiveId(untouched.id);
      return untouched.id;
    }
    const id = crypto.randomUUID();
    setActiveId(id);
    if (subject) {
      const next = [{ id, subject, body: "" }, ...readDrafts()];
      setDrafts(next);
      writeDrafts(next);
    }
    return id;
  };
  /** Empty drafts are dropped, so the list only holds messages with something in them. */
  const updateDraft = (changes: Partial<Pick<Draft, "subject" | "body">>) => {
    const stored = readDrafts();
    const edited = { ...(stored.find((draft) => draft.id === activeId) ?? current), ...changes };
    const remaining = stored.filter((draft) => draft.id !== activeId);
    const next = edited.subject || edited.body ? [edited, ...remaining] : remaining;
    setDrafts(next);
    writeDrafts(next);
  };
  const deleteDraft = (id: string) => {
    const next = readDrafts().filter((draft) => draft.id !== id);
    setDrafts(next);
    writeDrafts(next);
    if (id === activeId) setActiveId(next[0]?.id ?? crypto.randomUUID());
  };
  /** Hands the message to the visitor's own email program. */
  const send = () => {
    const params = new URLSearchParams({ subject: current.subject || "Hello!", body: current.body });
    window.location.href = `mailto:${profile.email}?${params.toString().replace(/\+/g, "%20")}`;
  };

  return { drafts, current, activeId, setActiveId, compose, updateDraft, deleteDraft, send };
}

const nothingRead: string[] = [];

/** Which inbox messages have been opened, remembered in this browser. */
export function useReadMail() {
  const [read, setRead] = useLibraryStorage("mail-read", nothingRead);
  const markRead = useCallback((id: string) => setRead((ids) => ids.includes(id) ? ids : [...ids, id]), [setRead]);
  return [read, markRead] as const;
}

const firstName = profile.name.split(" ")[0];

/** The messages waiting in the inbox: a welcome from the site's owner. */
export const inbox = [
  {
    id: "welcome",
    from: profile.name,
    subject: "Welcome! Read me first",
    received: "Today",
    body: [
      "Hi there,",
      `Thanks for visiting my site. I'm a ${profile.title.toLowerCase()} based in ${profile.location}. ${profile.tagline}`,
      "The fastest way to reach me is to write a new message here. When you send it, it opens in your own email program, already addressed to me.",
      `Talk soon,\n${firstName}`,
    ],
  },
  {
    id: "elsewhere",
    from: profile.name,
    subject: "Where to find me online",
    received: "Today",
    body: [
      "A few other places you can find my work:",
      socials.map((social) => `${social.label}: ${social.href}`).join("\n"),
      "My résumé is on the desktop, and the Projects folder has the things I have designed and built.",
      firstName,
    ],
  },
];
export type InboxMessage = (typeof inbox)[number];
