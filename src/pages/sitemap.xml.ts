import type { APIRoute } from 'astro';
import { routes } from '../lib/data.ts';
import { absolute } from '../lib/seo.ts';

/**
 * Generated from the route registry: only canonical, indexable pages that the
 * build publishes. No favourites, JSON, 404, query strings or the root language
 * selector. lastmod only where a substantial change date is recorded.
 */
export const GET: APIRoute = () => {
  const urls = routes
    .map((r) => `<url><loc>${absolute(r.path)}</loc>${r.lastmod ? `<lastmod>${r.lastmod}</lastmod>` : ''}</url>`)
    .join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
};
