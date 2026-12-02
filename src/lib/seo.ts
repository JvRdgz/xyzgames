/** Metadata helpers: titles, Open Graph locales and safe JSON-LD. */
import type { Locale } from '../i18n/ui.ts';

export const SITE_NAME = 'XYZ Games';
export const SITE_URL = 'https://xyzgamesonline.com';

export const OG_LOCALE: Record<Locale, string> = {
  es: 'es_ES', en: 'en_GB', fr: 'fr_FR', de: 'de_DE', pt: 'pt_PT', ru: 'ru_RU', pl: 'pl_PL', it: 'it_IT',
};

/** Local brand image used for social cards (1200×630, original composition). */
export const SOCIAL_IMAGE = { path: '/og/xyz-games.png', width: 1200, height: 630, alt: 'XYZ Games' };

export const absolute = (path: string) => new URL(path, SITE_URL).toString();

/** "<page title> | XYZ Games", never repeating the brand. */
export function fullTitle(title: string): string {
  return title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
}

/**
 * Serialises JSON-LD for an inline <script>. Escapes characters that could
 * close the script element or break JavaScript parsers.
 */
export function serializeJsonLd(data: unknown): string {
  const unsafe: Record<string, string> = { '<': 'u003c', '>': 'u003e', '&': 'u0026', [String.fromCharCode(0x2028)]: 'u2028', [String.fromCharCode(0x2029)]: 'u2029' };
  const pattern = new RegExp(`[${Object.keys(unsafe).join('')}]`, 'g');
  return JSON.stringify(data).replace(pattern, (c) => String.fromCharCode(92) + unsafe[c]);
}

export interface Crumb { name: string; path?: string; id?: string }

export function breadcrumbLd(crumbs: Crumb[], currentPath: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: absolute(c.path ?? currentPath),
    })),
  };
}

export function websiteLd(locale: Locale, description: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: absolute(`/${locale}/`),
    inLanguage: locale,
    description,
  };
}

/** CollectionPage + ItemList of the items actually visible on this page. */
export function collectionLd(opts: { locale: Locale; path: string; name: string; description: string; items: { name: string; path: string }[]; offset?: number }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: opts.name,
    description: opts.description,
    url: absolute(opts.path),
    inLanguage: opts.locale,
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: absolute(`/${opts.locale}/`) },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: opts.items.length,
      itemListElement: opts.items.map((it, i) => ({
        '@type': 'ListItem',
        position: (opts.offset ?? 0) + i + 1,
        name: it.name,
        url: absolute(it.path),
      })),
    },
  };
}

const PLATFORM_NAMES: Record<string, string> = { PS2: 'PlayStation 2', PS3: 'PlayStation 3', PC: 'PC' };

/** VideoGame with verified properties only: no ratings, prices, authorship or offers. */
export function videoGameLd(opts: { path: string; name: string; alternateName: string[]; platforms: string[]; genre: string; description?: string; image?: string }) {
  const platforms = opts.platforms.map((p) => PLATFORM_NAMES[p]).filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: opts.name,
    url: absolute(opts.path),
    ...(opts.alternateName.length ? { alternateName: opts.alternateName } : {}),
    ...(platforms.length ? { gamePlatform: platforms } : {}),
    genre: opts.genre,
    ...(opts.description ? { description: opts.description } : {}),
    ...(opts.image ? { image: opts.image } : {}),
  };
}
