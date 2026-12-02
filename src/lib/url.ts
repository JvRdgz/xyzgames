/** URL helpers shared by the build, the validator and the link checker. */

const TRACKING_PARAMS = [
  /^utm_/i,
  /^fbclid$/i,
  /^gclid$/i,
  /^dclid$/i,
  /^msclkid$/i,
  /^mc_(cid|eid)$/i,
  /^_ga$/i,
  /^igshid$/i,
  /^yclid$/i,
  /^ref_src$/i,
];

/**
 * Normalises a launch URL: lower-case hostname, drops standard ports and known
 * tracking parameters, keeps functional paths and query parameters intact.
 * Throws when the URL is not absolute HTTPS.
 */
export function normalizeUrl(raw: string): string {
  const u = new URL(raw.trim());
  if (u.protocol !== 'https:') throw new Error(`URL no HTTPS: ${raw}`);
  u.hostname = u.hostname.toLowerCase();
  if (u.port === '443') u.port = '';
  for (const key of [...u.searchParams.keys()]) {
    if (TRACKING_PARAMS.some((re) => re.test(key))) u.searchParams.delete(key);
  }
  u.hash = '';
  return u.toString();
}

/** Visible host for UI labels (without leading "www."). */
export function displayHost(url: string): string {
  return new URL(url).hostname.replace(/^www\./, '');
}

/** Key used to detect duplicate destinations regardless of trailing slash. */
export function dedupeKey(url: string): string {
  const u = new URL(normalizeUrl(url));
  const path = u.pathname.replace(/\/+$/, '') || '/';
  return `${u.hostname}${path}${u.search}`;
}
