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
/**
 * Responsive image produced at build time (scripts/images/build-variants.ts).
 * width/height are those of the fallback file actually referenced by src;
 * the social image carries its own real dimensions.
 */
export interface ImageAsset {
  src: string;
  width: number;
  height: number;
  avif: string;
  webp: string;
  fit: 'contain' | 'cover';
  kind: 'cover' | 'screenshot' | 'logo';
  historicCover: boolean;
  /** Platform of the edition shown when it is a historic cover (e.g. "PS2"). */
  historicPlatform: string | null;
  panel: 'light' | 'dark' | null;
  social: { src: string; width: number; height: number };
  credit: { holder: string; author: string; license: string; licenseUrl: string; source: string; restrictions: string };
}
/** Localised view: alt text and a caption that says what the image represents. */
export interface ImageView extends ImageAsset { alt: string; caption: string; creditText: string; /** Short visible type tag shown on cards (e.g. "Logotipo"). */ tag: string }

export interface CardView {
  id: string;
  /** Real image with documented provenance, or null → typographic cover. */
  image: ImageView | null;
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

export function imageView(locale: Locale, title: string, asset: ImageAsset | undefined | null): ImageView | null {
  if (!asset) return null;
  const altKey: UiKey = asset.kind === 'cover' ? 'img.cover' : asset.kind === 'logo' ? 'img.logo' : 'img.screenshot';
  const caption = asset.kind === 'logo'
    ? t(locale, 'img.caption.logo')
    : asset.historicCover
      ? t(locale, 'img.caption.historicCover', { platform: asset.historicPlatform ?? '' })
      : t(locale, asset.kind === 'cover' ? 'img.caption.cover' : 'img.caption.screenshot');
  const c = asset.credit;
  const creditText = c.license === 'PD-textlogo'
    ? t(locale, 'img.credit.pdLogo', { holder: c.holder }) + (c.author ? ' ' + t(locale, 'img.credit.author', { author: c.author }) : '')
    : t(locale, 'img.credit', { author: c.author, license: c.license, restrictions: c.restrictions });
  const tag = t(locale, asset.kind === 'logo' ? 'img.tag.logo' : asset.kind === 'cover' ? 'img.tag.cover' : 'img.tag.screenshot');
  return { ...asset, alt: t(locale, altKey, { title }), caption, creditText, tag };
}

export function cardView(locale: Locale, game: Game, image?: ImageAsset | null): CardView {
  const primaryEdition = game.primary ? editionOf(game, game.primary) : null;
  return {
    id: game.id,
    image: imageView(locale, game.title, image),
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
  'card.open', 'card.play', 'card.openAria', 'card.versions', 'card.versionsAria', 'card.details', 'card.detailsAria', 'fav.aria',
  'card.unavailable', 'card.releasedOn', 'card.webBuild', 'common.newTab',
  'pagination.label', 'pagination.prev', 'pagination.next', 'pagination.status',
  'results.one', 'results.few', 'results.many', 'results.other', 'results.none', 'results.noneFilters',
] as const satisfies readonly UiKey[];
export type CardStrings = Record<(typeof CARD_KEYS)[number], string>;

export function cardStrings(locale: Locale): CardStrings {
  return Object.fromEntries(CARD_KEYS.map((k) => [k, t(locale, k)])) as CardStrings;
}
