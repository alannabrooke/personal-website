# personal-website

My personal website, built as a macOS-style desktop in the browser with **Next.js** and **Tailwind CSS**.

Visitors land on a desktop with a menu bar, a dock and draggable windows:

| App | What it shows |
| --- | --- |
| **Notes** | About me, what I'm doing now, skills, fun facts (opens on load) |
| **Finder** | Projects, with icon/list views, search, and tag filters |
| **Preview** | Résumé |
| **Mail** | A contact form that opens the visitor's email app |
| **Terminal** | Type `help` for commands (`about`, `projects`, `open finder`, …) |

Windows can be dragged, resized, minimized to the dock, zoomed and closed. The menu bar has working menus and a live clock. On phones, windows open full screen.

Beside the desktop there are plain, indexable pages for people in a hurry and for search engines: `/about`, `/work`, `/writing`, `/lab` and `/resume`.

## Edit the content

All the words live in the **`content/`** folder as plain JSON and Markdown: who I am (`site.json`), projects and their case studies, essays, the notes in the Notes app and the résumé. No code changes are needed to update them.

**[CONTENT.md](CONTENT.md)** explains every file and field, and ends with a prompt you can paste into an AI assistant. After any edit, run:

```bash
npm run content:check
```

It lists anything broken or still placeholder, in plain language. The content that ships today is dummy text, and `"draft": true` in `content/site.json` keeps search engines away until it is replaced.

Two things are still set in code:

- **App icons:** put an image in `public/icons/` and point to it in `customIcons` in `src/data/content.ts` (see `public/icons/README.md`).
- **Résumé PDF:** add `public/resume.pdf` and set `RESUME_PDF` in `src/components/apps/Preview.tsx` to `"/resume.pdf"`.

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Project layout

```
content/                 every word on the site (see CONTENT.md)
  site.json, projects.json, notes.json, resume.json
  work/<id>.md           case studies
  writing/<slug>.md      essays
  schema/                JSON Schemas for editor autocomplete
scripts/content-check.mjs   npm run content:check
src/
  app/(desktop)/         the desktop at /
  app/(site)/            plain pages: /about /work /writing /lab /resume
  data/content.ts        types for the JSON in content/
  lib/content/           reads the Markdown on the server
  lib/site.ts            site address and the draft switch
  lab/                   the Lab: small creative tools, each a page at /lab/<slug> and a desktop app
  components/desktop/    menu bar, dock, windows, wallpaper portrait
  components/apps/       Finder, Notes, Mail, Preview, Terminal and the other apps
```

The desktop and the pages read the same content, so a project edited once changes in Finder and at `/work/<id>`.

## Deploy

Works on any Next.js host. The simplest option is [Vercel](https://vercel.com/new): import this repo and deploy. Netlify and Cloudflare Pages also work with private repos on their free plans.
