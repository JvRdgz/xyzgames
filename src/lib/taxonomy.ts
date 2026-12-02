/**
 * Thematic groupings (genres and original platforms). Pure functions: used by
 * the Astro pages, the sitemap, the validator and the tests.
 *
 * Only groupings with at least TOPIC_MIN_GAMES titles get their own indexable
 * page; the rest stay as catalogue filters so no near-empty pages are published.
 */
import { GENRES, HISTORIC_PLATFORMS, type Genre, type HistoricPlatform } from './catalog.ts';

export const TOPIC_MIN_GAMES = 6;

/** URL slugs are stable and shared by every locale (like game slugs). */
export const GENRE_SLUGS: Record<Genre, string> = {
  action: 'accion',
  adventure: 'aventura',
  fighting: 'lucha',
  platformer: 'plataformas',
  puzzle: 'puzle',
  racing: 'carreras',
  rpg: 'rol',
  sandbox: 'construccion',
  shooter: 'disparos',
  sports: 'deportes',
  stealth: 'sigilo',
};
export const PLATFORM_SLUGS: Record<HistoricPlatform, string> = { PS2: 'ps2', PS3: 'ps3', PC: 'pc', Otras: 'otras' };

/** Topics with written introductions (UI keys topic.<key>.*). A topic is only published when it also has enough games. */
export const TOPICS_WITH_COPY = ['fighting', 'sports', 'action', 'racing', 'ps2'] as const;
export type TopicKey = (typeof TOPICS_WITH_COPY)[number];

interface GameLike { id: string; genre: Genre; platforms: HistoricPlatform[] }

export interface Topic {
  kind: 'genre' | 'platform';
  /** Genre id or platform id. */
  value: string;
  slug: string;
  copyKey: TopicKey;
  count: number;
}

const hasCopy = (k: string): k is TopicKey => (TOPICS_WITH_COPY as readonly string[]).includes(k);

export function genreTopics(games: GameLike[]): { published: Topic[]; filterOnly: { value: Genre; count: number }[] } {
  const published: Topic[] = [];
  const filterOnly: { value: Genre; count: number }[] = [];
  for (const g of GENRES) {
    const count = games.filter((x) => x.genre === g).length;
    if (!count) continue;
    if (count >= TOPIC_MIN_GAMES && hasCopy(g)) published.push({ kind: 'genre', value: g, slug: GENRE_SLUGS[g], copyKey: g, count });
    else filterOnly.push({ value: g, count });
  }
  return { published, filterOnly };
}

export function platformTopics(games: GameLike[]): { published: Topic[]; filterOnly: { value: HistoricPlatform; count: number }[] } {
  const published: Topic[] = [];
  const filterOnly: { value: HistoricPlatform; count: number }[] = [];
  for (const p of HISTORIC_PLATFORMS) {
    const count = games.filter((x) => x.platforms.includes(p)).length;
    if (!count) continue;
    const key = p.toLowerCase();
    if (count >= TOPIC_MIN_GAMES && hasCopy(key)) published.push({ kind: 'platform', value: p, slug: PLATFORM_SLUGS[p], copyKey: key, count });
    else filterOnly.push({ value: p, count });
  }
  return { published, filterOnly };
}

export function topicGames<T extends GameLike>(games: T[], topic: Topic): T[] {
  return topic.kind === 'genre'
    ? games.filter((g) => g.genre === topic.value)
    : games.filter((g) => g.platforms.includes(topic.value as HistoricPlatform));
}

export function topicPath(topic: Pick<Topic, 'kind' | 'slug'>, page = 1): string {
  const base = `${topic.kind === 'genre' ? 'genero' : 'plataforma'}/${topic.slug}/`;
  return page > 1 ? `${base}pagina/${page}/` : base;
}

/**
 * Automatic related games for every game page: same genre and same original
 * platform, in editorial order. Real, explainable criteria only.
 */
export function autoRelated<T extends GameLike & { editorialRank: number }>(games: T[], game: T, max = 4): T[] {
  return games
    .filter((g) => g.id !== game.id && g.genre === game.genre && g.platforms.some((p) => game.platforms.includes(p)))
    .sort((a, b) => a.editorialRank - b.editorialRank)
    .slice(0, max);
}
