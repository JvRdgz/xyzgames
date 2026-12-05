import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { buildCatalog, type Inputs } from '../src/lib/catalog.ts';
import { cardStrings, cardView, type ImageAsset } from '../src/lib/view.ts';
import { cardHtml, cardsHtml, EAGER_CARDS } from '../src/lib/card-html.ts';
import { genreTopics, platformTopics, topicGames, autoRelated, TOPIC_MIN_GAMES } from '../src/lib/taxonomy.ts';
import { buildRoutes, alternatesFor } from '../src/lib/routes.ts';
import { serializeJsonLd, fullTitle, videoGameLd, collectionLd } from '../src/lib/seo.ts';
import { parseFrontmatter, validateFicha, validateGuide, internalLinks, type FichaMeta, type GuideMeta } from '../src/lib/editorial-schema.ts';
import { validateImageManifest, type ImageManifest } from '../src/lib/image-manifest.ts';
import { validateChangelog, sortedNews, addedAfterInitial, type Changelog } from '../src/lib/news.ts';
import { readIds, writeIds, toggleFavorite, recordRecent, pruneIds, FAVORITES_KEY, RECENT_KEY, MAX_RECENT, type KV } from '../src/scripts/personal.ts';
import { LOCALES, t, type Locale } from '../src/i18n/ui.ts';

const root = new URL('../', import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const inputs: Inputs = {
  catalog: read('catalogo-ps2.json'),
  extra: read('src/data/other-platforms.json'),
  editorial: read('src/data/editorial.json'),
  linkStatus: read('src/data/link-status.json'),
  playtests: read('src/data/playtests.json'),
};
const games = buildCatalog(inputs);
const byTitle = (title: string) => games.find((g) => g.title === title)!;
const gamesById = new Map(games.map((g) => [g.id, g]));

function content<T>(dir: string) {
  const base = new URL(`src/content/${dir}/`, root);
  return readdirSync(base).flatMap((locale) =>
    readdirSync(new URL(`${locale}/`, base)).map((f) => ({
      locale: locale as Locale,
      slug: f.replace(/\.md$/, ''),
      ...parseFrontmatter<T>(readFileSync(new URL(`${locale}/${f}`, base), 'utf8')),
    })),
  );
}
const fichas = content<FichaMeta>('fichas');
const guides = content<GuideMeta>('guias');
const changelog: Changelog = read('src/data/changelog.json');
const routes = buildRoutes({
  games,
  pageSize: 24,
  catalogReviewDate: inputs.catalog.reviewDate,
  fichas: fichas.map((f) => ({ locale: f.locale, gameId: f.data.gameId, reviewedAt: f.data.reviewedAt })),
  guides: guides.map((g) => ({ locale: g.locale, slug: g.slug, reviewedAt: g.data.reviewedAt })),
  latestNewsDate: '2026-12-02',
});
const paths = new Set(routes.map((r) => r.path));

/** In-memory storage; `fail` simulates a blocked/full localStorage. */
function memory(fail = false): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => { if (fail) throw new Error('QuotaExceeded'); data.set(k, v); },
    removeItem: (k) => { data.delete(k); },
  };
}

describe('arquitectura temática', () => {
  it('publica solo géneros con suficiente contenido', () => {
    const { published, filterOnly } = genreTopics(games);
    expect(published.map((x) => x.slug).sort()).toEqual(['accion', 'carreras', 'deportes', 'lucha']);
    for (const x of published) expect(x.count).toBeGreaterThanOrEqual(TOPIC_MIN_GAMES);
    expect(filterOnly.map((x) => x.value)).toContain('puzzle');
  });
  it('publica PS2 y no crea páginas para PS3 ni PC', () => {
    const { published, filterOnly } = platformTopics(games);
    expect(published.map((x) => x.slug)).toEqual(['ps2']);
    expect(topicGames(games, published[0]).length).toBeGreaterThanOrEqual(79);
    expect(topicGames(games, published[0]).every((g) => g.platforms.includes('PS2'))).toBe(true);
    expect(filterOnly.map((x) => x.value).sort()).toEqual(['Otras', 'PC', 'PS3']);
    expect([...paths].some((p) => p.includes('/plataforma/ps3/'))).toBe(false);
  });
  it('la página PS2 se pagina con rutas propias', () => {
    expect(paths.has('/es/plataforma/ps2/')).toBe(true);
    expect(paths.has('/es/plataforma/ps2/pagina/4/')).toBe(true);
    expect(paths.has('/es/plataforma/ps2/pagina/5/')).toBe(false);
  });
  it('relacionados automáticos: mismo género y plataforma, sin el propio juego', () => {
    const g = byTitle('Tekken 5');
    const rel = autoRelated(games, g);
    expect(rel.length).toBeGreaterThan(0);
    for (const r of rel) {
      expect(r.id).not.toBe(g.id);
      expect(r.genre).toBe('fighting');
      expect(r.platforms).toContain('PS2');
    }
  });
});

describe('rutas, sitemap y hreflang', () => {
  it('excluye favoritos, JSON y la raíz', () => {
    for (const r of routes) {
      expect(r.path).not.toMatch(/favoritos|\.json|\?/);
      expect(r.path).not.toBe('/');
    }
  });
  it('las guías solo existen en español y sus alternates no inventan traducciones', () => {
    expect(routes.filter((r) => r.key.startsWith('guide:')).every((r) => r.locale === 'es')).toBe(true);
    expect(Object.keys(alternatesFor(routes, 'guide:problemas-de-carga'))).toEqual(['es']);
    expect(Object.keys(alternatesFor(routes, 'game:tetris'))).toEqual([...LOCALES]);
  });
  it('lastmod solo con fechas registradas: fichas y novedades, nunca listados', () => {
    expect(routes.find((r) => r.path === '/es/')!.lastmod).toBeUndefined();
    expect(routes.find((r) => r.path === '/es/juego/tetris/')!.lastmod).toBe('2026-12-02');
    for (const r of routes) if (r.lastmod) expect(r.lastmod).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('cada ruta es única', () => {
    expect(paths.size).toBe(routes.length);
  });
});

describe('metadatos y JSON-LD', () => {
  it('serializa JSON-LD sin poder cerrar el <script>', () => {
    const s = serializeJsonLd({ name: '</script><script>alert(1)</script> & ' + String.fromCharCode(0x2028) });
    expect(s).not.toMatch(/[<>&]/);
    expect(s).not.toContain(String.fromCharCode(0x2028));
    expect(JSON.parse(s).name).toContain('</script>');
  });
  it('no repite la marca en el title', () => {
    expect(fullTitle('Juegos de navegador y clásicos online')).toBe('Juegos de navegador y clásicos online | XYZ Games');
    expect(fullTitle('XYZ Games')).toBe('XYZ Games');
  });
  it('VideoGame solo con propiedades verificadas', () => {
    const ld = videoGameLd({ path: '/es/juego/tetris/', name: 'Tetris', alternateName: [], platforms: ['Otras'], genre: 'Puzle' });
    expect(ld).not.toHaveProperty('aggregateRating');
    expect(ld).not.toHaveProperty('offers');
    expect(ld).not.toHaveProperty('gamePlatform');
    expect(ld.url).toBe('https://xyzgamesonline.com/es/juego/tetris/');
  });
  it('ItemList enlaza a fichas internas con posiciones de la página visible', () => {
    const ld = collectionLd({ locale: 'es', path: '/es/pagina/2/', name: 'x', description: 'y', offset: 24, items: [{ name: 'A', path: '/es/juego/a/' }] });
    expect(ld.mainEntity.itemListElement[0]).toMatchObject({ position: 25, url: 'https://xyzgamesonline.com/es/juego/a/' });
  });
  it('H1 y title de portada traducidos en los ocho idiomas', () => {
    expect(t('es', 'home.h1')).toBe('Juegos de navegador: descubre clásicos y versiones web');
    expect(t('es', 'home.title')).toBe('Juegos de navegador y clásicos online');
    for (const l of LOCALES) if (l !== 'es') expect(t(l, 'home.h1')).not.toBe(t('es', 'home.h1'));
  });
});

describe('contenido editorial', () => {
  it('hay al menos ocho fichas ampliadas de los juegos pedidos', () => {
    const ids = fichas.map((f) => f.data.gameId).sort();
    for (const title of ['Grand Theft Auto: San Andreas', 'Need for Speed: Most Wanted (2005)', 'Need for Speed: Underground 2', 'God Of War', 'Resident Evil 4', 'Gran Turismo 4', 'Tetris', 'Minecraft Classic']) {
      expect(ids).toContain(byTitle(title).id);
    }
  });
  it('fichas y guías pasan la validación y sus enlaces internos existen', () => {
    for (const f of fichas) expect(validateFicha(f.data, f.body, f, { gamesById, knownPaths: paths }).errors).toEqual([]);
    for (const g of guides) expect(validateGuide(g.data, g.body, g, { gamesById, knownPaths: paths })).toEqual([]);
    expect(guides).toHaveLength(3);
  });
  it('cada ficha enlaza al menos a otra ficha interna', () => {
    for (const f of fichas) expect(internalLinks(f.body).some((p) => p.includes('/juego/'))).toBe(true);
  });
  it('detecta relacionados inexistentes y enlaces rotos', () => {
    const bad: FichaMeta = { gameId: 'g081', reviewedAt: '2026-12-02', summary: 's', related: [{ id: 'g999', reason: 'x' }], sources: [{ url: 'https://a.b/', title: 't', accessed: '2026-12-02' }] };
    const r = validateFicha(bad, '[x](/es/juego/no-existe/)', { locale: 'es', slug: 'tetris' }, { gamesById, knownPaths: paths });
    expect(r.errors.join('\n')).toMatch(/relacionado desconocido g999/);
    expect(r.errors.join('\n')).toMatch(/enlace interno roto/);
  });
  it('no publica español bajo otros idiomas', () => {
    for (const f of [...fichas, ...guides]) expect(f.locale).toBe('es');
  });
});

describe('novedades', () => {
  const ids = new Set(games.map((g) => g.id));
  it('el registro es válido y no presenta el catálogo inicial como nuevo', () => {
    expect(validateChangelog(changelog, ids, new Set(guides.map((g) => g.slug)), new Set(fichas.map((f) => f.data.gameId)))).toEqual([]);
    const addedIds = addedAfterInitial(changelog).map((e) => e.gameId);
    expect(addedIds).toContain('g083');
    expect(addedIds).not.toContain('g001');
    expect(addedIds).not.toContain('g079');
  });
  it('rechaza un juego inventado y una ficha ampliada inexistente', () => {
    const bad: Changelog = { initialCatalog: { date: '2026-12-02', note: '' }, entries: [{ date: '2026-12-03', type: 'added', gameId: 'g999' }, { date: '2026-12-03', type: 'editorial', gameId: 'g050' }] };
    const out = validateChangelog(bad, ids, new Set(), new Set());
    expect(out.join('\n')).toMatch(/juego desconocido g999/);
    expect(out.join('\n')).toMatch(/g050 no tiene ficha ampliada/);
  });
  it('ordena de más reciente a más antigua', () => {
    const cl: Changelog = { initialCatalog: { date: '2026-01-01', note: '' }, entries: [{ date: '2026-02-01', type: 'added', gameId: 'g001' }, { date: '2026-03-01', type: 'added', gameId: 'g002' }] };
    expect(sortedNews(cl).map((e) => e.gameId)).toEqual(['g002', 'g001']);
  });
});

describe('imágenes', () => {
  const manifest: ImageManifest = read('src/data/images.json');
  it('hay un registro por ID estable y el manifiesto es válido', () => {
    expect(validateImageManifest(manifest, games, (p) => existsSync(new URL(p, root)))).toEqual([]);
    expect(Object.keys(manifest.images)).toHaveLength(games.length);
  });
  it('una imagen integrada exige procedencia, licencia y archivo local', () => {
    const bad = { ...manifest, images: { ...manifest.images, g001: { status: 'integrated', title: 'x', file: 'https://example.com/a.jpg' } } } as unknown as ImageManifest;
    const out = validateImageManifest(bad, games, () => false).join('\n');
    expect(out).toMatch(/falta source/);
    expect(out).toMatch(/falta license/);
    expect(out).toMatch(/src\/assets\/games/);
  });
  const asset: ImageAsset = { src: '/img/games/x-480.webp', width: 480, height: 675, fit: 'contain', kind: 'cover', historicCover: true, historicPlatform: 'PS2', panel: null, avif: '/img/games/x-160.avif 160w', webp: '/img/games/x-160.webp 160w', social: { src: '/img/games/x-social.png', width: 1200, height: 630 }, credit: { holder: 'H', author: 'A', license: 'L', licenseUrl: 'https://l.example/', source: 'https://s.example/', restrictions: 'R' } };
  it('la tarjeta usa <picture> con AVIF/WebP, dimensiones y alt contextual', () => {
    const html = cardHtml(cardView('es', byTitle('Tetris'), asset), cardStrings('es'), { eager: true });
    expect(html).toContain('<source type="image/avif"');
    expect(html).toContain('<source type="image/webp"');
    expect(html).toMatch(/<img src="\/img\/games\/x-480\.webp" width="480" height="675" alt="Portada de Tetris" loading="eager"/);
    expect(html).toContain('fit-contain');
  });
  it('carga diferida solo fuera de las primeras tarjetas', () => {
    const cards = games.slice(0, 8).map((g) => cardView('es', g, asset));
    const loads = [...cardsHtml(cards, cardStrings('es')).matchAll(/loading="(\w+)"/g)].map((m) => m[1]);
    expect(loads.slice(0, EAGER_CARDS).every((l) => l === 'eager')).toBe(true);
    expect(loads.slice(EAGER_CARDS).every((l) => l === 'lazy')).toBe(true);
  });
  it('sin imagen autorizada se mantiene la portada tipográfica', () => {
    const html = cardHtml(cardView('es', byTitle('Tetris')), cardStrings('es'));
    expect(html).not.toContain('<img');
    expect(html).toContain('cover-title');
  });
});

describe('tarjeta: enlace a ficha y favorito', () => {
  const html = cardHtml(cardView('es', byTitle('God Of War')), cardStrings('es'));
  it('el enlace interno tiene texto descriptivo completo', () => {
    expect(html).toMatch(/<a class="link-details" href="\/es\/juego\/god-of-war\/"><span aria-hidden="true">Ficha<\/span><span class="sr-only">Ficha de God Of War<\/span><\/a>/);
  });
  it('el botón de favorito es accesible, oculto sin JavaScript y no anida enlaces', () => {
    expect(html).toMatch(/<button type="button" class="fav" data-fav="g005" aria-pressed="false" aria-label="Favorito: God Of War" hidden>/);
    expect(/<a\b[^>]*>(?:(?!<\/a>).)*<button/s.test(html)).toBe(false);
  });
});

describe('favoritos e historial', () => {
  it('persisten por ID y alternan', () => {
    const s = memory();
    expect(toggleFavorite(s, 'g001')).toBe(true);
    expect(toggleFavorite(s, 'g002')).toBe(true);
    expect(readIds(s, FAVORITES_KEY)).toEqual(['g002', 'g001']);
    expect(toggleFavorite(s, 'g001')).toBe(false);
    expect(readIds(s, FAVORITES_KEY)).toEqual(['g002']);
  });
  it('toleran almacenamiento corrupto', () => {
    const s = memory();
    s.data.set(FAVORITES_KEY, '{not json');
    expect(readIds(s, FAVORITES_KEY)).toEqual([]);
    s.data.set(FAVORITES_KEY, JSON.stringify(['g001', 42, '<script>', 'g001', null]));
    expect(readIds(s, FAVORITES_KEY)).toEqual(['g001']);
    s.data.set(FAVORITES_KEY, '{"a":1}');
    expect(readIds(s, FAVORITES_KEY)).toEqual([]);
  });
  it('toleran almacenamiento bloqueado o lleno', () => {
    expect(readIds(null, FAVORITES_KEY)).toEqual([]);
    expect(toggleFavorite(null, 'g001')).toBe(true);
    expect(writeIds(memory(true), FAVORITES_KEY, ['g001'])).toBe(false);
    expect(() => recordRecent(memory(true), 'g001')).not.toThrow();
  });
  it('el historial guarda como máximo 12, sin duplicados, el más reciente primero', () => {
    const s = memory();
    for (let i = 1; i <= 15; i++) recordRecent(s, `g${String(i).padStart(3, '0')}`);
    recordRecent(s, 'g010');
    const list = readIds(s, RECENT_KEY);
    expect(list).toHaveLength(MAX_RECENT);
    expect(list[0]).toBe('g010');
    expect(new Set(list).size).toBe(list.length);
  });
  it('elimina IDs retirados sin errores', () => {
    const s = memory();
    writeIds(s, FAVORITES_KEY, ['g001', 'g999']);
    expect(pruneIds(s, FAVORITES_KEY, new Set(games.map((g) => g.id)))).toEqual(['g999']);
    expect(readIds(s, FAVORITES_KEY)).toEqual(['g001']);
  });
});
