const BASE = "http://lostbox.invalid";

/**
 * Returns `value` only if it is a path on this site, so a `?next=` link can't send
 * people to another website after they log in.
 */
export function safeNext(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  let url: URL;
  try {
    // The URL parser drops tabs and newlines the way browsers do, so tricks like "/\t/evil.com" resolve off-site.
    url = new URL(value, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}

export function loginHref(next: string): string {
  return `/login?next=${encodeURIComponent(next)}`;
}
