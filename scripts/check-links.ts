/**
 * Technical reachability check for every destination ("página accesible").
 * It never fails the process because of a provider: each result is recorded in
 * src/data/link-status.json and the rest of the catalogue keeps going.
 *
 *   npm run check:links            # all destinations
 *   npm run check:links -- nfsu2   # only URLs containing "nfsu2"
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { normalizeUrl } from '../src/lib/url.ts';

type Outcome =
  | 'ok' // 2xx page on the documented host/path
  | 'generic-redirect' // redirected to a provider home page or another site
  | 'parked' // domain parking / for sale page
  | 'gone' // 404 / 410
  | 'blocked' // 401/403/429 or bot challenge: needs a human check
  | 'server-error' // 5xx
  | 'unreachable'; // DNS, TLS, timeout or connection error

export interface LinkStatus {
  url: string;
  checkedAt: string;
  outcome: Outcome;
  httpStatus: number | null;
  finalUrl: string | null;
  title: string | null;
  detail: string;
}

const ROOT = new URL('..', import.meta.url);
const OUT = new URL('src/data/link-status.json', ROOT);
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const PARKED = /(domain (is )?for sale|buy this domain|this domain may be for sale|parked (free|domain)|sedoparking|dan\.com|afternic|hugedomains)/i;
// Only a real interstitial counts: Cloudflare injects passive challenge scripts into normal 200 pages.
const CHALLENGE_TITLE = /^(just a moment|attention required|ddos-guard|checking your browser)/i;

function collectUrls(): string[] {
  const catalog = JSON.parse(readFileSync(new URL('catalogo-ps2.json', ROOT), 'utf8'));
  const extra = JSON.parse(readFileSync(new URL('src/data/other-platforms.json', ROOT), 'utf8'));
  const urls = new Set<string>();
  for (const g of catalog.games) for (const d of g.destinations) urls.add(normalizeUrl(d.url));
  for (const g of catalog.otherPlatforms ?? []) urls.add(normalizeUrl(g.url));
  for (const g of extra.games) for (const d of g.destinations) urls.add(normalizeUrl(d.url));
  return [...urls];
}

async function check(url: string): Promise<LinkStatus> {
  const base = { url, checkedAt: new Date().toISOString() };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'accept-language': 'es,en;q=0.8' },
    });
    const text = (await res.text()).slice(0, 300_000);
    const title = text.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim().replace(/\s+/g, ' ').slice(0, 140) ?? null;
    const finalUrl = res.url || url;
    const from = new URL(url);
    const to = new URL(finalUrl);
    const sameHost = from.hostname.replace(/^www\./, '') === to.hostname.replace(/^www\./, '');
    const lostPath = from.pathname.length > 1 && to.pathname.replace(/\/+$/, '') === '';
    const common = { ...base, httpStatus: res.status, finalUrl, title };
    if (res.status === 404 || res.status === 410) return { ...common, outcome: 'gone', detail: `HTTP ${res.status}` };
    if ([401, 403, 429].includes(res.status) || CHALLENGE_TITLE.test(title ?? ''))
      return { ...common, outcome: 'blocked', detail: `HTTP ${res.status}; el proveedor exige verificación humana o bloquea clientes automáticos` };
    if (res.status >= 500) return { ...common, outcome: 'server-error', detail: `HTTP ${res.status}` };
    if (PARKED.test(text) || PARKED.test(title ?? '')) return { ...common, outcome: 'parked', detail: 'Página de dominio aparcado o en venta' };
    if (!sameHost || lostPath)
      return { ...common, outcome: 'generic-redirect', detail: `Redirige a ${finalUrl}` };
    if (res.ok) return { ...common, outcome: 'ok', detail: `HTTP ${res.status}` };
    return { ...common, outcome: 'server-error', detail: `HTTP ${res.status}` };
  } catch (err) {
    const e = err as Error & { cause?: { code?: string; message?: string } };
    const detail = e.name === 'AbortError' ? 'Tiempo de espera agotado (20 s)' : `${e.cause?.code ?? e.name}: ${e.cause?.message ?? e.message}`;
    return { ...base, outcome: 'unreachable', httpStatus: null, finalUrl: null, title: null, detail };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const filter = process.argv[2];
  const urls = collectUrls().filter((u) => !filter || u.includes(filter));
  const previous: Record<string, LinkStatus> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')).results ?? {} : {};
  const results: Record<string, LinkStatus> = { ...previous };
  const queue = [...urls];
  const workers = Array.from({ length: 8 }, async () => {
    while (queue.length) {
      const url = queue.shift()!;
      let r = await check(url);
      if (r.outcome === 'unreachable' || r.outcome === 'server-error') r = await check(url); // one retry
      results[url] = r;
      console.log(`${r.outcome.padEnd(16)} ${String(r.httpStatus ?? '-').padEnd(4)} ${url}  ${r.outcome === 'ok' ? '' : r.detail}`);
    }
  });
  await Promise.all(workers);
  const sorted = Object.fromEntries(Object.entries(results).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), results: sorted }, null, 2) + '\n');
  const counts: Record<string, number> = {};
  for (const r of Object.values(sorted)) counts[r.outcome] = (counts[r.outcome] ?? 0) + 1;
  console.log(`\n${urls.length} URL comprobadas. Totales en el registro:`, counts);
}

main();
