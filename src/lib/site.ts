import site from "../../content/site.json";

/**
 * Where the site lives. Set SITE_URL in the host's environment (for example https://alanna.design);
 * otherwise Vercel's production URL is used, then the url in content/site.json.
 */
const fromEnv = process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
export const siteUrl = (fromEnv || site.url).replace(/\/+$/, "");

export const absoluteUrl = (path = "/") => new URL(path, `${siteUrl}/`).toString();

/**
 * While content/site.json says "draft": true the words are placeholders, so search engines
 * are asked not to index anything. Set it to false when the real content is in.
 */
export const isDraft = site.draft === true;
