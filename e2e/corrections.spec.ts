import { test, expect, type Page, type APIRequestContext } from '@playwright/test';
import { GAME_COUNT, PS2_COUNT, RACING_COUNT, LAST_PAGE } from './inventory-fixture';

/** IDs of the cards currently shown. */
const shownIds = (page: Page) => page.locator('#grid .card').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id));
/** IDs in the static HTML the server sends for a path (ground truth). */
async function staticIds(request: APIRequestContext, path: string) {
  const html = await (await request.get(path)).text();
  return [...html.matchAll(/<article class="card" data-id="([^"]+)"/g)].map((m) => m[1]);
}
const ldTypes = (page: Page) => page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.map((e) => JSON.parse(e.textContent!)['@type']));
const itemList = (page: Page) =>
  page.locator('#ld-collectionpage').evaluate((e) => JSON.parse(e.textContent!).mainEntity.itemListElement.map((i: { name: string; position: number }) => [i.position, i.name]));

test.describe('A · paginación, historial y SEO dinámico', () => {
  test('entrada directa a página 2 → 3 → Atrás → Adelante → recargar', async ({ page, request }) => {
    const p2 = await staticIds(request, '/es/pagina/2/');
    const p3 = await staticIds(request, '/es/pagina/3/');
    await page.goto('/es/pagina/2/');
    expect(await shownIds(page)).toEqual(p2);
    await page.locator('#pager a.page-num[data-page="3"]').click();
    await expect(page).toHaveURL('/es/pagina/3/');
    expect(await shownIds(page)).toEqual(p3);
    await expect(page.locator('.page-num.is-current')).toHaveText('3');
    await page.goBack();
    await expect(page).toHaveURL('/es/pagina/2/');
    await expect(page.locator('.page-num.is-current')).toHaveText('2');
    expect(await shownIds(page)).toEqual(p2);
    await page.goForward();
    await expect(page).toHaveURL('/es/pagina/3/');
    expect(await shownIds(page)).toEqual(p3);
    await page.reload();
    expect(await shownIds(page)).toEqual(p3);
    await expect(page.locator('.page-num.is-current')).toHaveText('3');
  });

  test('entrada directa a página 4 (otro idioma) → Anterior → Atrás', async ({ page, request }) => {
    const p4 = await staticIds(request, '/de/pagina/4/');
    await page.goto('/de/pagina/4/');
    expect(await shownIds(page)).toEqual(p4);
    await page.locator('#pager a[rel="prev"]').click();
    await expect(page).toHaveURL('/de/pagina/3/');
    await page.goBack();
    await expect(page).toHaveURL('/de/pagina/4/');
    expect(await shownIds(page)).toEqual(p4);
    await expect(page.locator('.page-num.is-current')).toHaveText('4');
  });

  test('URL antigua ?pagina=2 se normaliza a la página estática', async ({ page, request }) => {
    await page.goto('/es/?pagina=2');
    await expect(page).toHaveURL('/es/pagina/2/');
    expect(await shownIds(page)).toEqual(await staticIds(request, '/es/pagina/2/'));
    await page.goto('/es/?pagina=999999');
    await expect(page).toHaveURL(`/es/pagina/${LAST_PAGE}/`);
  });

  test('página 2 → ficha → «Juegos» y Atrás conservan la página', async ({ page, request }) => {
    const p2 = await staticIds(request, '/es/pagina/2/');
    await page.goto('/es/pagina/2/');
    await page.locator('#grid .card').first().locator('.link-details').click();
    await expect(page).toHaveURL(/\/es\/juego\//);
    await expect(page.locator('#back-to-catalog')).toHaveAttribute('href', '/es/pagina/2/');
    await page.goBack();
    await expect(page).toHaveURL('/es/pagina/2/');
    expect(await shownIds(page)).toEqual(p2);
    await page.locator('#grid .card').first().locator('.link-details').click();
    await page.locator('#back-to-catalog').click();
    await expect(page).toHaveURL('/es/pagina/2/');
    expect(await shownIds(page)).toEqual(p2);
  });

  test('alias, filtro, paginar resultados, cambiar idioma, limpiar y cero resultados', async ({ page }) => {
    await page.goto('/es/');
    await page.getByLabel('Buscar juego o saga').fill('NFSU2');
    await expect(page.locator('#count')).toHaveText('1 juego');
    await expect(page.locator('#grid .card')).toHaveCount(1);
    await page.getByRole('button', { name: 'Limpiar filtros' }).click();
    await page.getByLabel('Plataforma').selectOption('PS2');
    await expect(page).toHaveURL('/es/?plataforma=PS2');
    await expect(page.locator('#count')).toHaveText(`${PS2_COUNT} juegos`);
    await expect(page.locator('.home-blocks')).toBeHidden();
    await page.locator('#pager a.page-num[data-page="2"]').click();
    await expect(page).toHaveURL('/es/?plataforma=PS2&pagina=2');
    await expect(page.locator('.page-num.is-current')).toHaveText('2');
    const filteredP2 = await shownIds(page);
    await page.locator('#lang-select').selectOption('de');
    await expect(page).toHaveURL('/de/?plataforma=PS2&pagina=2');
    await expect(page.locator('.page-num.is-current')).toHaveText('2');
    expect(await shownIds(page)).toEqual(filteredP2);
    await page.goBack();
    await expect(page).toHaveURL('/es/?plataforma=PS2&pagina=2');
    await page.goto('/de/?plataforma=PS2&pagina=2');
    await page.getByRole('button', { name: 'Filter zurücksetzen' }).click();
    await expect(page).toHaveURL('/de/');
    await expect(page.locator('.home-blocks')).toBeVisible();
    await expect(page.locator('#count')).toHaveText(`${GAME_COUNT} Spiele`);
    await page.getByLabel('Spiel oder Reihe suchen').fill('zzzz');
    await expect(page.locator('#empty')).toBeVisible();
    await expect(page.locator('#grid .card')).toHaveCount(0);
  });

  test('portada → página 2: sin bloques de portada e ItemList coherente; volver los restaura', async ({ page }) => {
    await page.goto('/es/');
    await expect(page.locator('.home-blocks')).toBeVisible();
    await page.locator('#pager a.page-num[data-page="2"]').click();
    await expect(page).toHaveURL('/es/pagina/2/');
    await expect(page.locator('.home-blocks')).toHaveCount(0);
    const titles = await page.locator('#grid .card-title').evaluateAll((els) => els.map((e) => e.textContent!.replace(/\s*\(se abre en una pestaña nueva\)\s*$/, '').trim()));
    const list = await itemList(page);
    expect(list.map((x: [number, string]) => x[1])).toEqual(titles);
    expect(list[0][0]).toBe(25);
    await page.goBack();
    await expect(page).toHaveURL('/es/');
    await expect(page.locator('.home-blocks')).toBeVisible();
    expect((await itemList(page))[0][0]).toBe(1);
  });

  test('estado filtrado: se retira solo el ItemList obsoleto y vuelve al limpiar', async ({ page }) => {
    await page.goto('/es/');
    expect(await ldTypes(page)).toEqual(expect.arrayContaining(['WebSite', 'CollectionPage']));
    await page.getByLabel('Género', { exact: true }).selectOption('racing');
    await expect(page).toHaveURL('/es/?genero=racing');
    await expect(page.locator('#grid .card')).toHaveCount(Math.min(24, RACING_COUNT));
    const types = await ldTypes(page);
    expect(types).toContain('WebSite');
    expect(types).not.toContain('CollectionPage');
    await page.getByRole('button', { name: 'Limpiar filtros' }).click();
    await expect(page).toHaveURL('/es/');
    expect(await ldTypes(page)).toContain('CollectionPage');
    await expect(page.locator('.home-blocks')).toBeVisible();
    // Back/Forward over filtered states keeps grid, controls and blocks consistent.
    await page.getByLabel('Plataforma').selectOption('PS2');
    await page.locator('#pager a.page-num[data-page="2"]').click();
    await expect(page).toHaveURL('/es/?plataforma=PS2&pagina=2');
    await page.goBack();
    await expect(page).toHaveURL('/es/?plataforma=PS2');
    await expect(page.locator('.page-num.is-current')).toHaveText('1');
    await expect(page.getByLabel('Plataforma')).toHaveValue('PS2');
    await expect(page.locator('.home-blocks')).toBeHidden();
  });
});

test.describe('A · sin JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('la paginación enlaza a páginas estáticas que cargan su propio HTML', async ({ page, request }) => {
    await page.goto('/es/');
    await expect(page.locator('#pager a.page-num[data-page="2"]')).toHaveAttribute('href', '/es/pagina/2/');
    await page.locator('#pager a.page-num[data-page="2"]').click();
    await expect(page).toHaveURL('/es/pagina/2/');
    expect(await shownIds(page)).toEqual(await staticIds(request, '/es/pagina/2/'));
    await expect(page.locator('.home-blocks')).toHaveCount(0);
    await page.locator('#pager a[rel="next"]').click();
    await expect(page).toHaveURL('/es/pagina/3/');
  });
});

test.describe('C · enlaces editoriales entre idiomas', () => {
  test('inglés: «Extended game page» abre la ampliación española, indicada como tal', async ({ page }) => {
    await page.goto('/en/novedades/');
    const link = page.getByRole('link', { name: 'Extended game page: Grand Theft Auto: San Andreas' });
    await expect(link).toHaveAttribute('href', '/es/juego/grand-theft-auto-san-andreas/');
    await expect(link).toHaveAttribute('hreflang', 'es');
    await expect(link.locator('xpath=..').locator('.lang-note')).toHaveText('(in Spanish)');
    await link.click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.locator('.prose h2').first()).toBeVisible();
  });

  test('alemán: la selección editorial y las guías de portada llevan al contenido real', async ({ page }) => {
    await page.goto('/de/');
    const featured = page.locator('#featured-h ~ .link-list a').first();
    await expect(featured).toHaveAttribute('href', /^\/es\/juego\//);
    await expect(page.locator('#featured-h ~ .link-list li').first().locator('.lang-note')).toHaveText('(auf Spanisch)');
    await featured.click();
    await expect(page.locator('.prose')).toBeVisible();
    await page.goto('/de/');
    const guide = page.locator('#guides-h ~ .link-list a').first();
    await expect(guide).toHaveAttribute('lang', 'es');
    await guide.click();
    await expect(page).toHaveURL(/\/es\/guias\//);
    await expect(page.locator('article.guide')).toBeVisible();
  });

  test('español: las novedades editoriales enlazan a la ficha ampliada en el mismo idioma, sin nota de idioma', async ({ page }) => {
    await page.goto('/es/novedades/');
    const link = page.getByRole('link', { name: 'Ficha ampliada: Resident Evil 4' });
    await expect(link).toHaveAttribute('href', '/es/juego/resident-evil-4/');
    await expect(link).not.toHaveAttribute('hreflang', /.+/);
    await expect(page.locator('.news-list .lang-note')).toHaveCount(0);
    await link.click();
    await expect(page.locator('.prose')).toBeVisible();
  });

  test('una ficha sin ampliación en su idioma enlaza a la existente con su idioma visible', async ({ page }) => {
    await page.goto('/ru/juego/tetris/');
    const link = page.locator('.note-box a[hreflang="es"]');
    await expect(link).toHaveAttribute('href', '/es/juego/tetris/');
    await expect(page.locator('.note-box')).toContainText('испанский');
  });
});

test.describe('D · imágenes reales en todo el recorrido', () => {
  const imgOf = (page: Page, id: string) => page.locator(`#grid .card[data-id="${id}"] img`);
  const notBroken = (page: Page) =>
    page.locator('img').evaluateAll((els) => Promise.all(els.map((e) => (e as HTMLImageElement).decode().then(() => (e as HTMLImageElement).naturalWidth > 0, () => false))));

  test('HTML estático: imagen con dimensiones, eager en la primera fila y ninguna rota', async ({ page }) => {
    await page.goto('/es/');
    const img = imgOf(page, 'g001');
    await expect(img).toHaveAttribute('src', /^\/img\/games\/g001-[0-9a-f]{10}-\d+\.webp$/);
    await expect(img).toHaveAttribute('loading', 'eager');
    await expect(img).toHaveAttribute('alt', 'Logotipo de Grand Theft Auto: San Andreas');
    await expect(page.locator('#grid .card[data-id="g001"] source[type="image/avif"]')).toHaveAttribute('srcset', /160w, .*320w, .*480w, .*640w/);
    for (const ok of await notBroken(page)) expect(ok).toBe(true);
  });

  test('búsqueda, filtro paginado e idioma conservan la misma imagen que el HTML estático', async ({ page }) => {
    await page.goto('/es/');
    const staticSrc = await imgOf(page, 'g014').getAttribute('src');
    await page.getByLabel('Buscar juego o saga').fill('colossus');
    await expect(page.locator('#grid .card')).toHaveCount(1);
    await expect(imgOf(page, 'g014')).toHaveAttribute('src', staticSrc!);
    await page.goto('/es/?plataforma=PS2&pagina=2');
    await expect(page.locator('.page-num.is-current')).toHaveText('2');
    for (const ok of await notBroken(page)) expect(ok).toBe(true);
    await page.goto('/ru/?q=colossus');
    await expect(imgOf(page, 'g014')).toHaveAttribute('alt', /Логотип/);
  });

  test('ficha: pie que dice qué representa, crédito y og:image con sus dimensiones reales', async ({ page, request }) => {
    await page.goto('/en/juego/grand-theft-auto-san-andreas/');
    await expect(page.locator('.detail-cover source[type="image/avif"]')).toHaveAttribute('sizes', /576px/);
    await expect(page.locator('.img-caption')).toContainText('Game logo. Not a cover or a screenshot.');
    // Wording changed in the AdSense review: PD-textlogo is a US-copyright classification, not a universal one.
    await page.locator('.img-credit summary').click();
    await expect(page.locator('.img-credit p')).toBeVisible();
    await expect(page.locator('.img-caption')).toContainText('It is a trademark of Rockstar Games');
    await expect(page.locator('.img-caption')).toContainText('in the US (PD-textlogo)');
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(og).toMatch(/^https:\/\/xyzgamesonline\.com\/img\/games\/g001-[0-9a-f]{10}-social\.png$/);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    expect((await request.get(new URL(og!).pathname)).status()).toBe(200);
  });

  test('favoritos y créditos muestran las imágenes integradas', async ({ page }) => {
    await page.goto('/es/');
    await page.locator('#grid .card[data-id="g001"] button.fav').click();
    await page.goto('/es/favoritos/');
    await expect(page.locator('#fav-grid .card[data-id="g001"] img')).toBeVisible();
    await page.goto('/es/proyecto/#imagenes');
    await expect(page.locator('.credits li').first()).toContainText('Wikimedia Commons');
  });

  test('un juego sin imagen autorizada conserva la composición tipográfica', async ({ page }) => {
    await page.goto('/es/');
    await expect(page.locator('#grid .card[data-id="g002"] img')).toHaveCount(0);
    await expect(page.locator('#grid .card[data-id="g002"] .cover-title')).toHaveText('Need for Speed: Most Wanted (2005)');
  });
});
