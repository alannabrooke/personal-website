@AGENTS.md

# Working on this site

- **Preview:** `.claude/launch.json` defines the `personal-website` dev server (`npm run dev`, port 3000). After any change that shows in the browser, open it with the preview tools (`preview_start` with name `personal-website`), check it there, and leave it open so Alanna can click through.
- **Branches:** start each task on a new branch from `main` and open a pull request into `main`.
- **Speed and SEO:** this becomes a real public site, so keep it compact and fast. Prefer lightweight UI over heavy libraries, keep large apps code-split, and keep data that small widgets need in small modules (see `src/components/apps/library/shared.ts`).
- **Before finishing:** run `npm run lint` and `npx tsc --noEmit`.
