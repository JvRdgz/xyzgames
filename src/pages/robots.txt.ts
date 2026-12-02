import type { APIRoute } from 'astro';
import { absolute } from '../lib/seo.ts';

/** Crawling is allowed everywhere (CSS/JS/JSON needed to render are not blocked). Private pages use noindex instead. */
export const GET: APIRoute = () =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${absolute('/sitemap.xml')}\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
