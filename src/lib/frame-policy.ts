// The rules browsers apply when one page shows another in a frame, as pure functions.
// /api/frame-check reads a site's response headers and asks these whether the desktop's
// browser may show it. Nothing here touches the network, so it runs anywhere.

/** Whether one `frame-ancestors` source, such as `https://*.example.com`, covers a page on `origin`. */
export function sourceCovers(source: string, origin: URL, target: URL) {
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

/**
 * Whether a response lets a page on `origin` show the page at `target` in a frame.
 * `csp` and `frameOptions` are the Content-Security-Policy and X-Frame-Options header
 * values, with repeated headers joined by commas.
 */
export function allowsFraming(csp: string | null, frameOptions: string | null, origin: URL, target: URL) {
  let ruled = false;
  // Several policies can arrive joined by commas, and every one of them has to agree.
  for (const policy of (csp ?? "").split(",")) {
    const directive = policy.split(";").map((part) => part.trim().toLowerCase().split(/\s+/)).find((words) => words[0] === "frame-ancestors");
    if (!directive) continue;
    ruled = true;
    if (!directive.slice(1).some((source) => sourceCovers(source, origin, target))) return false;
  }
  // Browsers ignore X-Frame-Options when frame-ancestors is sent, and ignore values other than these two.
  if (ruled) return true;
  const options = (frameOptions ?? "").toLowerCase().split(",").map((value) => value.trim());
  return !options.some((value) => value === "deny" || (value === "sameorigin" && target.origin !== origin.origin));
}
