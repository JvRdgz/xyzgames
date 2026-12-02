/**
 * AdSense loader. It runs inline in <head> (never bundled by Vite), reads the
 * JSON config emitted next to it and inserts the official tag
 * <script async src="…adsbygoogle.js?client=ca-pub-…" crossorigin="anonymous">
 * at most once per document, and only on a production hostname.
 */
import { ADSENSE_CLIENT, ADSENSE_LOADER_SRC, PRODUCTION_HOSTS, resolveAdsConfig, type AdsConfig } from '../config/ads.ts';

export const ADS_CONFIG_ID = 'xyz-ads-config';
export const CONSENT_BUTTON_ID = 'consent-settings';

export interface AdsRuntimeConfig {
  client: string;
  src: string;
  mode: AdsConfig['mode'];
  hosts: string[];
}

export function runtimeConfig(cfg: AdsConfig): AdsRuntimeConfig {
  return { client: ADSENSE_CLIENT, src: ADSENSE_LOADER_SRC, mode: cfg.mode, hosts: [...PRODUCTION_HOSTS] };
}

/** Same decision as the inline loader, for tests and documentation. */
export function shouldLoad(c: Pick<AdsRuntimeConfig, 'mode' | 'hosts'>, hostname: string): boolean {
  return c.mode === 'auto' && c.hosts.includes(hostname);
}

/**
 * Inline loader source (ES5, no dependencies).
 * - Exits unless mode "auto" and hostname in the production list.
 * - Exits if the tag is already in the document (one loader per document).
 * - Registers, before the tag, a CONSENT_API_READY callback (Google Privacy &
 *   messaging API) that reveals the "Privacy and cookie settings" button only
 *   when TCF says GDPR applies; the button calls googlefc.showRevocationMessage().
 */
export const LOADER_JS = [
  '(function(){',
  `var el=document.getElementById('${ADS_CONFIG_ID}');if(!el)return;`,
  'var c;try{c=JSON.parse(el.textContent||"")}catch(e){return}',
  "if(!c||c.mode!=='auto'||!c.hosts||c.hosts.indexOf(location.hostname)<0)return;",
  "if(document.querySelector('script[src^=\"https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js\"]'))return;",
  'var g=window.googlefc=window.googlefc||{};g.callbackQueue=g.callbackQueue||[];',
  "g.callbackQueue.push({'CONSENT_API_READY':function(){if(typeof window.__tcfapi!=='function')return;",
  "window.__tcfapi('addEventListener',2.2,function(d,ok){if(ok&&d&&d.gdprApplies){",
  `var b=document.getElementById('${CONSENT_BUTTON_ID}');if(b)b.hidden=false}})}});`,
  "document.addEventListener('click',function(ev){var t=ev.target;",
  `if(t&&t.closest&&t.closest('#${CONSENT_BUTTON_ID}')&&window.googlefc&&typeof window.googlefc.showRevocationMessage==='function')window.googlefc.showRevocationMessage()});`,
  "var s=document.createElement('script');s.async=true;s.src=c.src;s.crossOrigin='anonymous';document.head.appendChild(s);",
  '})();',
].join('');

export const adsConfig: AdsConfig = resolveAdsConfig({
  PUBLIC_ADSENSE_MODE: import.meta.env?.PUBLIC_ADSENSE_MODE,
});
