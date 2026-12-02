# Editing the content

Every word on this site lives in the `content/` folder as plain JSON and Markdown. You never need to touch the code to change what the site says.

This guide is written for a person or an AI assistant. Follow it, then run:

```bash
npm run content:check
```

The check reads every file and explains, in plain language, anything that is broken (errors) or still unfinished (warnings). Fix errors before you publish. Warnings are reminders.

> Everything in `content/` right now is **dummy content**. The clients, studios, school, numbers and stories are invented so the site looks complete. Replace all of it. See the [placeholder checklist](#placeholder-checklist).

## The files

```
content/
  site.json          who you are: name, email, bio, links, search description
  projects.json      the list of projects (Finder on the desktop, /work on the pages)
  work/<id>.md       one case study per project, shown at /work/<id>
  writing/<slug>.md  essays, shown at /writing/<slug>
  notes.json         the notes in the Notes app on the desktop
  resume.json        the résumé (Preview on the desktop, /resume on the pages)
  schema/            JSON Schemas, so editors can autocomplete and flag mistakes
```

How names become addresses:

| You write | It appears at |
| --- | --- |
| a project with `"id": "casa-irere"` plus `content/work/casa-irere.md` | `/work/casa-irere` |
| `content/writing/build-the-tiny-tool.md` | `/writing/build-the-tiny-tool` |
| a tool in `src/lab/registry.ts` with `slug: "contrast"` (code, not content) | `/lab/contrast` |

Ids and file names are lowercase words joined by hyphens: `my-project`, not `My Project` or `my_project`. No accents. Changing one changes the address, so avoid renaming after launch.

## House style

- Write in the first person, in short, plain sentences.
- **Never use em dashes.** Use a comma, a full stop, a colon or brackets. The check fails if it finds one.
- Do not invent facts. If you do not know a number, leave the stat out.
- Keep the JSON files short. Every visitor downloads them. Long text belongs in Markdown.

## site.json

One group of fields about you.

```json
{
  "$schema": "./schema/site.schema.json",
  "draft": true,
  "url": "https://example.com",
  "name": "Alanna Brooke",
  "initials": "AB",
  "title": "Designer & Developer",
  "location": "São Paulo, Brazil",
  "email": "hello@example.com",
  "handle": "alanna",
  "host": "macbook",
  "tagline": "I design and build websites, brand systems and small tools.",
  "description": "Alanna Brooke is an independent designer and developer in São Paulo, making fast websites, brand systems and small creative tools for studios and founders.",
  "availability": "Open to new projects, usually booked six weeks out",
  "bio": ["First paragraph.", "Second paragraph.", "Third paragraph."],
  "now": ["Building: ...", "Learning: ...", "Reading: ..."],
  "keywords": ["designer and developer", "brand systems"],
  "socials": [{ "id": "github", "label": "GitHub", "href": "https://github.com/you" }]
}
```

| Field | What it is |
| --- | --- |
| `draft` | `true` or `false`. See [the draft switch](#the-draft-switch). |
| `url` | The site's public address. `https://`, no slash at the end. |
| `name`, `initials` | Your name, and two letters for the avatar. |
| `title` | A short job title. |
| `location` | City and country. |
| `email` | Where the Mail app and contact links write to. |
| `handle`, `host` | The Terminal prompt, shown as `handle@host`. Lowercase, no spaces. |
| `tagline` | One sentence about what you do. 120 characters at most. |
| `description` | The text under your name in search results and link previews. Third person, **150 to 160 characters**. |
| `availability` | A short status line. |
| `bio` | The about text. One string per paragraph, three short paragraphs read well. |
| `now` | Optional. Three short lines about what you are doing now. |
| `keywords` | Optional. Six to ten search phrases. |
| `socials` | Your profile links. Keep the ids `github` and `linkedin`: the desktop icons look them up by id. You can add more. |

## projects.json

A list. The order in the file is the order on the site.

```json
{
  "id": "casa-irere",
  "name": "Casa Irerê",
  "year": "2025",
  "role": "Art direction, design & development",
  "client": "Casa Irerê",
  "description": "A website for a fourteen-room guesthouse on the coast. Every room has its own page, and booking direct takes three taps.",
  "tags": ["Web design", "Development", "Hospitality"],
  "href": "https://example.com",
  "color": "#c9683f",
  "featured": true
}
```

| Field | What it is |
| --- | --- |
| `id` | Lowercase with hyphens. Becomes `/work/<id>` and must match a file `content/work/<id>.md`. |
| `name` | The project's name. |
| `year` | Four digits, in quotes. |
| `role` | What you did. |
| `client` | Optional. Leave the line out for self-initiated work. |
| `description` | One or two sentences. 220 characters at most. |
| `tags` | Two or three labels. Finder turns them into filters, so reuse the same wording across projects. |
| `href` | Optional. A link to the live project. Leave it out if there is none. |
| `color` | A six-digit hex colour. It tints the folder and the case study. Give each project its own. |
| `featured` | Optional. `true` highlights the project. Mark about three. |

## work/&lt;id&gt;.md (case studies)

Each file starts with **front matter** (fields between two lines of `---`), then the story in Markdown.

```markdown
---
title: A guesthouse website that books like a conversation
summary: Casa Irerê is a fourteen-room guesthouse. I rebuilt its website around two questions: which room, and which dates.
services: [Art direction, Web design, Development]
timeline: 10 weeks, 2025
stats: ["41% | more direct bookings", "3 | taps from room to request"]
cover: A terracotta wall with an arched opening onto a turquoise sea
wide: A quiet guesthouse room with a linen bed and open shutters
---

## The brief

The story starts here.
```

| Field | What it is |
| --- | --- |
| `title` | A headline for the page, not the project's name (that comes from projects.json). |
| `summary` | One or two sentences. Used under the headline and in search results. |
| `services` | A list of what you did. |
| `timeline` | How long and when, for example `10 weeks, 2025`. |
| `stats` | Two to four results, each written as `"value | label"`. |
| `cover` | Optional. What the project's tall picture shows, in one plain sentence (its alt text). See "Project pictures" below. |
| `wide` | Optional. The same for the wide picture inside the case study. |

### Project pictures

Each project can have two pictures: a tall one (4:5) for its tile on `/work` and the top of its case study, and a wide one (16:9) inside the case study.

1. Save them as `<id>-cover.png` and `<id>-wide.png` in any folder (`.jpg` and `.webp` work too). About 1200 pixels wide for the tall one and 1600 for the wide one is plenty.
2. Run `node scripts/work-images.mjs <that folder>`. It writes small AVIF and WebP files to `public/work/`.
3. Describe each picture in the case study's front matter, with `cover:` and `wide:`.

A project without a `cover` line, or without the files, gets a generated pattern in its own colour. The current pictures are placeholders made with an image generator.

Front matter rules (the reader is deliberately simple):

- One field per line, written `key: value`. No line breaks inside a value.
- Lists go in square brackets, separated by commas: `[a, b, c]`.
- **A list item cannot contain a comma**, even inside quotes. Write `"1200 | users"`, not `"1,200 | users"`.
- A stat is a value, a `|`, then a label: `"38% | faster checkout"`. Keep the value short (a number or a few characters).

A good case study is 450 to 700 words with sections such as: The brief, The approach, Details that mattered, The result.

## writing/&lt;slug&gt;.md (essays)

The file name is the address. Front matter:

```markdown
---
title: Build the tiny tool
date: 2026-02-17
summary: Some of the most useful things I have made took an afternoon and do exactly one job.
tags: [Tools, Process]
draft: false
---

The essay starts here.
```

| Field | What it is |
| --- | --- |
| `title` | The headline. |
| `date` | The publishing date as `YYYY-MM-DD`. Posts are listed newest first. |
| `summary` | One or two sentences for the list page and search results. |
| `tags` | One to three topics. |
| `draft` | `true` marks a post as unfinished so it is left out of the published site. `false` publishes it. |

## The Markdown you can use

The site has its own small Markdown reader. It supports exactly this:

| Write | Get |
| --- | --- |
| `## Section` and `### Smaller section` | Headings. Do not use a single `#`: the page title comes from `title`. |
| A blank line between blocks of text | Paragraphs |
| `- item` | A bullet list |
| `1. item` | A numbered list |
| `> text` | A pull quote |
| three backticks, the code, three backticks | A code block |
| `---` on its own line | A dividing rule |
| `**bold**`, `*italic*`, `` `code` `` | Inline styles |
| `[label](/work/trama)` or `[label](https://...)` | A link. No spaces or titles inside the brackets. |
| `![What the image shows](/media/work/trama/cover.webp "Optional caption")` | An image with a caption. It must be on a line of its own. |

Not supported: tables, HTML, lists inside lists, footnotes. They show up as plain text, and the check warns you.

Links inside the site start with `/`. The check confirms that every `/work/...`, `/writing/...` and `/lab/...` link leads to a real page.

## notes.json

The notes in the Notes app. The first note in the list is open when the app starts.

```json
{
  "id": "about",
  "title": "About Me",
  "date": "Today",
  "body": ["Hi, I'm {name}", "A second line.", "• A line can start with a bullet."]
}
```

| Field | What it is |
| --- | --- |
| `id` | Lowercase with hyphens. **One note must keep the id `about`**: the menu bar, the dock and the Terminal open it by that id. |
| `title` | The note's title. |
| `date` | A short label shown where a date would be. It can be words, such as `This month`. |
| `body` | One string per line. Plain text only, no Markdown. `{name}` is replaced with your name from site.json. |

## resume.json

```json
{
  "$schema": "./schema/resume.schema.json",
  "summary": "Two sentences about your experience.",
  "experience": [
    {
      "role": "Design Lead",
      "company": "Estúdio Nimbo",
      "period": "2019 – 2022",
      "points": ["One achievement, with a number if you have one.", "Another."]
    }
  ],
  "education": [{ "school": "School name", "degree": "BA, Visual Communication", "period": "2013 – 2017" }],
  "skills": ["Art direction", "TypeScript"]
}
```

The résumé in Preview is one fixed page, so keep it tight: three or four jobs, two or three points each (under 160 characters), ten to fourteen skills. Newest job first.

## Images

There are no content images yet. When you add them:

- Put files in `public/media/work/<id>/` or `public/media/writing/<slug>/` and link them from Markdown with a path that starts at `/media/...`.
- Use **WebP**. Export at 1600 pixels wide for full-width images, 2400 at most. Aim for under 200 kB each.
- Name files in lowercase with hyphens: `booking-flow.webp`.
- Always write alt text (the words between `[` and `]`) that says what the image shows, for people who cannot see it. Not "image of", not the file name.
- Use only images you made or have the right to publish.

The portrait and desktop photos are not content files. They live in `public/portraits/` and `public/photos/` and are listed, with their alt text, in `src/data/content.ts`.

## The draft switch

`"draft": true` in `site.json` means "these words are placeholders". While it is on, the site asks search engines not to index any page (noindex). Nothing else changes: the site looks and works the same.

Set it to `false` only when the real content is in. With `draft` set to `false`, the check turns the placeholder email and url from warnings into errors, so you cannot go live with `hello@example.com` by accident.

The site address can also be set on the host with a `SITE_URL` environment variable, which wins over `url` in site.json.

## Add a project

1. Add a group to `content/projects.json` with a new `id`, for example `river-atlas`.
2. Create `content/work/river-atlas.md`. Copying an existing case study and rewriting it is the quickest way.
3. Run `npm run content:check`.

To remove a project, delete both its group in projects.json and its file in `content/work/`.

## Add a post

1. Create `content/writing/my-new-post.md` with the front matter shown above.
2. Set `draft: true` while you are writing and `draft: false` to publish.
3. Run `npm run content:check`.

## Editor help

The files in `content/schema/` describe every field. `site.json` and `resume.json` point at their schema with a `"$schema"` line. `projects.json` and `notes.json` are lists, and a list has no place for that line, so `.vscode/settings.json` maps all four files to their schemas instead. In VS Code (and editors that read the same setting) you get autocomplete, descriptions on hover and red underlines for mistakes.

## Placeholder checklist

Everything below is invented or unknown and needs replacing before `draft` becomes `false`.

- [ ] `site.json`: `email` (currently `hello@example.com`)
- [ ] `site.json`: `url` (currently `https://example.com`)
- [ ] `site.json`: `socials`: confirm both links are your real profiles
- [ ] `site.json`: `title`, `location`, `tagline`, `description`, `availability`, `bio`, `now`, `keywords`
- [ ] `projects.json`: all six projects (names, clients, years, descriptions, colours)
- [ ] `work/*.md`: all six case studies, including every number in `stats`
- [ ] `writing/*.md`: all four essays
- [ ] `notes.json`: all six notes (keep the id `about`)
- [ ] `resume.json`: summary, all three jobs, education, skills
- [ ] `site.json`: set `"draft": false`
- [ ] `npm run content:check` passes with no errors and no warnings

Not in `content/` (ask a developer or an AI working in the code): the photos and their alt text in `src/data/content.ts`, and the in-jokes inside individual desktop apps.

## A prompt you can paste

Give this to an AI assistant that can edit files in this project. Attach your CV, your notes and anything you have written about your projects.

```text
You are updating the content of my personal website. Attached are my CV and my notes about my work.

1. Read CONTENT.md in the root of the project and follow it exactly. Edit only files inside content/.
2. Replace the dummy content with my real information:
   - content/site.json: my details, tagline, a 150 to 160 character description, bio, now, keywords.
   - content/projects.json and content/work/<id>.md: one entry and one case study per real project. Remove the invented ones.
   - content/resume.json and content/notes.json: from my CV and notes. Keep the note with the id "about".
   - content/writing/: keep only essays I have really written. If I have none, tell me and leave the folder empty.
3. Use only facts from what I gave you. Do not invent clients, numbers, awards, quotes or dates. If something is missing, leave it out and list it as a question for me at the end.
4. Write in the first person, in short plain sentences. Never use em dashes.
5. Leave "draft": true, and leave email and url alone unless I gave you the real ones.
6. Run npm run content:check and fix every error. Then tell me which warnings remain, what you changed, and what you still need from me.
```
