/**
 * Editorial content (extended game pages and guides) lives in Markdown under
 * src/content/{fichas,guias}/{locale}/{slug}.md. The frontmatter is written as
 * JSON (valid YAML), so this module can parse and validate it without Astro:
 * scripts/validate.ts and the unit tests use it directly.
 *
 * A page is only published in the locales where a file exists: Spanish text is
 * never served under another language.
 */

export interface Source { url: string; title: string; accessed: string }
export interface Related { id: string; reason: string }

export interface FichaMeta {
  gameId: string;
  reviewedAt: string;
  /** One or two sentences: what the game is and what the page offers. Used as meta description and VideoGame.description. */
  summary: string;
  related: Related[];
  sources: Source[];
}

export interface GuideMeta {
  title: string;
  description: string;
  reviewedAt: string;
  /** Game IDs the guide uses as documented examples (must exist). */
  games: string[];
  sources: Source[];
  order: number;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseFrontmatter<T>(text: string): { data: T; body: string } {
  const m = text.replace(/^﻿/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error('Falta el bloque de frontmatter');
  return { data: JSON.parse(m[1]) as T, body: m[2] };
}

function checkSources(sources: Source[] | undefined, where: string, out: string[]) {
  if (!sources?.length) out.push(`${where}: sin fuentes`);
  for (const s of sources ?? []) {
    try {
      if (new URL(s.url).protocol !== 'https:') out.push(`${where}: fuente no HTTPS ${s.url}`);
    } catch {
      out.push(`${where}: fuente inválida ${s.url}`);
    }
    if (!s.title?.trim()) out.push(`${where}: fuente sin título ${s.url}`);
    if (!ISO_DATE.test(s.accessed ?? '')) out.push(`${where}: fuente sin fecha de consulta ${s.url}`);
  }
}

/** Internal links written in the Markdown body: /{locale}/... paths. */
export function internalLinks(body: string): string[] {
  return [...body.matchAll(/\]\((\/[^)\s#]*)(?:#[^)\s]*)?\)/g)].map((m) => m[1]);
}

export interface ValidationContext {
  gamesById: Map<string, { slug: string }>;
  /** Paths that the build publishes, e.g. "/es/juego/tetris/". */
  knownPaths?: Set<string>;
}

export function validateFicha(meta: FichaMeta, body: string, file: { locale: string; slug: string }, ctx: ValidationContext): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const where = `ficha ${file.locale}/${file.slug}`;
  const game = ctx.gamesById.get(meta.gameId);
  if (!game) errors.push(`${where}: gameId desconocido ${meta.gameId}`);
  else if (game.slug !== file.slug) errors.push(`${where}: el archivo debe llamarse ${game.slug}.md`);
  if (!ISO_DATE.test(meta.reviewedAt ?? '')) errors.push(`${where}: reviewedAt inválido`);
  if (!meta.summary?.trim() || meta.summary.length > 300) errors.push(`${where}: summary vacío o de más de 300 caracteres`);
  const rel = meta.related ?? [];
  if (rel.length > 6) errors.push(`${where}: más de 6 juegos relacionados`);
  if (rel.length < 3) warnings.push(`${where}: ${rel.length} juegos relacionados (objetivo 3–6; el catálogo no tiene más con criterios reales)`);
  const seen = new Set<string>();
  for (const r of rel) {
    if (!ctx.gamesById.has(r.id)) errors.push(`${where}: relacionado desconocido ${r.id}`);
    if (r.id === meta.gameId) errors.push(`${where}: un juego no puede relacionarse consigo mismo`);
    if (seen.has(r.id)) errors.push(`${where}: relacionado repetido ${r.id}`);
    seen.add(r.id);
    if (!r.reason?.trim()) errors.push(`${where}: relacionado ${r.id} sin criterio`);
  }
  checkSources(meta.sources, where, errors);
  checkLinks(body, where, ctx, errors);
  return { errors, warnings };
}

export function validateGuide(meta: GuideMeta, body: string, file: { locale: string; slug: string }, ctx: ValidationContext): string[] {
  const errors: string[] = [];
  const where = `guía ${file.locale}/${file.slug}`;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(file.slug)) errors.push(`${where}: slug no válido`);
  if (!meta.title?.trim()) errors.push(`${where}: sin título`);
  if (!meta.description?.trim() || meta.description.length > 200) errors.push(`${where}: descripción vacía o de más de 200 caracteres`);
  if (!ISO_DATE.test(meta.reviewedAt ?? '')) errors.push(`${where}: reviewedAt inválido`);
  if (!Number.isInteger(meta.order)) errors.push(`${where}: order debe ser entero`);
  for (const id of meta.games ?? []) if (!ctx.gamesById.has(id)) errors.push(`${where}: juego desconocido ${id}`);
  checkSources(meta.sources, where, errors);
  checkLinks(body, where, ctx, errors);
  return errors;
}

function checkLinks(body: string, where: string, ctx: ValidationContext, errors: string[]) {
  if (!ctx.knownPaths) return;
  for (const p of internalLinks(body)) if (!ctx.knownPaths.has(p)) errors.push(`${where}: enlace interno roto ${p}`);
}
