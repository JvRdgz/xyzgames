import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { buildImage, verifyImageBuild, srcsetOf, inkLuminance, panelContrast, SOCIAL, type ImageBuild } from '../src/lib/image-pipeline.ts';
import { toAsset } from '../src/lib/images.ts';
import { imageView, cardView, cardStrings } from '../src/lib/view.ts';
import { cardHtml, coverHtml } from '../src/lib/card-html.ts';
import { resolveContentLocale, languageName, FALLBACK_ORDER } from '../src/lib/editorial-links.ts';
import { readState, stateUrl, sanitizeState, isFiltered, pageFromPath } from '../src/scripts/catalog.ts';
import type { IntegratedImage } from '../src/lib/image-manifest.ts';
import { buildCatalog, type Inputs } from '../src/lib/catalog.ts';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const games = buildCatalog({
  catalog: read('catalogo-ps2.json'),
  extra: read('src/data/other-platforms.json'),
  editorial: read('src/data/editorial.json'),
  linkStatus: read('src/data/link-status.json'),
  playtests: read('src/data/playtests.json'),
} as Inputs);

describe('estado de navegación del catálogo (A)', () => {
  const allowed = { platforms: ['PS2', 'PS3', 'PC', 'Otras'], genres: ['racing', 'action'] };
  it('la página sale de la ruta estática cuando no hay ?pagina', () => {
    expect(readState(new URL('http://x/es/pagina/2/')).page).toBe(2);
    expect(readState(new URL('http://x/de/pagina/4/')).page).toBe(4);
    expect(readState(new URL('http://x/es/')).page).toBe(1);
    expect(pageFromPath('/es/juego/tetris/')).toBeNull();
  });
  it('?pagina válido tiene precedencia; uno inválido se ignora', () => {
    expect(readState(new URL('http://x/es/pagina/2/?pagina=3')).page).toBe(3);
    expect(readState(new URL('http://x/es/pagina/2/?pagina=abc')).page).toBe(2);
    expect(readState(new URL('http://x/es/?pagina=0')).page).toBe(1);
    expect(readState(new URL('http://x/es/?pagina=-4')).page).toBe(1);
  });
  it('sin filtros la URL canónica es la página estática; con filtros, la base con parámetros', () => {
    expect(stateUrl('es', { q: '', platform: '', genre: '', page: 1 })).toBe('/es/');
    expect(stateUrl('es', { q: '', platform: '', genre: '', page: 3 })).toBe('/es/pagina/3/');
    expect(stateUrl('ru', { q: 'nfs', platform: 'PS2', genre: '', page: 2 })).toBe('/ru/?q=nfs&plataforma=PS2&pagina=2');
    expect(stateUrl('es', { q: '   ', platform: '', genre: '', page: 2 })).toBe('/es/pagina/2/');
  });
  it('normaliza valores desconocidos y páginas fuera de rango', () => {
    const s = sanitizeState({ q: ' ', platform: 'XBOX', genre: 'racing', page: 99 }, allowed, 4);
    expect(s).toEqual({ q: '', platform: '', genre: 'racing', page: 4 });
    expect(isFiltered(s)).toBe(true);
    expect(sanitizeState({ q: '', platform: '', genre: '', page: 0 }, allowed, 4).page).toBe(1);
  });
  it('URL antigua ?pagina=2 sin filtros se normaliza a /pagina/2/ y no vuelve a cambiar (sin bucle)', () => {
    const legacy = readState(new URL('http://x/es/?pagina=2'));
    const target = stateUrl('es', legacy);
    expect(target).toBe('/es/pagina/2/');
    expect(stateUrl('es', readState(new URL(`http://x${target}`)))).toBe(target);
  });
});

describe('enlaces editoriales entre idiomas (C)', () => {
  it('usa el idioma actual si el contenido existe en él', () => {
    expect(resolveContentLocale(['es', 'de'], 'de')).toBe('de');
    expect(resolveContentLocale(['es'], 'es')).toBe('es');
  });
  it('si no existe, aplica la preferencia explícita (es → en → resto), no el orden de archivos', () => {
    expect(resolveContentLocale(['es'], 'en')).toBe('es');
    expect(resolveContentLocale(['de', 'en'], 'fr')).toBe('en');
    expect(resolveContentLocale(['it', 'pl'], 'ru')).toBe('pl');
    expect(resolveContentLocale(['pl', 'it'], 'ru')).toBe('pl');
    expect(resolveContentLocale([], 'es')).toBeNull();
    expect(FALLBACK_ORDER.slice(0, 2)).toEqual(['es', 'en']);
  });
  it('nombra el idioma de destino en el idioma del lector', () => {
    expect(languageName('en', 'es')).toBe('Spanish');
    expect(languageName('fr', 'es')).toBe('espagnol');
    expect(languageName('ru', 'es')).toBe('испанский');
    expect(languageName('es', 'es')).toBe('español');
    expect(languageName('de', 'es')).toBe('Spanisch');
  });
});

describe('pipeline real de imágenes (D) con un recurso de prueba propio', () => {
  let dir: string;
  let build: ImageBuild;
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'xyz-img-'));
    // Own fixture, outside the published catalogue: an 800×1000 vertical "box".
    await sharp({ create: { width: 800, height: 1000, channels: 3, background: '#335577' } }).png().toFile(join(dir, 'fixture.png'));
    build = await buildImage({ id: 'fixture', input: join(dir, 'fixture.png'), outDir: join(dir, 'out'), urlPrefix: '/img/games', background: '#10151d' });
  }, 60_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const fileFor = (src: string) => join(dir, 'out', src.replace('/img/games/', ''));

  it('genera AVIF y WebP sin ampliar y sin deformar', () => {
    expect(build.original).toEqual({ width: 800, height: 1000 });
    const webp = build.variants.filter((v) => v.format === 'webp');
    expect(webp.map((v) => v.width)).toEqual([160, 320, 480, 640]);
    for (const v of build.variants) expect(v.height).toBe(Math.round((1000 * v.width) / 800));
    expect(srcsetOf(build, 'avif')).toMatch(/fixture-[0-9a-f]{10}-160\.avif 160w, .*640w$/);
  });
  it('los archivos existen y miden lo declarado; la verificación detecta errores', async () => {
    expect(await verifyImageBuild(build, fileFor)).toEqual([]);
    const lied = { ...build, fallback: { ...build.fallback, width: 999 } };
    expect((await verifyImageBuild(lied, fileFor)).join('\n')).toMatch(/fallback .* mide 480×600, declarado 999×600/);
    const missing = { ...build, social: { ...build.social, src: '/img/games/nope.png' } };
    expect((await verifyImageBuild(missing, fileFor)).join('\n')).toMatch(/falta imagen social/);
  });
  it('la imagen social es un archivo propio de 1200×630 con sus dimensiones reales', async () => {
    expect(build.social).toMatchObject(SOCIAL);
    const m = await sharp(readFileSync(fileFor(build.social.src))).metadata();
    expect([m.width, m.height]).toEqual([1200, 630]);
  });
  it('el modelo visual usa las dimensiones del archivo servido, no las del original', () => {
    const rec: IntegratedImage = {
      status: 'integrated', title: 'Fixture', file: 'src/assets/games/fixture.png', kind: 'cover', represents: 'Portada PAL de la edición PS2', historicCover: true,
      source: 'https://example.org/f', downloadUrl: 'https://example.org/f.png', holder: 'H', author: 'A', license: 'L', licenseUrl: 'https://example.org/l', restrictions: 'R',
      width: 800, height: 1000, obtainedAt: '2026-12-02', fit: 'contain',
    };
    const asset = toAsset(rec, build, 'PS2');
    expect(asset.src).toBe(build.fallback.src);
    expect([asset.width, asset.height]).toEqual([480, 600]);
    expect(asset.social).toEqual({ src: build.social.src, width: 1200, height: 630 });
    // historicCover llega al modelo visual y se traduce.
    expect(imageView('es', 'Fixture', asset)!.caption).toBe('Portada de la edición original de PS2, no de la versión web.');
    expect(imageView('de', 'Fixture', asset)!.caption).toBe('Cover der ursprünglichen PS2-Edition, nicht der Webversion.');
    expect(existsSync(fileFor(asset.src))).toBe(true);
  });
  it('sizes depende del contexto: tarjeta y portada de ficha', () => {
    const rec = { ...({} as IntegratedImage), status: 'integrated' as const, kind: 'logo' as const, fit: 'contain' as const, historicCover: false, panel: 'light' as const, holder: 'H', author: 'A', license: 'PD-textlogo', licenseUrl: '', source: '', restrictions: '' };
    const asset = toAsset(rec, build, null);
    const view = cardView('es', games[0], asset);
    expect(cardHtml(view, cardStrings('es'))).toContain('sizes="(min-width: 1024px) 280px');
    expect(coverHtml(view, true, 'DETAIL')).toContain('sizes="DETAIL"');
    expect(coverHtml(view, true, 'DETAIL')).toContain('panel-light');
    expect(view.image!.alt).toBe(`Logotipo de ${games[0].title}`);
    expect(view.image!.caption).toMatch(/No es una portada/);
  });
  it('detecta la tinta de un logotipo para elegir panel', async () => {
    const dark = join(dir, 'dark.png');
    await sharp({ create: { width: 50, height: 20, channels: 4, background: { r: 10, g: 10, b: 10, alpha: 1 } } }).png().toFile(dark);
    expect(await inkLuminance(dark)).toBeLessThan(40);
    writeFileSync(join(dir, 'noop.txt'), '');
  });
});

describe('panel de logotipos por contraste (revisión AdSense §3)', () => {
  it('un logotipo amarillo o gris claro va sobre panel oscuro; uno negro, sobre panel claro', async () => {
    const d = mkdtempSync(join(tmpdir(), 'xyz-panel-'));
    try {
      const make = async (name: string, rgb: [number, number, number]) => {
        const p = join(d, name);
        await sharp({ create: { width: 60, height: 20, channels: 4, background: { r: rgb[0], g: rgb[1], b: rgb[2], alpha: 1 } } }).png().toFile(p);
        return p;
      };
      expect((await panelContrast(await make('yellow.png', [250, 210, 40]))).best).toBe('dark');
      expect((await panelContrast(await make('grey.png', [200, 200, 200]))).best).toBe('dark');
      expect((await panelContrast(await make('black.png', [10, 10, 10]))).best).toBe('light');
      const red = await panelContrast(await make('red.png', [200, 20, 20]));
      expect(red.light).toBe(1); // mean-luminance rule would also say light, but the share is what is checked
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });
});
