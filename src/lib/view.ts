/** View models: the compact, localised shape used by both SSR and the search index. */
import type { Destination, Edition, Game, HistoricPlatform } from './catalog.ts';
import { editionOf } from './catalog.ts';
import { t, type Locale, type UiKey } from '../i18n/ui.ts';

export interface DestinationView {
  url: string;
  host: string;
  edition: string;
  evidence: string;
  evidenceKey: Destination['evidence'];
}
export interface CardView {
  id: string;
  slug: string;
  title: string;
  aliases: string[];
  platforms: HistoricPlatform[];
  platformLabel: string;
  genre: string;
  genreLabel: string;
  rank: number;
  detailUrl: string;
  webBuild: string;
  primary: DestinationView | null;
  /** Primary first, then alternatives: every launchable destination. */
  versions: DestinationView[];
  playable: boolean;
}

export function platformLabel(locale: Locale, p: HistoricPlatform): string {
  return p === 'Otras' ? t(locale, 'platform.Otras') : p;
}

export function editionName(locale: Locale, e: Edition): string {
  const brand = e.label.match(/^(SA-MP|MWO)\b/)?.[1];
  const parts: string[] = [];
  if (brand) parts.push(brand);
  if (e.variant !== 'unspecified') parts.push(t(locale, `variant.${e.variant}` as UiKey));
  if (e.browserPlatform) parts.push(e.browserPlatform);
  if (!parts.length) parts.push(t(locale, 'variant.unspecified'));
  return parts.join(' · ');
}

function destView(locale: Locale, game: Game, d: Destination): DestinationView {
  return {
    url: d.url,
    host: d.host,
    edition: editionName(locale, editionOf(game, d)),
    evidence: t(locale, `evidence.${d.evidence}` as UiKey),
    evidenceKey: d.evidence,
  };
}

export function cardView(locale: Locale, game: Game): CardView {
  const primaryEdition = game.primary ? editionOf(game, game.primary) : null;
  return {
    id: game.id,
    slug: game.slug,
    title: game.title,
    aliases: game.aliases,
    platforms: game.platforms,
    platformLabel: game.platforms.map((p) => platformLabel(locale, p)).join(' / '),
    genre: game.genre,
    genreLabel: t(locale, `genre.${game.genre}` as UiKey),
    rank: game.editorialRank,
    detailUrl: `/${locale}/juego/${game.slug}/`,
    webBuild: primaryEdition?.browserPlatform ?? t(locale, 'card.unknown'),
    primary: game.primary ? destView(locale, game, game.primary) : null,
    versions: game.primary ? [game.primary, ...game.alternatives].map((d) => destView(locale, game, d)) : [],
    playable: game.primary?.evidence === 'playtested',
  };
}

/** Strings the client-side renderer needs (subset of the dictionary). */
export const CARD_KEYS = [
  'card.open', 'card.play', 'card.openAria', 'card.versions', 'card.versionsAria', 'card.details', 'card.detailsAria',
  'card.unavailable', 'card.releasedOn', 'card.webBuild', 'common.newTab',
  'pagination.label', 'pagination.prev', 'pagination.next', 'pagination.status',
  'results.one', 'results.few', 'results.many', 'results.other', 'results.none', 'results.noneFilters',
] as const satisfies readonly UiKey[];
export type CardStrings = Record<(typeof CARD_KEYS)[number], string>;

export function cardStrings(locale: Locale): CardStrings {
  return Object.fromEntries(CARD_KEYS.map((k) => [k, t(locale, k)])) as CardStrings;
}
