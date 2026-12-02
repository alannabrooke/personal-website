import site from "../../content/site.json";

/**
 * Where the site lives. Set SITE_URL in the host's environment (for example https://alanna.design);
 * otherwise Vercel's production URL is used, then the url in content/site.json.
 */
const fromEnv = process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
export const siteUrl = (fromEnv || site.url).replace(/\/+$/, "");

/**
 * While content/site.json says "draft": true the words are placeholders, so search engines
 * are asked not to index anything. Set it to false when the real content is in.
 */
export const isDraft = site.draft === true;

// A finished site must not go out with links, canonicals and preview images pointing at a
// placeholder address. This stops the production build, which is where it would be published.
if (!isDraft && process.env.NODE_ENV === "production") {
  const real = URL.canParse(siteUrl) && new URL(siteUrl).protocol === "https:" && !/(^|\.)example\.(com|org|net)$|^localhost$/i.test(new URL(siteUrl).hostname);
  if (!real) {
    throw new Error(`The site address is "${siteUrl}", which is not a real https address. Set "url" in content/site.json (or SITE_URL on the host) before building with "draft": false.`);
  }
}

export const absoluteUrl = (path = "/") => new URL(path, `${siteUrl}/`).toString();
