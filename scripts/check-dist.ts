/**
 * Crawls the production build in dist/ (no server, no network):
 * internal links and assets resolve, canonical/hreflang are absolute, valid
 * and reciprocal, JSON-LD parses, one <h1> per page, the sitemap lists exactly
 * the indexable pages and nothing private, robots.txt points at the sitemap.
 * Run after `astro build`: npm run check:dist
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { verifyImageBuild, type ImageBuild } from '../src/lib/image-pipeline.ts';
import { ADSENSE_CLIENT, ADSENSE_LOADER_SRC, PRODUCTION_HOSTS, resolveAdsConfig } from '../src/config/ads.ts';
import { adsTxtIssues } from '../src/lib/ads-txt.ts';

const SITE = 'https://xyzgamesonline.com';
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const errors: string[] = [];
const err = (m: string) => errors.push(m);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const toUrlPath = (file: string) => {
  const rel = '/' + relative(dist, file).split(sep).join('/');
  return rel.endsWith('/index.html') ? rel.slice(0, -'index.html'.length) : rel;
};
function resolves(path: string): boolean {
  const clean = decodeURI(path.split(/[?#]/)[0]);
  if (clean.endsWith('/')) return existsSync(join(dist, clean, 'index.html'));
  return existsSync(join(dist, clean));
}
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]?.replace(/&amp;/g, '&');

const htmlFiles = walk(dist).filter((f) => f.endsWith('.html'));
const pages = new Map<string, { canonical?: string; alternates: Map<string, string>; noindex: boolean }>();

for (const file of htmlFiles) {
  const path = toUrlPath(file);
  const html = readFileSync(file, 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  const noindex = /<meta name="robots" content="noindex/.test(head);
  const canonical = head.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  const alternates = new Map<string, string>();
  for (const m of head.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)) alternates.set(m[1], m[2]);
  pages.set(path, { canonical, alternates, noindex });

  if (path !== '/404.html') {
    if (!canonical) err(`${path}: sin canonical`);
    else if (canonical !== SITE + path) err(`${path}: canonical ${canonical} no es autorreferente`);
  }
  for (const [lang, href] of alternates) {
    if (!href.startsWith(SITE + '/')) err(`${path}: hreflang ${lang} no absoluto al dominio: ${href}`);
    else if (!resolves(href.slice(SITE.length))) err(`${path}: hreflang ${lang} apunta a una página inexistente ${href}`);
    if (lang !== 'x-default' && !/^[a-z]{2}(-[A-Z]{2})?$/.test(lang)) err(`${path}: código hreflang inválido ${lang}`);
  }
  if (alternates.size && !alternates.has('x-default')) err(`${path}: hreflang sin x-default`);
  if (alternates.size && ![...alternates.values()].includes(SITE + path)) err(`${path}: hreflang no incluye la propia página`);

  const h1 = html.match(/<h1[\s>]/g)?.length ?? 0;
  if (h1 !== 1) err(`${path}: ${h1} elementos h1`);
  if (!/<title>[^<]+<\/title>/.test(head)) err(`${path}: sin <title>`);
  if (!/<meta name="description" content="[^"]+"/.test(head) && path !== '/') err(`${path}: sin meta description`);
  if (path !== '/' && path !== '/404.html' && !/<meta property="og:image" content="https:\/\//.test(head)) err(`${path}: sin og:image absoluta`);

  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(m[1]);
      if (data['@context'] !== 'https://schema.org') err(`${path}: JSON-LD sin @context schema.org`);
      for (const k of ['aggregateRating', 'review', 'offers', 'potentialAction']) if (k in data) err(`${path}: JSON-LD con propiedad no soportada ${k}`);
    } catch (e) {
      err(`${path}: JSON-LD inválido (${(e as Error).message})`);
    }
  }
  for (const m of html.matchAll(/<(a|link|img|source|script)\b[^>]*>/g)) {
    const tag = m[0];
    for (const name of ['href', 'src']) {
      const v = attr(tag, name);
      if (v && v.startsWith('/') && !v.startsWith('//') && !resolves(v)) err(`${path}: enlace interno roto ${v}`);
    }
    const srcset = attr(tag, 'srcset');
    if (srcset) for (const part of srcset.split(',')) {
      const u = part.trim().split(/\s+/)[0];
      if (u.startsWith('/') && !resolves(u)) err(`${path}: imagen inexistente ${u}`);
    }
    if (m[1] === 'img' && !/\salt="/.test(tag)) err(`${path}: <img> sin alt`);
  }
}

// hreflang reciprocity
for (const [path, p] of pages) {
  for (const [lang, href] of p.alternates) {
    if (lang === 'x-default') continue;
    const other = pages.get(href.slice(SITE.length));
    if (other && ![...other.alternates.values()].includes(SITE + path)) err(`${path}: hreflang ${lang} no recíproco con ${href}`);
  }
}

// sitemap
const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
if (!sitemap.startsWith('<?xml') || !sitemap.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')) err('sitemap.xml: cabecera inválida');
const locs = [...sitemap.matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?<\/url>/g)];
if (locs.length !== (sitemap.match(/<url>/g)?.length ?? 0)) err('sitemap.xml: entradas mal formadas');
const inSitemap = new Set<string>();
for (const [, loc, lastmod] of locs) {
  if (!loc.startsWith(SITE + '/')) err(`sitemap: URL fuera del dominio ${loc}`);
  const path = loc.slice(SITE.length);
  if (/[?#]/.test(path) || path.endsWith('.json')) err(`sitemap: URL no canónica ${loc}`);
  inSitemap.add(path);
  const page = pages.get(path);
  if (!page) err(`sitemap: ${loc} no existe en dist`);
  else if (page.noindex) err(`sitemap: ${loc} tiene noindex`);
  if (lastmod && !/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) err(`sitemap: lastmod inválido ${lastmod}`);
}
for (const [path, p] of pages) {
  if (path === '/' || path === '/404.html' || p.noindex) continue;
  if (!inSitemap.has(path)) err(`sitemap: falta la página indexable ${path}`);
}
for (const [path, p] of pages) if (path.includes('/favoritos/') && !p.noindex) err(`${path}: vista personal sin noindex`);

// robots + rss
const robots = readFileSync(join(dist, 'robots.txt'), 'utf8');
if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) err('robots.txt: falta la referencia absoluta al sitemap');
if (/Disallow:\s*\/\S/.test(robots)) err('robots.txt: bloquea rutas');
const rss = readFileSync(join(dist, 'es/novedades/rss.xml'), 'utf8');
for (const m of rss.matchAll(/<link>([^<]+)<\/link>/g)) if (!m[1].startsWith(SITE + '/') || !pages.has(m[1].slice(SITE.length))) err(`rss: enlace no canónico ${m[1]}`);

// ---------- images ----------
const buildsFile = fileURLToPath(new URL('../src/data/generated/image-builds.json', import.meta.url));
const builds: Record<string, ImageBuild> = existsSync(buildsFile) ? JSON.parse(readFileSync(buildsFile, 'utf8')) : {};
const fileFor = (src: string) => join(dist, decodeURI(src));
for (const b of Object.values(builds)) (await verifyImageBuild(b, fileFor)).forEach(err);
const bySrc = new Map<string, { w: number; h: number }>();
for (const b of Object.values(builds)) for (const v of [...b.variants, b.fallback]) bySrc.set(v.src, { w: v.width, h: v.height });
let imgCount = 0;
for (const file of htmlFiles) {
  const path = toUrlPath(file);
  const html = readFileSync(file, 'utf8');
  for (const m of html.matchAll(/<img\s[^>]*>/g)) {
    const src = attr(m[0], 'src') ?? '';
    if (!src.startsWith('/img/games/')) continue;
    imgCount++;
    const real = bySrc.get(src);
    if (!real) { err(`${path}: <img> ${src} no pertenece a ninguna variante generada`); continue; }
    if (Number(attr(m[0], 'width')) !== real.w || Number(attr(m[0], 'height')) !== real.h) err(`${path}: <img> ${src} declara ${attr(m[0], 'width')}×${attr(m[0], 'height')}, el archivo mide ${real.w}×${real.h}`);
    if (!attr(m[0], 'alt')) err(`${path}: <img> ${src} sin alt`);
  }
  // Social image metadata must describe the file actually served.
  const og = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
  if (og?.startsWith(SITE + '/')) {
    const ow = Number(html.match(/<meta property="og:image:width" content="(\d+)"/)?.[1]);
    const oh = Number(html.match(/<meta property="og:image:height" content="(\d+)"/)?.[1]);
    const local = fileFor(og.slice(SITE.length));
    if (!existsSync(local)) err(`${path}: og:image inexistente ${og}`);
    else if (path.includes('/juego/') || path === '/es/') {
      const meta = await sharp(readFileSync(local)).metadata();
      if (meta.width !== ow || meta.height !== oh) err(`${path}: og:image ${og} mide ${meta.width}×${meta.height}, declarado ${ow}×${oh}`);
    }
  }
}
// Static render vs dynamic index: the same card must carry the same image.
for (const locale of ['es', 'en', 'de', 'ru']) {
  const index: { id: string; image: { src: string; width: number; height: number; avif: string } | null }[] = JSON.parse(readFileSync(join(dist, locale, 'index.json'), 'utf8'));
  const byId = new Map(index.map((c) => [c.id, c]));
  for (const page of ['index.html', 'pagina/2/index.html']) {
    const html = readFileSync(join(dist, locale, page), 'utf8');
    const cards = [...html.matchAll(/<article class="card" data-id="([^"]+)">([\s\S]*?)<\/article>/g)];
    cards.forEach(([, id, body], i) => {
      const img = body.match(/<img\s[^>]*>/)?.[0];
      const dyn = byId.get(id)?.image ?? null;
      if (!!img !== !!dyn) err(`/${locale}/${page}: ${id} imagen estática ${!!img} ≠ índice ${!!dyn}`);
      if (img && dyn && (attr(img, 'src') !== dyn.src || Number(attr(img, 'width')) !== dyn.width)) err(`/${locale}/${page}: ${id} difiere entre HTML e índice`);
      if (img && page === 'index.html') {
        const lazy = attr(img, 'loading') === 'lazy';
        if (i < 4 && lazy) err(`/${locale}/: la tarjeta ${i + 1} (primer viewport) usa lazy`);
        if (i >= 4 && !lazy) err(`/${locale}/: la tarjeta ${i + 1} no usa lazy`);
      }
    });
  }
}


// ---------- advertising ----------
// Policy: loader only on extended game pages and guides in the language they were written in.
const expectedAds = new Set<string>();
for (const [dir, route] of [['fichas', 'juego'], ['guias', 'guias']] as const) {
  const base = fileURLToPath(new URL(`../src/content/${dir}/`, import.meta.url));
  for (const loc of readdirSync(base)) for (const f of readdirSync(join(base, loc))) if (f.endsWith('.md')) expectedAds.add(`/${loc}/${route}/${f.replace(/\.md$/, '')}/`);
}
const adsPages: string[] = [];
// The artifact must carry the mode the build was configured with (Actions: vars.ADSENSE_MODE || 'auto').
const expectedMode = resolveAdsConfig(process.env).mode;
for (const file of htmlFiles) {
  const path = toUrlPath(file);
  const html = readFileSync(file, 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  const p = pages.get(path)!;
  if (/<script[^>]*\ssrc="[^"]*googlesyndication/.test(html)) err(`${path}: etiqueta estática de AdSense (se cargaría también en localhost)`);
  const configs = html.match(/<script type="application\/json" id="xyz-ads-config">/g)?.length ?? 0;
  const loaders = html.match(/<script data-ads-loader>/g)?.length ?? 0;
  if (configs > 1 || loaders > 1) err(`${path}: ${loaders} cargadores / ${configs} configuraciones de anuncios`);
  if (configs !== loaders) err(`${path}: cargador y configuración de anuncios desparejados`);
  if (loaders) {
    adsPages.push(path);
    const cfg = JSON.parse(html.match(/<script type="application\/json" id="xyz-ads-config">([\s\S]*?)<\/script>/)![1]);
    if (cfg.mode !== expectedMode) err(`${path}: modo publicitario ${cfg.mode}, se esperaba ${expectedMode}`);
    if (cfg.client !== ADSENSE_CLIENT || cfg.src !== ADSENSE_LOADER_SRC) err(`${path}: publisher o URL del cargador distintos de ${ADSENSE_CLIENT}`);
    if (cfg.hosts.some((h: string) => !(PRODUCTION_HOSTS as readonly string[]).includes(h))) err(`${path}: hostname no productivo en la configuración de anuncios`);
    if (!head.includes('data-ads-loader')) err(`${path}: el cargador no está en <head>`);
  }
  if (loaders && !expectedAds.has(path)) err(`${path}: cargador de anuncios en una página no elegible`);
  if (!loaders && expectedAds.has(path)) err(`${path}: página elegible sin cargador integrado`);
  const meta = head.match(/<meta name="google-adsense-account" content="([^"]+)"/)?.[1];
  if (!p.noindex && path !== '/' && meta !== ADSENSE_CLIENT) err(`${path}: falta meta google-adsense-account con ${ADSENSE_CLIENT}`);
  if (p.noindex && meta) err(`${path}: meta de AdSense en página noindex`);
}
for (const f of walk(join(dist, '_astro'))) if (/\.js$/.test(f) && readFileSync(f, 'utf8').includes('adsbygoogle')) err(`${relative(dist, f)}: el cargador de AdSense acabó empaquetado en un módulo`);
const adsTxtFile = join(dist, 'ads.txt');
if (!existsSync(adsTxtFile)) err('ads.txt no está en dist/');
else for (const issue of adsTxtIssues(readFileSync(adsTxtFile, 'utf8'))) err(`ads.txt: ${issue}`);
console.log(`Publicidad: modo ${expectedMode}; cargador integrado en ${adsPages.length} páginas elegibles (esperadas ${expectedAds.size}); ads.txt comprobado`);
console.log(`Imágenes generadas: ${Object.keys(builds).length} juegos · <img> de juegos en HTML: ${imgCount}`);
console.log(`Páginas HTML: ${pages.size} · En sitemap: ${inSitemap.size} · noindex: ${[...pages.values()].filter((p) => p.noindex).length}`);
if (errors.length) {
  for (const e of errors.slice(0, 80)) console.error(`✖ ${e}`);
  console.error(`\n${errors.length} errores en la compilación.`);
  process.exit(1);
}
console.log('✔ Compilación rastreada sin errores.');
