// Tells the desktop browser (Safari / Internet Explorer) whether a website can be
// shown inside its window. A page cannot see another site's response headers, so
// the server reads them: sites that send X-Frame-Options or a strict
// `frame-ancestors` policy refuse to load in a frame, and the browser offers a
// new tab instead.
//
// The response only ever says yes or no. Nothing from the checked site is passed on.

import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

const MAX_HOPS = 4;
const TIMEOUT_MS = 6000;

/** Addresses that are not the public internet: loopback, private networks, link-local and the like. */
const internal = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3],
] as const) internal.addSubnet(network, prefix, "ipv4");
// The first, 2001:: and 2002:: ranges are IPv6 forms that carry an IPv4 address inside them.
for (const [network, prefix] of [["::", 96], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["64:ff9b::", 96], ["2001::", 32], ["2002::", 16]] as const) internal.addSubnet(network, prefix, "ipv6");

function isInternal(address: string) {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return internal.check(mapped[1], "ipv4");
  return internal.check(address, isIP(address) === 6 ? "ipv6" : "ipv4");
}

/** Only ordinary public web addresses are checked, so the route cannot be used to reach private machines. */
async function isPublic(url: URL) {
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (url.username || url.password || url.port) return false;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return !isInternal(host);
  if (!host.includes(".") || /\.(?:local|localhost|internal|lan|home|test|invalid)$/i.test(host)) return false;
  try {
    const addresses = await lookup(host, { all: true });
    return addresses.length > 0 && addresses.every((entry) => !isInternal(entry.address));
  } catch {
    return false;
  }
}

/** Whether one `frame-ancestors` source, such as `https://*.example.com`, covers a page on `origin`. */
function sourceCovers(source: string, origin: URL, target: URL) {
  if (source === "*") return true;
  if (source === "'self'") return target.origin === origin.origin;
  if (/^[a-z][a-z0-9+.-]*:$/.test(source)) return source === origin.protocol;
  const parts = /^(?:([a-z][a-z0-9+.-]*):\/\/)?(\*\.)?([^:/']+)(?::(\d+|\*))?(?:\/.*)?$/.exec(source);
  if (!parts) return false;
  const [, scheme, wildcard, host, port] = parts;
  if (scheme && `${scheme}:` !== origin.protocol) return false;
  if (port !== "*" && (port ?? "") !== origin.port && !(port === (origin.protocol === "https:" ? "443" : "80") && !origin.port)) return false;
  return wildcard ? origin.hostname.endsWith(`.${host}`) : host === "*" || host === origin.hostname;
}

/** Whether the response headers let a page on `origin` show the page at `target` in a frame. */
function allowsFraming(headers: Headers, origin: URL, target: URL) {
  let ruled = false;
  // Several policies can arrive joined by commas, and every one of them has to agree.
  for (const policy of (headers.get("content-security-policy") ?? "").split(",")) {
    const directive = policy.split(";").map((part) => part.trim().toLowerCase().split(/\s+/)).find((words) => words[0] === "frame-ancestors");
    if (!directive) continue;
    ruled = true;
    if (!directive.slice(1).some((source) => sourceCovers(source, origin, target))) return false;
  }
  // Browsers ignore X-Frame-Options when frame-ancestors is sent, and ignore values other than these two.
  if (ruled) return true;
  const options = (headers.get("x-frame-options") ?? "").toLowerCase().split(",").map((value) => value.trim());
  return !options.some((value) => value === "deny" || (value === "sameorigin" && target.origin !== origin.origin));
}

type Verdict = { frame: true; src: string } | { frame: false; reason: "refused" | "unreachable" | "invalid" };

async function check(address: string, origin: URL): Promise<Verdict> {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return { frame: false, reason: "invalid" };
  }
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    // Redirects are followed by hand so that every stop along the way is checked too.
    for (let hop = 0; hop <= MAX_HOPS; hop++) {
      if (!await isPublic(url)) return { frame: false, reason: hop ? "unreachable" : "invalid" };
      const response = await fetch(url, {
        redirect: "manual",
        signal,
        headers: { accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8", "user-agent": "Mozilla/5.0 (compatible; frame-check)" },
      });
      void response.body?.cancel().catch(() => {});
      const next = response.status >= 300 && response.status < 400 ? response.headers.get("location") : null;
      if (next) {
        url = new URL(next, url);
        continue;
      }
      // A secure page cannot show an insecure one, so the page has to end up on https.
      if (url.protocol !== "https:") return { frame: false, reason: "refused" };
      return allowsFraming(response.headers, origin, url) ? { frame: true, src: url.href } : { frame: false, reason: "refused" };
    }
  } catch {
    // Timed out, refused the connection, or sent a bad redirect.
  }
  return { frame: false, reason: "unreachable" };
}

export async function GET(request: Request) {
  // Only the site's own pages may ask. Browsers label every request, so another
  // website cannot use its visitors to make this server fetch addresses.
  const from = request.headers.get("sec-fetch-site");
  if (from && from !== "same-origin") return Response.json({ frame: false, reason: "invalid" } satisfies Verdict, { status: 403 });
  const here = new URL(request.url);
  const address = here.searchParams.get("url") ?? "";
  if (!address || address.length > 2048) return Response.json({ frame: false, reason: "invalid" } satisfies Verdict, { status: 400 });
  const verdict = await check(address, here);
  return Response.json(verdict, {
    // A site's framing rules rarely change, so repeat visits are answered from cache.
    headers: { "cache-control": verdict.frame || verdict.reason === "refused" ? "public, max-age=3600, s-maxage=86400" : "public, max-age=60" },
  });
}
