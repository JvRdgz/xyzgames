/**
 * Search and filtering shared by the browser bundle and the tests.
 * Ranking: exact title/alias → prefix → partial → platform alias ("Play 2").
 * Editorial order is preserved inside each group.
 */

export interface SearchItem {
  id: string;
  title: string;
  aliases: string[];
  platforms: string[];
  genre: string;
  rank: number;
}

export const PLATFORM_ALIASES: Record<string, string[]> = {
  PS2: ['ps2', 'playstation 2', 'play station 2', 'playstation2', 'play 2', 'play2', 'psx2'],
  PS3: ['ps3', 'playstation 3', 'play station 3', 'playstation3', 'play 3', 'play3'],
  PC: ['pc', 'windows', 'ordenador', 'computer'],
  Otras: [],
};

export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** 0 exact, 1 prefix, 2 partial, 3 platform alias, -1 no match. */
export function matchGroup(item: SearchItem, query: string): number {
  const q = normalizeText(query);
  if (!q) return 0;
  const names = [item.title, ...item.aliases].map(normalizeText);
  const compact = q.replace(/ /g, '');
  if (names.some((n) => n === q || n.replace(/ /g, '') === compact)) return 0;
  if (names.some((n) => n.startsWith(q))) return 1;
  const tokens = q.split(' ');
  if (names.some((n) => n.includes(q)) || names.some((n) => tokens.every((t) => n.split(' ').some((w) => w.startsWith(t)) || (t.length >= 3 && n.includes(t))))) return 2;
  for (const p of item.platforms) {
    const aliases = PLATFORM_ALIASES[p] ?? [];
    if (aliases.some((a) => a === q || (q.length >= 3 && a.startsWith(q)))) return 3;
  }
  return -1;
}

export interface Filters { q: string; platform: string; genre: string }

export function filterAndRank<T extends SearchItem>(items: T[], f: Filters): T[] {
  const scored: { item: T; group: number }[] = [];
  for (const item of items) {
    if (f.platform && !item.platforms.includes(f.platform)) continue;
    if (f.genre && item.genre !== f.genre) continue;
    const group = matchGroup(item, f.q);
    if (group >= 0) scored.push({ item, group });
  }
  scored.sort((a, b) => a.group - b.group || a.item.rank - b.item.rank || a.item.title.localeCompare(b.item.title) || a.item.id.localeCompare(b.item.id));
  return scored.map((s) => s.item);
}

export function paginate<T>(items: T[], page: number, size: number): { slice: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const p = Math.min(Math.max(1, page || 1), pages);
  return { slice: items.slice((p - 1) * size, p * size), page: p, pages };
}
