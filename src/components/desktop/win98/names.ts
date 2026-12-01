import type { AppId } from "../types";

/** What the built-in apps are called on the Windows 98 desktop. */
export const WIN98_NAMES: Partial<Record<AppId, string>> = {
  finder: "Explorer",
  notes: "Notepad",
  mail: "Mail",
  preview: "Document Viewer",
  photos: "Pictures",
  terminal: "MS-DOS Prompt",
  linkedin: "Internet",
  trash: "Recycle Bin",
  launchpad: "Programs",
  settings: "Control Panel",
  about: "About This Site",
};
