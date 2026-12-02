import type { APIRoute } from 'astro';
import { LOCALES, type Locale } from '../../i18n/ui.ts';
import { games, view } from '../../lib/data.ts';

export function getStaticPaths() {
  return LOCALES.map((locale) => ({ params: { locale } }));
}

/** Compact, localised search index downloaded on first search/filter (same CardView as the HTML, images included). */
export const GET: APIRoute = ({ params }) => {
  const locale = params.locale as Locale;
  return new Response(JSON.stringify(games.map((g) => view(locale, g))), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
