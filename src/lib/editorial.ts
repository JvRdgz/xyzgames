/**
 * Loads the editorial Markdown (Astro/Vite only). File layout:
 *   src/content/fichas/{locale}/{game-slug}.md
 *   src/content/guias/{locale}/{guide-slug}.md
 * Frontmatter is JSON; see editorial-schema.ts for the contract.
 */
import type { MarkdownInstance } from 'astro';
import type { Locale } from '../i18n/ui.ts';
import type { FichaMeta, GuideMeta } from './editorial-schema.ts';

const fichaFiles = import.meta.glob<MarkdownInstance<FichaMeta & Record<string, unknown>>>('../content/fichas/*/*.md', { eager: true });
const guideFiles = import.meta.glob<MarkdownInstance<GuideMeta & Record<string, unknown>>>('../content/guias/*/*.md', { eager: true });

const parts = (path: string) => {
  const m = path.match(/\/([a-z]{2})\/([a-z0-9-]+)\.md$/)!;
  return { locale: m[1] as Locale, slug: m[2] };
};

export interface Ficha { locale: Locale; slug: string; meta: FichaMeta; Content: MarkdownInstance<FichaMeta & Record<string, unknown>>['Content'] }
export interface Guide { locale: Locale; slug: string; meta: GuideMeta; Content: MarkdownInstance<GuideMeta & Record<string, unknown>>['Content'] }

export const fichas: Ficha[] = Object.entries(fichaFiles).map(([path, mod]) => ({ ...parts(path), meta: mod.frontmatter, Content: mod.Content }));
export const guides: Guide[] = Object.entries(guideFiles)
  .map(([path, mod]) => ({ ...parts(path), meta: mod.frontmatter, Content: mod.Content }))
  .sort((a, b) => a.meta.order - b.meta.order);

export const fichaFor = (locale: Locale, gameId: string) => fichas.find((f) => f.locale === locale && f.meta.gameId === gameId);
export const fichaLocales = (gameId: string) => fichas.filter((f) => f.meta.gameId === gameId).map((f) => f.locale);
export const guidesIn = (locale: Locale) => guides.filter((g) => g.locale === locale);
