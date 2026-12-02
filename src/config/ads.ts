/**
 * Central Google AdSense configuration. See docs/implementacion/SEO-IMPLEMENTATION.md § Publicidad.
 *
 * The official loader (adsbygoogle.js?client=ca-pub-2723602559746005) is
 * inserted once per document when ALL of these hold:
 *  1. Mode "auto". This is the versioned default; the deploy workflow passes
 *     PUBLIC_ADSENSE_MODE from the repository variable ADSENSE_MODE (default
 *     "auto"). Emergency switch-off: set ADSENSE_MODE=off and re-run the
 *     workflow — no code change. (Auto ads can also be turned off in AdSense.)
 *  2. Run-time hostname in PRODUCTION_HOSTS. Never on localhost, 127.0.0.1 or
 *     any preview/test server, whatever the build (import.meta.env.PROD is
 *     also true under `astro preview`, so it is not used for this).
 *  3. The page is eligible under the content policy (adsEligible prop of Base).
 *
 * What the site does NOT decide: whether Google has approved the site, whether
 * auto ads are on in the account, and whether the European regulations message
 * (Google's certified TCF CMP, Privacy & messaging) is published. Those live in
 * the AdSense account and reach the page through the same tag, so no rebuild is
 * needed when they change. The tag is not blocked waiting for consent, because
 * Google's CMP message is delivered by that tag itself. The site never creates
 * consent states, TCF strings or cookies of its own.
 */
export const ADSENSE_CLIENT = 'ca-pub-2723602559746005';
/** ads.txt uses the publisher ID without the "ca-" prefix. */
export const ADSENSE_PUBLISHER = 'pub-2723602559746005';
/** Google's certification authority ID for ads.txt (support.google.com/adsense/answer/12171612). */
export const GOOGLE_ADS_TXT_CERT = 'f08c47fec0942fa0';
export const ADSENSE_LOADER_SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
export const PRODUCTION_HOSTS = ['xyzgamesonline.com', 'www.xyzgamesonline.com'] as const;

export type AdsMode = 'off' | 'auto';
/** Versioned production default. Override with PUBLIC_ADSENSE_MODE=off (kill switch). */
export const DEFAULT_ADS_MODE: AdsMode = 'auto';

export interface AdsConfig {
  mode: AdsMode;
  /** mode === 'auto': the loader may run (only on production hosts and eligible pages). */
  enabled: boolean;
  warnings: string[];
}

export function resolveAdsConfig(env: Record<string, string | undefined>): AdsConfig {
  const warnings: string[] = [];
  const raw = (env.PUBLIC_ADSENSE_MODE ?? '').trim();
  let mode: AdsMode = DEFAULT_ADS_MODE;
  if (raw === 'auto' || raw === 'off') mode = raw;
  else if (raw !== '') {
    // Fail safe: an unknown value switches advertising off rather than on.
    mode = 'off';
    warnings.push(`PUBLIC_ADSENSE_MODE="${raw}" no es válido (auto | off): publicidad desactivada.`);
  }
  return { mode, enabled: mode === 'auto', warnings };
}

/**
 * Content policy (explicit; the number of URLs is not a reason to monetise them):
 * eligible only pages whose main content is original editorial text in the
 * page's own language — extended game pages (fichas) and guides. Not eligible:
 * catalogue listings and pagination (link lists whose client-side states can
 * end with no results), genre/platform pages, news, project page, game pages
 * without an extended text, favourites, 404, the root language selector and
 * any noindex page.
 */
export type AdsPageKind = 'ficha' | 'guide';
export const ADS_ELIGIBLE_KINDS: readonly AdsPageKind[] = ['ficha', 'guide'];
