/**
 * Card markup as a string so the server render and the client re-render are
 * byte-for-byte the same component. No nested links: cover, title, main button,
 * version links and «Detalles» are sibling anchors.
 */
import type { CardStrings, CardView } from './view.ts';

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

/** Deterministic hue so each typographic cover is stable across builds. */
export function hueOf(id: string): number {
  // FNV-1a, then spread consecutive IDs around the colour wheel (golden angle).
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return Math.round((h % 1000) * 137.508) % 360;
}

const EXT = 'target="_blank" rel="noopener noreferrer"';

export function cardHtml(c: CardView, s: CardStrings): string {
  const p = c.primary;
  const aria = p ? esc(fill(s['card.openAria'], { title: c.title, host: p.host })) : '';
  const cover = `<span class="cover" style="--hue:${hueOf(c.id)}" aria-hidden="true"><span class="cover-platform">${esc(c.platformLabel)}</span><span class="cover-title">${esc(c.title)}</span></span>`;
  const coverEl = p
    ? `<a class="card-cover" href="${esc(p.url)}" ${EXT} tabindex="-1" aria-label="${aria}" data-launch="cover">${cover}</a>`
    : `<span class="card-cover">${cover}</span>`;
  const title = p
    ? `<a href="${esc(p.url)}" ${EXT} data-launch="title">${esc(c.title)}<span class="sr-only"> ${esc(s['common.newTab'])}</span></a>`
    : esc(c.title);
  const play = p
    ? `<a class="btn-play" href="${esc(p.url)}" ${EXT} aria-label="${aria}" data-launch="button"><span class="btn-label">${esc(c.playable ? s['card.play'] : s['card.open'])} <span aria-hidden="true">↗</span></span><span class="btn-host">${esc(p.host)}</span></a>`
    : `<span class="btn-play is-disabled" aria-disabled="true"><span class="btn-label">${esc(s['card.unavailable'])}</span></span>`;
  const alts = c.versions.length > 1
    ? `<details class="versions"><summary aria-label="${esc(fill(s['card.versionsAria'], { title: c.title }))}">${esc(fill(s['card.versions'], { n: c.versions.length }))}</summary><ul>${c.versions
        .map((v) => `<li><a href="${esc(v.url)}" ${EXT} data-launch="version"><span class="v-host">${esc(v.host)} <span aria-hidden="true">↗</span></span><span class="v-meta">${esc(v.edition)} · <span class="ev ev-${v.evidenceKey}">${esc(v.evidence)}</span></span><span class="sr-only"> ${esc(s['common.newTab'])}</span></a></li>`)
        .join('')}</ul></details>`
    : '';
  const evidence = p ? `<span class="ev ev-${p.evidenceKey}">${esc(p.evidence)}</span>` : '';
  return `<article class="card" data-id="${esc(c.id)}">${coverEl}<div class="card-body"><h2 class="card-title">${title}</h2><p class="card-meta"><span>${esc(s['card.releasedOn'])} <strong>${esc(c.platformLabel)}</strong></span><span>${esc(c.genreLabel)}</span></p><p class="card-meta"><span>${esc(s['card.webBuild'])}: ${esc(c.webBuild)}</span>${evidence}</p>${play}<div class="card-secondary">${alts}<a class="link-details" href="${esc(c.detailUrl)}" aria-label="${esc(fill(s['card.detailsAria'], { title: c.title }))}">${esc(s['card.details'])}</a></div></div></article>`;
}

export function countText(s: CardStrings, locale: string, n: number): string {
  const cat = new Intl.PluralRules(locale).select(n);
  const key = (cat === 'one' || cat === 'few' || cat === 'many' ? `results.${cat}` : 'results.other') as keyof CardStrings;
  return fill(s[key], { n });
}

export function paginationHtml(s: CardStrings, page: number, pages: number, href: (n: number) => string): string {
  if (pages <= 1) return '';
  const link = (n: number, label: string, rel: string) =>
    n < 1 || n > pages
      ? `<span class="page-link is-disabled" aria-disabled="true">${esc(label)}</span>`
      : `<a class="page-link" href="${esc(href(n))}" data-page="${n}" rel="${rel}">${esc(label)}</a>`;
  const nums = Array.from({ length: pages }, (_, i) => i + 1)
    .map((n) => (n === page ? `<span class="page-num is-current" aria-current="page">${n}</span>` : `<a class="page-num" href="${esc(href(n))}" data-page="${n}">${n}</a>`))
    .join('');
  return `<nav class="pagination" aria-label="${esc(s['pagination.label'])}">${link(page - 1, s['pagination.prev'], 'prev')}<span class="page-nums">${nums}</span>${link(page + 1, s['pagination.next'], 'next')}<span class="sr-only">${esc(fill(s['pagination.status'], { n: page, total: pages }))}</span></nav>`;
}
