/**
 * Registry of every public, indexable route. Single source of truth for the
 * sitemap, hreflang alternates (only between equivalents that exist), the
 * validator's internal-link check and the tests. Private views (favourites),
 * JSON indexes, the 404 page and query-string variants are deliberately absent.
 */
import { LOCALES, type Locale } from '../i18n/ui.ts';
import { genreTopics, platformTopics, topicGames, topicPath } from './taxonomy.ts';
import type { Genre, HistoricPlatform } from './catalog.ts';

export interface RouteEntry {
  /** Groups equivalent pages across locales (hreflang cluster). */
  key: string;
  locale: Locale;
  /** Absolute path with trailing slash, e.g. "/es/juego/tetris/". */
  path: string;
  /** Only verifiable dates of substantial changes; never the build time. */
  lastmod?: string;
}

export interface RouteInputs {
  games: { id: string; slug: string; genre: Genre; platforms: HistoricPlatform[] }[];
  pageSize: number;
  catalogReviewDate: string;
  fichas: { locale: Locale; gameId: string; reviewedAt: string }[];
  guides: { locale: Locale; slug: string; reviewedAt: string }[];
  latestNewsDate: string | null;
}

const maxDate = (...d: (string | undefined)[]) => d.filter(Boolean).sort().at(-1);

export function buildRoutes(input: RouteInputs): RouteEntry[] {
  const out: RouteEntry[] = [];
  const pages = Math.max(1, Math.ceil(input.games.length / input.pageSize));
  const genres = genreTopics(input.games).published;
  const platforms = platformTopics(input.games).published;
  const guideLocales = new Set(input.guides.map((g) => g.locale));

  for (const locale of LOCALES) {
    const add = (key: string, rest: string, lastmod?: string) => out.push({ key, locale, path: `/${locale}/${rest}`, ...(lastmod ? { lastmod } : {}) });
    add('home', '');
    for (let n = 2; n <= pages; n++) add(`page:${n}`, `pagina/${n}/`);
    for (const g of input.games) {
      const ficha = input.fichas.find((f) => f.locale === locale && f.gameId === g.id);
      add(`game:${g.slug}`, `juego/${g.slug}/`, maxDate(input.catalogReviewDate, ficha?.reviewedAt));
    }
    add('genres', 'generos/');
    add('platforms', 'plataformas/');
    for (const topic of [...genres, ...platforms]) {
      const n = Math.max(1, Math.ceil(topicGames(input.games, topic).length / input.pageSize));
      for (let p = 1; p <= n; p++) add(`${topic.kind}:${topic.slug}:${p}`, topicPath(topic, p));
    }
    add('news', 'novedades/', input.latestNewsDate ?? undefined);
    add('project', 'proyecto/');
    if (guideLocales.has(locale)) {
      const own = input.guides.filter((g) => g.locale === locale);
      add('guides', 'guias/', maxDate(...own.map((g) => g.reviewedAt)));
      for (const g of own) add(`guide:${g.slug}`, `guias/${g.slug}/`, g.reviewedAt);
    }
  }
  return out;
}

/** hreflang alternates for a route key: only locales where the page exists. */
export function alternatesFor(routes: RouteEntry[], key: string): Partial<Record<Locale, string>> {
  const alt: Partial<Record<Locale, string>> = {};
  for (const r of routes) if (r.key === key) alt[r.locale] = r.path;
  return alt;
}

/** Paths that are published but must stay out of the sitemap and carry noindex. */
export const PRIVATE_PATHS = (locale: Locale) => [`/${locale}/favoritos/`];
