import type { APIRoute } from 'astro';
import { changelog, gamesById } from '../../../lib/data.ts';
import { guides } from '../../../lib/editorial.ts';
import { sortedNews, latestNewsDate } from '../../../lib/news.ts';
import { absolute } from '../../../lib/seo.ts';
import { t } from '../../../i18n/ui.ts';

/** Spanish only: the editorial news (extended pages, guides) is written in Spanish. */
export function getStaticPaths() {
  return [{ params: { locale: 'es' } }];
}

const xml = (s: string) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!);
/** Dates are calendar days; noon UTC avoids shifting the day in any time zone. */
const rfc822 = (d: string) => new Date(`${d}T12:00:00Z`).toUTCString();

export const GET: APIRoute = () => {
  const items = sortedNews(changelog).map((e) => {
    let title: string, link: string, description: string;
    if (e.type === 'guide') {
      const g = guides.find((x) => x.slug === e.guide)!;
      title = t('es', 'news.guide', { title: g.meta.title });
      link = absolute(`/${g.locale}/guias/${g.slug}/`);
      description = g.meta.description;
    } else {
      const game = gamesById.get(e.gameId!)!;
      title = t('es', `news.${e.type}`, { title: game.title });
      link = absolute(`/es/juego/${game.slug}/`);
      description = e.note ?? title;
    }
    return `<item><title>${xml(title)}</title><link>${xml(link)}</link><guid isPermaLink="false">${xml(`${e.date}:${e.type}:${e.gameId ?? e.guide}`)}</guid><pubDate>${rfc822(e.date)}</pubDate><description>${xml(description)}</description></item>`;
  });
  const last = latestNewsDate(changelog);
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>XYZ Games · Novedades</title><link>${absolute('/es/novedades/')}</link><atom:link href="${absolute('/es/novedades/rss.xml')}" rel="self" type="application/rss+xml"/><description>${xml(t('es', 'news.metaDescription'))}</description><language>es</language>${last ? `<lastBuildDate>${rfc822(last)}</lastBuildDate>` : ''}${items.join('')}</channel></rss>
`;
  return new Response(body, { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
};
