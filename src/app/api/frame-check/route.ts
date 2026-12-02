// Tells the desktop browser (Safari / Internet Explorer) whether a website can be
// shown inside its window. A page cannot see another site's response headers, so
// the server reads them: sites that send X-Frame-Options or a strict
// `frame-ancestors` policy refuse to load in a frame, and the browser offers a
// new tab instead.
//
// The response only ever says yes or no. Nothing from the checked site is passed on.

import { lookup } from "node:dns/promises";
import { request as httpRequest, type IncomingHttpHeaders } from "node:http";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { allowsFraming } from "@/lib/frame-policy";

const MAX_HOPS = 3;
const TIMEOUT_MS = 6000;

/** Addresses that are not the public internet: loopback, private networks, link-local and the like. */
const internal = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3],
] as const) internal.addSubnet(network, prefix, "ipv4");
// ::/96, ::ffff:0:0:0/96, both 64:ff9b ranges, 2001::/32 and 2002::/16 are IPv6 forms that carry an IPv4 address inside them.
for (const [network, prefix] of [
  ["::", 96], ["::ffff:0:0:0", 96], ["64:ff9b::", 96], ["64:ff9b:1::", 48], ["100::", 64], ["2001::", 32], ["2001:db8::", 32], ["2002::", 16],
  ["fc00::", 7], ["fe80::", 10], ["fec0::", 10], ["ff00::", 8],
] as const) internal.addSubnet(network, prefix, "ipv6");

function isInternal(address: string) {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return internal.check(mapped[1], "ipv4");
  return internal.check(address, isIP(address) === 6 ? "ipv6" : "ipv4");
}

type Address = { address: string; family: number };

/**
 * The address to connect to for an ordinary public web page, or null for anything else,
 * so the route cannot be used to reach private machines. The name is looked up once and
 * the request is then pinned to that answer (see `head`): a DNS server that answers
 * differently the second time cannot move the connection to an internal address.
 */
async function publicAddress(url: URL): Promise<Address | null> {
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || url.port) return null;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const family = isIP(host);
  if (family) return isInternal(host) ? null : { address: host, family };
  if (!host.includes(".") || /\.(?:local|localhost|internal|lan|home|test|invalid)$/i.test(host)) return null;
  try {
    const addresses = await lookup(host, { all: true });
    return addresses.length > 0 && addresses.every((entry) => !isInternal(entry.address)) ? addresses[0] : null;
  } catch {
    return null;
  }
}

/** Requests a page from one fixed address and returns its status and headers. The body is never read. */
function head(url: URL, { address, family }: Address, signal: AbortSignal) {
  const pinned: LookupFunction = (_hostname, options, callback) => {
    if (options.all) callback(null, [{ address, family }]);
    else callback(null, address, family);
  };
  return new Promise<{ status: number; headers: IncomingHttpHeaders }>((resolve, reject) => {
    const request = (url.protocol === "https:" ? httpsRequest : httpRequest)(url, {
      lookup: pinned,
      signal,
      headers: { accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8", "user-agent": "Mozilla/5.0 (compatible; frame-check)" },
    }, (response) => {
      resolve({ status: response.statusCode ?? 0, headers: response.headers });
      response.destroy();
    });
    request.on("error", reject);
    request.end();
  });
}

/** A header that was sent more than once, as one comma-separated value. */
const joined = (value: string | string[] | undefined) => (Array.isArray(value) ? value.join(",") : value ?? null);

type Verdict = { frame: true; src: string } | { frame: false; reason: "refused" | "unreachable" | "invalid" };

async function check(url: URL, origin: URL): Promise<Verdict> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    // Redirects are followed by hand so that every stop along the way is checked too.
    for (let hop = 0; hop <= MAX_HOPS; hop++) {
      // The site's own pages always load, and asking for one here would only make the server call itself.
      if (url.origin === origin.origin) return { frame: true, src: url.href };
      const address = await publicAddress(url);
      if (!address) return { frame: false, reason: hop ? "unreachable" : "invalid" };
      const { status, headers } = await head(url, address, signal);
      if (status >= 300 && status < 400 && headers.location) {
        url = new URL(headers.location, url);
        continue;
      }
      // A secure page cannot show an insecure one, so the page has to end up on https.
      if (url.protocol !== "https:") return { frame: false, reason: "refused" };
      return allowsFraming(joined(headers["content-security-policy"]), joined(headers["x-frame-options"]), origin, url)
        ? { frame: true, src: url.href }
        : { frame: false, reason: "refused" };
    }
  } catch {
    // Timed out, refused the connection, or sent a bad redirect.
  }
  return { frame: false, reason: "unreachable" };
}

// The limits below live in this server instance's memory. On serverless hosting each
// instance counts on its own, so they blunt abuse; they are not an exact quota.

/** Recent verdicts, oldest first. A site's framing rules rarely change. */
const verdicts = new Map<string, { verdict: Verdict; expires: number }>();
const MAX_VERDICTS = 500;
const DAY_MS = 86_400_000;

function remember(key: string, verdict: Verdict) {
  verdicts.delete(key);
  if (verdicts.size >= MAX_VERDICTS) verdicts.delete(verdicts.keys().next().value!);
  // A site that could not be reached may be back in a minute.
  verdicts.set(key, { verdict, expires: Date.now() + (verdict.frame || verdict.reason === "refused" ? DAY_MS : 60_000) });
}

/** Each visitor may start this many checks in a row, earning one more every few seconds. */
const BURST = 12;
const REFILL_MS = 4000;
const MAX_VISITORS = 5000;
const visitors = new Map<string, { tokens: number; at: number }>();

function allowed(visitor: string) {
  const now = Date.now();
  const bucket = visitors.get(visitor) ?? { tokens: BURST, at: now };
  bucket.tokens = Math.min(BURST, bucket.tokens + (now - bucket.at) / REFILL_MS);
  bucket.at = now;
  if (visitors.size >= MAX_VISITORS && !visitors.has(visitor)) visitors.clear();
  visitors.set(visitor, bucket);
  if (bucket.tokens < 1) return false;
  bucket.tokens -= 1;
  return true;
}

const answer = (verdict: Verdict, status: number, cache: string) =>
  Response.json(verdict, { status, headers: { "cache-control": cache } });
const invalid: Verdict = { frame: false, reason: "invalid" };

export async function GET(request: Request) {
  const here = new URL(request.url);
  // Only the site's own pages may ask. Browsers label every request and pages cannot change
  // the label, so another website cannot use its visitors to make this server fetch addresses.
  // Browsers too old to send the label are recognised by the page the request came from.
  const site = request.headers.get("sec-fetch-site");
  const referer = request.headers.get("referer");
  const sameOrigin = site ? site === "same-origin" : referer !== null && URL.canParse(referer) && new URL(referer).origin === here.origin;
  if (!sameOrigin) return answer(invalid, 403, "no-store");

  const address = here.searchParams.get("url") ?? "";
  if (!address || address.length > 2048 || !URL.canParse(address)) return answer(invalid, 400, "no-store");
  const url = new URL(address);
  const key = url.href;
  const known = verdicts.get(key);
  let verdict = known && known.expires > Date.now() ? known.verdict : null;
  if (!verdict) {
    // Scripts can fake the label above, so each visitor also gets a small allowance of fresh checks.
    const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    if (!allowed(visitor)) return answer({ frame: false, reason: "unreachable" }, 429, "no-store");
    verdict = await check(url, here);
    remember(key, verdict);
  }
  return answer(verdict, 200, verdict.frame || verdict.reason === "refused" ? "public, max-age=3600, s-maxage=86400" : "public, max-age=60");
}
