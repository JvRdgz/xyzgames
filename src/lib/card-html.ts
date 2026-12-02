/**
 * Card markup as a string so the server render and the client re-render are
 * byte-for-byte the same component. No nested links: cover, title, main button,
 * version links and the game-page link are sibling anchors. The favourite
 * button is rendered `hidden` and revealed by JavaScript (it needs storage).
 */
import type { CardStrings, CardView, ImageView } from './view.ts';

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

export const STAR_SVG = '<svg class="fav-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.3L12 17.1l-5.7 3.1 1.2-6.3-4.7-4.4 6.4-.8z"/></svg>';

export function favButton(id: string, title: string, s: Pick<CardStrings, 'fav.aria'>): string {
  return `<button type="button" class="fav" data-fav="${esc(id)}" aria-pressed="false" aria-label="${esc(fill(s['fav.aria'], { title }))}" hidden>${STAR_SVG}</button>`;
}

/**
 * Real image inside the reserved cover box. Vertical boxes use `contain` over a
 * matching background; horizontal screenshots use `cover`. Lazy loading only
 * outside the first viewport (eager=false).
 */
export const CARD_SIZES = '(min-width: 1024px) 280px, (min-width: 640px) calc(50vw - 32px), 112px';

export function pictureHtml(img: ImageView, eager: boolean, sizes: string = CARD_SIZES): string {
  const loading = eager ? 'eager' : 'lazy';
  return `<picture><source type="image/avif" srcset="${esc(img.avif)}" sizes="${esc(sizes)}"><source type="image/webp" srcset="${esc(img.webp)}" sizes="${esc(sizes)}"><img src="${esc(img.src)}" width="${img.width}" height="${img.height}" alt="${esc(img.alt)}" loading="${loading}" decoding="async"></picture>`;
}

export function coverHtml(c: Pick<CardView, 'id' | 'title' | 'platformLabel' | 'image'>, eager = false, sizes: string = CARD_SIZES, showTag = true): string {
  if (c.image) {
    const kind = `cover-${c.image.kind}${c.image.panel ? ` panel-${c.image.panel}` : ''}`;
    // The type tag repeats what the alt text says, so it is hidden from assistive tech.
    const tag = showTag && c.image.tag ? `<span class="cover-tag" aria-hidden="true">${esc(c.image.tag)}</span>` : '';
    return `<span class="cover cover-media fit-${c.image.fit} ${kind}" style="--hue:${hueOf(c.id)}">${pictureHtml(c.image, eager, sizes)}${tag}</span>`;
  }
  return `<span class="cover" style="--hue:${hueOf(c.id)}" aria-hidden="true"><span class="cover-platform">${esc(c.platformLabel)}</span><span class="cover-title">${esc(c.title)}</span></span>`;
}

export function cardHtml(c: CardView, s: CardStrings, opts: { eager?: boolean } = {}): string {
  const p = c.primary;
  const aria = p ? esc(fill(s['card.openAria'], { title: c.title, host: p.host })) : '';
  const cover = coverHtml(c, opts.eager);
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
  // Internal link: short visible label, full descriptive text for assistive tech and crawlers.
  const details = `<a class="link-details" href="${esc(c.detailUrl)}"><span aria-hidden="true">${esc(s['card.details'])}</span><span class="sr-only">${esc(fill(s['card.detailsAria'], { title: c.title }))}</span></a>`;
  return `<article class="card" data-id="${esc(c.id)}">${coverEl}<div class="card-body"><div class="card-head"><h2 class="card-title">${title}</h2>${favButton(c.id, c.title, s)}</div><p class="card-meta"><span>${esc(s['card.releasedOn'])} <strong>${esc(c.platformLabel)}</strong></span><span>${esc(c.genreLabel)}</span></p><p class="card-meta"><span>${esc(s['card.webBuild'])}: ${esc(c.webBuild)}</span>${evidence}</p>${play}<div class="card-secondary">${alts}${details}</div></div></article>`;
}

/** Number of cards rendered eagerly (first viewport: one card on mobile, a row on desktop). */
export const EAGER_CARDS = 4;

export function cardsHtml(cards: CardView[], s: CardStrings): string {
  return cards.map((c, i) => cardHtml(c, s, { eager: i < EAGER_CARDS })).join('');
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
