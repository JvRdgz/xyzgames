/** Documented catalogue news (src/data/changelog.json). Pure functions. */

export type NewsType = 'added' | 'editorial' | 'guide' | 'availability';
export interface NewsEntry { date: string; type: NewsType; gameId?: string; guide?: string; note?: string }
export interface Changelog { initialCatalog: { date: string; note: string }; entries: NewsEntry[] }

const TYPES: NewsType[] = ['added', 'editorial', 'guide', 'availability'];

export function sortedNews(cl: Changelog): NewsEntry[] {
  return [...cl.entries].sort((a, b) => b.date.localeCompare(a.date) || TYPES.indexOf(a.type) - TYPES.indexOf(b.type));
}

export function latestNewsDate(cl: Changelog): string | null {
  return sortedNews(cl)[0]?.date ?? null;
}

/** Games added after the initial catalogue, newest first. */
export function addedAfterInitial(cl: Changelog): NewsEntry[] {
  return sortedNews(cl).filter((e) => e.type === 'added');
}

export function validateChangelog(cl: Changelog, gameIds: Set<string>, guideSlugs: Set<string>, editorialIds: Set<string>): string[] {
  const out: string[] = [];
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(cl.initialCatalog?.date ?? '')) out.push('changelog: fecha del catálogo inicial inválida');
  const added = new Set<string>();
  for (const e of cl.entries) {
    const w = `changelog ${e.date} ${e.type}`;
    if (!iso.test(e.date)) out.push(`${w}: fecha inválida`);
    if (!TYPES.includes(e.type)) out.push(`${w}: tipo desconocido`);
    if (e.date < cl.initialCatalog.date) out.push(`${w}: anterior al catálogo inicial`);
    if (e.type === 'guide') {
      if (!e.guide || !guideSlugs.has(e.guide)) out.push(`${w}: guía desconocida ${e.guide}`);
    } else if (!e.gameId || !gameIds.has(e.gameId)) out.push(`${w}: juego desconocido ${e.gameId}`);
    if (e.type === 'editorial' && e.gameId && !editorialIds.has(e.gameId)) out.push(`${w}: ${e.gameId} no tiene ficha ampliada`);
    if (e.type === 'added') {
      if (added.has(e.gameId!)) out.push(`${w}: ${e.gameId} añadido dos veces`);
      added.add(e.gameId!);
    }
  }
  return out;
}
