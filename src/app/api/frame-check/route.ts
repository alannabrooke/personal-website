// Tells the desktop browser (Safari / Internet Explorer) whether a website can be
// shown inside its window. A page cannot see another site's response headers, so
// the server reads them: sites that send X-Frame-Options or a strict
// `frame-ancestors` policy refuse to load in a frame, and the browser offers a
// new tab instead.
//
// The response only ever says yes or no. Nothing from the checked site is passed on.

import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { allowsFraming } from "@/lib/frame-policy";

const MAX_HOPS = 3;
const TIMEOUT_MS = 6000;
/** A name with many addresses is tried on this many of them before giving up. */
const MAX_ADDRESSES = 3;
/** Name lookups still waiting on the resolver, including ones whose check has already timed out. */
const MAX_LOOKUPS = 24;
let lookups = 0;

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
 * Cloudflare Workers cannot look names up or open a connection to a chosen address, so there
 * the page is requested with fetch (see `headFetch`). A Worker runs on Cloudflare's network,
 * not next to the site's own machines, and its fetch only reaches the public internet.
 */
const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

/** Rejects when the check's time is up, so nothing waits past the deadline. */
const expired = (signal: AbortSignal) => new Promise<never>((_resolve, reject) => {
  if (signal.aborted) reject(signal.reason);
  else signal.addEventListener("abort", () => reject(signal.reason), { once: true });
});

/**
 * The addresses to connect to for an ordinary public web page, or null for anything else,
 * so the route cannot be used to reach private machines. The name is looked up once and
 * the request is then pinned to those answers (see `head`): a DNS server that answers
 * differently the second time cannot move the connection to an internal address.
 * Throws if the lookup outlasts the deadline.
 */
async function publicAddresses(url: URL, signal: AbortSignal): Promise<Address[] | null> {
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || url.port) return null;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const family = isIP(host);
  if (family) return isInternal(host) ? null : [{ address: host, family }];
  if (!host.includes(".") || /\.(?:local|localhost|internal|lan|home|test|invalid)$/i.test(host)) return null;
  if (onWorkers) return []; // nothing to pin: `headFetch` asks by name
  // A lookup cannot be cancelled. If the resolver stalls, the ones left waiting are counted
  // here until they really finish, and no more are started while too many are outstanding.
  if (lookups >= MAX_LOOKUPS) throw new Error("Too many name lookups are waiting");
  lookups += 1;
  const pending = lookup(host, { all: true }).finally(() => {
    lookups -= 1;
  });
  pending.catch(() => {});
  let addresses: Address[];
  try {
    addresses = await Promise.race([pending, expired(signal)]);
  } catch (error) {
    if (signal.aborted) throw error;
    return null;
  }
  return addresses.length > 0 && addresses.every((entry) => !isInternal(entry.address)) ? addresses.slice(0, MAX_ADDRESSES) : null;
}

/** What the check needs from a response: the status, where a redirect points, and the two framing headers. */
type Head = { status: number; location: string | null; policy: string | null; frameOptions: string | null };

/** A header that was sent more than once, as one comma-separated value. */
const joined = (value: string | string[] | undefined) => (Array.isArray(value) ? value.join(",") : value ?? null);

const REQUEST_HEADERS = { accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8", "user-agent": "Mozilla/5.0 (compatible; frame-check)" };

/** Requests a page from one fixed address and returns its status and headers. The body is never read. */
function head(url: URL, { address, family }: Address, signal: AbortSignal) {
  const pinned: LookupFunction = (_hostname, options, callback) => {
    if (options.all) callback(null, [{ address, family }]);
    else callback(null, address, family);
  };
  return new Promise<Head>((resolve, reject) => {
    const request = (url.protocol === "https:" ? httpsRequest : httpRequest)(url, {
      lookup: pinned,
      signal,
      headers: REQUEST_HEADERS,
    }, (response) => {
      const { headers } = response;
      resolve({
        status: response.statusCode ?? 0,
        location: headers.location ?? null,
        policy: joined(headers["content-security-policy"]),
        frameOptions: joined(headers["x-frame-options"]),
      });
      response.destroy();
    });
    request.on("error", reject);
    request.end();
  });
}

/** Tries each address in turn, so one dead server does not hide a site that has others. */
async function headAny(url: URL, addresses: Address[], signal: AbortSignal) {
  let failure: unknown;
  for (const address of addresses) {
    try {
      return await head(url, address, signal);
    } catch (error) {
      failure = error;
      if (signal.aborted) break;
    }
  }
  throw failure;
}

/** The same request on Cloudflare Workers. Redirects are not followed here either, and the body is dropped unread. */
async function headFetch(url: URL, signal: AbortSignal): Promise<Head> {
  const response = await fetch(url, { redirect: "manual", signal, headers: REQUEST_HEADERS });
  void response.body?.cancel().catch(() => {});
  const { headers } = response;
  return { status: response.status, location: headers.get("location"), policy: headers.get("content-security-policy"), frameOptions: headers.get("x-frame-options") };
}

type Verdict = { frame: true; src: string } | { frame: false; reason: "refused" | "unreachable" | "invalid" };

async function check(url: URL, origin: URL): Promise<Verdict> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    // Redirects are followed by hand so that every stop along the way is checked too.
    for (let hop = 0; hop <= MAX_HOPS; hop++) {
      // The site's own pages always load, and asking for one here would only make the server call itself.
      if (url.origin === origin.origin) return { frame: true, src: url.href };
      const addresses = await publicAddresses(url, signal);
      if (!addresses) return { frame: false, reason: hop ? "unreachable" : "invalid" };
      const { status, location, policy, frameOptions } = onWorkers ? await headFetch(url, signal) : await headAny(url, addresses, signal);
      if (status >= 300 && status < 400 && location) {
        url = new URL(location, url);
        continue;
      }
      // A secure page cannot show an insecure one, so the page has to end up on https.
      if (url.protocol !== "https:") return { frame: false, reason: "refused" };
      return allowsFraming(policy, frameOptions, origin, url)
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

/** Recent verdicts, oldest first. A site's framing rules rarely change, and Refresh asks again. */
const verdicts = new Map<string, { verdict: Verdict; expires: number }>();
const MAX_VERDICTS = 500;
const HOUR_MS = 3_600_000;

function remember(key: string, verdict: Verdict) {
  verdicts.delete(key);
  if (verdicts.size >= MAX_VERDICTS) verdicts.delete(verdicts.keys().next().value!);
  // A site that could not be reached may be back in a minute.
  verdicts.set(key, { verdict, expires: Date.now() + (verdict.frame || verdict.reason === "refused" ? HOUR_MS : 60_000) });
}

/** Each visitor may start this many checks in a row, earning one more every few seconds. */
const BURST = 12;
const REFILL_MS = 4000;
const MAX_VISITORS = 5000;
type Bucket = { tokens: number; at: number };
const visitors = new Map<string, Bucket>();

function spend(bucket: Bucket, burst: number, refillMs: number) {
  const now = Date.now();
  bucket.tokens = Math.min(burst, bucket.tokens + (now - bucket.at) / refillMs);
  bucket.at = now;
  if (bucket.tokens < 1) return false;
  bucket.tokens -= 1;
  return true;
}

function allowed(visitor: string) {
  const bucket = visitors.get(visitor) ?? { tokens: BURST, at: Date.now() };
  if (visitors.size >= MAX_VISITORS && !visitors.has(visitor)) visitors.clear();
  visitors.set(visitor, bucket);
  return spend(bucket, BURST, REFILL_MS);
}

/**
 * Who is asking, as far as the server can tell. The address comes from a header that only a
 * proxy in front of the server can vouch for: the host's own x-real-ip, or the last entry of
 * x-forwarded-for (the one the nearest proxy added; earlier entries are whatever the client sent).
 * With no proxy at all the header proves nothing, which is why the limits below do not rely on it.
 */
function visitorOf(request: Request) {
  return request.headers.get("x-real-ip")?.trim() || request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}

// Limits for everyone together. They hold even when a client lies about who it is.
/** Checks that may be out on the network at once. */
const MAX_ACTIVE = 8;
let active = 0;
/** Fresh checks the whole server starts: a burst of 40, then one a second. */
const everyone: Bucket = { tokens: 40, at: Date.now() };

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
  // The desktop browser's Refresh button adds fresh=1: skip what is remembered and ask the site again.
  const fresh = here.searchParams.has("fresh");
  const known = fresh ? undefined : verdicts.get(key);
  let verdict = known && known.expires > Date.now() ? known.verdict : null;
  if (!verdict) {
    // Scripts can fake the label above, so each visitor also gets a small allowance of fresh checks.
    const busy = () => answer({ frame: false, reason: "unreachable" }, 429, "no-store");
    if (!allowed(visitorOf(request)) || active >= MAX_ACTIVE || !spend(everyone, 40, 1000)) return busy();
    active += 1;
    try {
      verdict = await check(url, here);
    } finally {
      active -= 1;
    }
    remember(key, verdict);
  }
  if (fresh) return answer(verdict, 200, "no-store");
  return answer(verdict, 200, verdict.frame || verdict.reason === "refused" ? "public, max-age=300, s-maxage=3600" : "public, max-age=60");
}
