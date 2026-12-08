import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildCatalog, validateCatalog, allDestinations, interpretEdition, type Inputs } from '../src/lib/catalog.ts';
import { normalizeUrl, dedupeKey } from '../src/lib/url.ts';
import { filterAndRank, matchGroup, normalizeText } from '../src/lib/search.ts';
import { cardView } from '../src/lib/view.ts';
import { cardHtml } from '../src/lib/card-html.ts';
import { cardStrings } from '../src/lib/view.ts';
import { LOCALES, translationIssues, countLabel } from '../src/i18n/ui.ts';
import { swapLocale, pickLocale } from '../src/scripts/language.ts';
import { readState, stateToSearch } from '../src/scripts/catalog.ts';

const read = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const inputs: Inputs = {
  catalog: read('catalogo-ps2.json'),
  extra: read('src/data/other-platforms.json'),
  editorial: read('src/data/editorial.json'),
  linkStatus: read('src/data/link-status.json'),
  playtests: read('src/data/playtests.json'),
};
const games = buildCatalog(inputs);
const byTitle = (t: string) => games.find((g) => g.title === t)!;

describe('importación del catálogo', () => {
  it('importa los 79 títulos PS2 y sus 113 destinos', () => {
    const ps2 = games.filter((g) => g.inventory === 'ps2');
    expect(ps2).toHaveLength(79);
    expect(ps2.reduce((n, g) => n + allDestinations(g).length, 0)).toBe(113);
    expect(inputs.catalog.games).toHaveLength(79);
  });
  it('incluye la sección de otras plataformas y los ejemplos del diseño', () => {
    expect(byTitle('Call of Duty 4: Modern Warfare').platforms).toEqual(['PC', 'PS3']);
    expect(byTitle('Tetris')).toBeDefined();
    expect(byTitle('Minecraft Classic')).toBeDefined();
    expect(games).toHaveLength(inputs.catalog.games.length + inputs.catalog.otherPlatforms.length + inputs.extra.games.length);
    expect(games.length).toBeGreaterThanOrEqual(83);
  });
  it('conserva todos los destinos alternativos', () => {
    const mw = byTitle('Need for Speed: Most Wanted (2005)');
    expect(allDestinations(mw).map((d) => d.host)).toEqual(['nfsmwonline.com', 'nfsmwested.lauta.site', 'nfsmostwanted.gamingretro.online', 'web.nfsmwo.com']);
  });
  it('pasa la validación sin errores', () => {
    expect(validateCatalog(inputs, games).filter((i) => i.level === 'error')).toEqual([]);
  });
  it('ordena por prioridad editorial ascendente', () => {
    expect(games.slice(0, 5).map((g) => g.title)).toEqual([
      'Grand Theft Auto IV', 'Grand Theft Auto: San Andreas', 'Need for Speed: Most Wanted (2005)', 'Need for Speed: Underground 2', 'Need for Speed: Carbon',
    ]);
    for (let i = 1; i < games.length; i++) expect(games[i].editorialRank).toBeGreaterThanOrEqual(games[i - 1].editorialRank);
  });
});

describe('plataforma histórica frente a versión web', () => {
  it('distingue la consola original de la versión que se ejecuta', () => {
    expect(interpretEdition('PSP', ['PS2'])).toMatchObject({ variant: 'adaptation', browserPlatform: 'PSP' });
    expect(interpretEdition('PS2', ['PS2'])).toMatchObject({ variant: 'original', browserPlatform: 'PS2' });
    expect(interpretEdition('SA-MP · multijugador', ['PS2'])).toMatchObject({ variant: 'multiplayer', browserPlatform: 'PC' });
    expect(interpretEdition('Cuenta', ['PS2']).requirements).toContain('account');
    expect(interpretEdition('', ['PS2'])).toMatchObject({ variant: 'unspecified', browserPlatform: null });
  });
  it('NFS Underground 2 sale en PS2 y su destino principal es la versión PC', () => {
    const v = cardView('es', byTitle('Need for Speed: Underground 2'));
    expect(v.platformLabel).toBe('PS2');
    expect(v.webBuild).toBe('PC');
    expect(v.primary?.url).toBe('https://nfsu2.xyz/');
  });
  it('agrupa destinos de la misma edición', () => {
    const u2 = byTitle('Need for Speed: Underground 2');
    expect(u2.editions.find((e) => e.label === 'PS2')!.destinations).toHaveLength(2);
  });
});

describe('selección del destino principal', () => {
  const mk = (outcomes: Record<string, string>, tests: Inputs['playtests']['tests'] = []) => {
    const results = Object.fromEntries(Object.entries(outcomes).map(([url, outcome]) => [url, { url, outcome, checkedAt: '2026-12-02T00:00:00Z', httpStatus: 200, finalUrl: url, title: null, detail: outcome }]));
    return buildCatalog({ ...inputs, linkStatus: { results: { ...inputs.linkStatus.results, ...results } }, playtests: { tests } });
  };
  it('excluye un destino retirado y usa la alternativa', () => {
    const g = mk({ 'https://play.samp.directory/es': 'generic-redirect' }).find((x) => x.title === 'Grand Theft Auto: San Andreas')!;
    expect(g.primary?.url).toBe('https://bigpicture.playtab.fun/game/gta-san-andreas-ps2-version');
    expect(g.alternatives).toHaveLength(0);
  });
  it('un error transitorio no borra el destino: queda en revisión detrás de los accesibles', () => {
    const g = mk({ 'https://nfsmwonline.com/': 'unreachable' }).find((x) => x.title === 'Need for Speed: Most Wanted (2005)')!;
    expect(g.primary?.url).toBe('https://nfsmwested.lauta.site/');
    expect(g.alternatives.at(-1)?.url).toBe('https://nfsmwonline.com/');
  });
  it('si ningún destino funciona, el juego se mantiene sin acción de lanzamiento', () => {
    const g = mk({ 'https://nfscrb.xyz/': 'gone' }).find((x) => x.title === 'Need for Speed: Carbon')!;
    expect(g.primary).toBeNull();
    expect(cardHtml(cardView('es', g), cardStrings('es'))).toContain('Sin destino disponible');
  });
  it('una partida probada tiene prioridad', () => {
    const g = mk({}, [{ url: 'https://web.nfsmwo.com/', date: '2026-12-02', browser: 'Chromium', device: 'Escritorio', result: 'pass', notes: '' }]).find((x) => x.title === 'Need for Speed: Most Wanted (2005)')!;
    expect(g.primary?.url).toBe('https://web.nfsmwo.com/');
    expect(g.primary?.evidence).toBe('playtested');
  });
});

describe('URLs', () => {
  it('normaliza host, puerto y tracking conservando rutas', () => {
    expect(normalizeUrl('https://Play.SAMP.directory:443/es?utm_source=x&lang=es#a')).toBe('https://play.samp.directory/es?lang=es');
    expect(() => normalizeUrl('http://example.com/')).toThrow();
    expect(dedupeKey('https://a.com/x/')).toBe(dedupeKey('https://A.com/x'));
  });
  it('todas las URLs del catálogo son HTTPS y únicas', () => {
    const urls = games.flatMap(allDestinations).map((d) => dedupeKey(d.url));
    expect(new Set(urls).size).toBe(urls.length);
    for (const d of games.flatMap(allDestinations)) expect(d.url.startsWith('https://')).toBe(true);
  });
});

describe('búsqueda', () => {
  const items = games.map((g) => cardView('es', g));
  const titles = (q: string, platform = '', genre = '') => filterAndRank(items, { q, platform, genre }).map((x) => x.title);
  it('ignora mayúsculas y tildes', () => {
    expect(normalizeText('Pokémon ÁÉ')).toBe('pokemon ae');
    expect(titles('ráTCHET')[0]).toBe('Ratchet & Clank: Size Matters');
  });
  it('admite alias: GTA SA, NFSU2', () => {
    expect(titles('GTA SA')[0]).toBe('Grand Theft Auto: San Andreas');
    expect(titles('nfsu2')[0]).toBe('Need for Speed: Underground 2');
  });
  it('«Play 2» devuelve los juegos de PS2', () => {
    const r = titles('Play 2');
    expect(r.length).toBeGreaterThanOrEqual(79);
    expect(r[0]).toBe('Grand Theft Auto: San Andreas');
  });
  it('coincidencia exacta antes que prefijo y parcial', () => {
    expect(titles('FIFA Street').slice(0, 2)).toEqual(['FIFA Street', 'FIFA Street 2']);
    expect(titles('Tekken 4')[0]).toBe('Tekken 4');
    expect(titles('Kingdom Hearts').slice(0, 2)).toEqual(['Kingdom Hearts', 'Kingdom Hearts II']);
    expect(titles('Need for Speed: Underground')[0]).toBe('Need for Speed: Underground');
  });
  it('dentro de cada grupo conserva el orden editorial', () => {
    // Test ordering with an unsorted fixture, independently of catalog growth.
    const entry = (id: string, rank: number) => ({ ...items[0], id, title: `Need for Speed: ${id}`, aliases: [], rank });
    const sample = [entry('Third', 30), entry('New title', 40), entry('First', 10), entry('Second', 20)];
    expect(filterAndRank(sample, { q: 'need for speed', platform: '', genre: '' }).map((g) => g.title)).toEqual([
      'Need for Speed: First', 'Need for Speed: Second', 'Need for Speed: Third', 'Need for Speed: New title',
    ]);
  });
  it('filtra por plataforma y género', () => {
    expect(titles('', 'PS3')).toEqual(['Grand Theft Auto IV', 'Call of Duty 4: Modern Warfare']);
    expect(titles('', '', 'puzzle')).toEqual(['Tetris']);
    expect(titles('', 'PS2', 'racing').every((t) => byTitle(t).genre === 'racing')).toBe(true);
  });
  it('sin resultados devuelve lista vacía', () => {
    expect(titles('zzzz no existe')).toEqual([]);
    expect(matchGroup(items[0], '')).toBe(0);
  });
});

describe('idiomas y URL', () => {
  it('los ocho idiomas tienen todas las claves', () => {
    expect(LOCALES).toEqual(['es', 'en', 'fr', 'de', 'pt', 'ru', 'pl', 'it']);
    expect(translationIssues()).toEqual([]);
  });
  it('plurales rusos y polacos', () => {
    expect(countLabel('ru', 1)).toBe('1 игра');
    expect(countLabel('ru', 3)).toBe('3 игры');
    expect(countLabel('ru', 82)).toBe('82 игры');
    expect(countLabel('ru', 25)).toBe('25 игр');
    expect(countLabel('pl', 5)).toBe('5 gier');
  });
  it('cambiar de idioma conserva juego, consulta y filtros', () => {
    expect(swapLocale('/es/juego/tetris/', '', '', 'de')).toBe('/de/juego/tetris/');
    expect(swapLocale('/es/', '?q=gta&plataforma=PS2&genero=action&pagina=2', '', 'ru')).toBe('/ru/?q=gta&plataforma=PS2&genero=action&pagina=2');
    expect(swapLocale('/fr/pagina/3/', '', '', 'it')).toBe('/it/pagina/3/');
  });
  it('preferencia guardada, después navegador, después español', () => {
    expect(pickLocale('pl', ['en-US'])).toBe('pl');
    expect(pickLocale(null, ['pt-BR', 'en'])).toBe('pt');
    expect(pickLocale('xx', ['ja-JP'])).toBe('es');
  });
  it('estado del catálogo en la URL', () => {
    const s = readState(new URL('http://x/es/?q=nfs&plataforma=PS2&genero=racing&pagina=2'));
    expect(s).toEqual({ q: 'nfs', platform: 'PS2', genre: 'racing', page: 2 });
    expect(stateToSearch({ ...s, page: 1 })).toBe('?q=nfs&plataforma=PS2&genero=racing');
  });
});

describe('tarjeta', () => {
  const html = cardHtml(cardView('es', byTitle('Need for Speed: Most Wanted (2005)')), cardStrings('es'));
  it('portada, título y botón abren el destino principal en pestaña nueva', () => {
    const launches = [...html.matchAll(/<a[^>]*data-launch="(cover|title|button)"[^>]*>/g)].map((m) => m[0]);
    expect(launches).toHaveLength(3);
    for (const a of launches) {
      expect(a).toContain('href="https://nfsmwonline.com/"');
      expect(a).toContain('target="_blank"');
      expect(a).toContain('rel="noopener noreferrer"');
    }
  });
  it('ofrece «Ver versiones (4)» y «Detalles» sin anidar enlaces', () => {
    expect(html).toContain('Ver versiones (4)');
    expect(html).toContain('href="/es/juego/need-for-speed-most-wanted-2005/"');
    expect(/<a\b[^>]*>(?:(?!<\/a>).)*<a\b/s.test(html)).toBe(false);
  });
});
