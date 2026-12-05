import { test, expect, type Page, type APIRequestContext, type BrowserContext } from '@playwright/test';
import { LAST_PAGE } from './inventory-fixture';

/** Second review (docs/encargos/PROMPT-CLAUDE-REVISION-ADSENSE.md §2): gaps not covered by corrections.spec.ts. */
const shownIds = (page: Page) => page.locator('#grid .card').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id));
async function staticIds(request: APIRequestContext, path: string) {
  const html = await (await request.get(path)).text();
  return [...html.matchAll(/<article class="card" data-id="([^"]+)"/g)].map((m) => m[1]);
}
const canonical = (page: Page) => page.locator('link[rel="canonical"]').getAttribute('href');
async function offline(context: BrowserContext) {
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) =>
    route.request().resourceType() === 'document' ? route.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }) : route.abort(),
  );
}

test.describe('revisión · paginación', () => {
  test('español: entrada directa a la última página, Siguiente inexistente, Atrás, Adelante y recargar', async ({ page, request }) => {
    const p4 = await staticIds(request, `/es/pagina/${LAST_PAGE}/`);
    const p3 = await staticIds(request, `/es/pagina/${LAST_PAGE - 1}/`);
    await page.goto(`/es/pagina/${LAST_PAGE}/`);
    expect(await shownIds(page)).toEqual(p4);
    await expect(page.locator('.page-num.is-current')).toHaveText(String(LAST_PAGE));
    await expect(page.locator('#pager a[rel="next"]')).toHaveCount(0);
    expect(await canonical(page)).toBe(`https://xyzgamesonline.com/es/pagina/${LAST_PAGE}/`);
    await page.locator(`#pager a.page-num[data-page="${LAST_PAGE - 1}"]`).click();
    await expect(page).toHaveURL(`/es/pagina/${LAST_PAGE - 1}/`);
    expect(await shownIds(page)).toEqual(p3);
    await page.goBack();
    await expect(page).toHaveURL(`/es/pagina/${LAST_PAGE}/`);
    expect(await shownIds(page)).toEqual(p4);
    await page.goForward();
    await expect(page).toHaveURL(`/es/pagina/${LAST_PAGE - 1}/`);
    await page.reload();
    expect(await shownIds(page)).toEqual(p3);
    await expect(page.locator('.page-num.is-current')).toHaveText(String(LAST_PAGE - 1));
  });

  test('URLs antiguas: normalización sin bucles ni entradas extra de historial', async ({ page }) => {
    await page.goto('/es/');
    const before = await page.evaluate(() => history.length);
    let docs = 0;
    page.on('request', (r) => { if (r.resourceType() === 'document') docs++; });
    await page.goto('/es/?pagina=3');
    await expect(page).toHaveURL('/es/pagina/3/');
    await page.waitForTimeout(500);
    expect(docs).toBe(2); // the legacy URL and its single replacement, no loop
    expect(await page.evaluate(() => history.length)).toBe(before + 1); // replaced, not pushed
    await page.goBack();
    await expect(page).toHaveURL('/es/'); // Back skips the legacy URL instead of bouncing to it
    for (const [from, to] of [['/es/?pagina=1', '/es/'], ['/es/?pagina=abc', '/es/'], ['/es/?pagina=0', '/es/']]) {
      await page.goto(from);
      await expect(page, from).toHaveURL(to);
    }
  });

  test('filtro + página 2 → ficha → «Juegos» vuelve al mismo filtro y página; canonical nunca lleva la consulta', async ({ page }) => {
    await page.goto('/es/?plataforma=PS2&pagina=2');
    await expect(page.locator('.page-num.is-current')).toHaveText('2');
    expect(await canonical(page)).toBe('https://xyzgamesonline.com/es/');
    const ids = await shownIds(page);
    await page.locator('#grid .card').first().locator('.link-details').click();
    await expect(page).toHaveURL(/\/es\/juego\//);
    await expect(page.locator('#back-to-catalog')).toHaveAttribute('href', '/es/?plataforma=PS2&pagina=2');
    await page.locator('#back-to-catalog').click();
    await expect(page).toHaveURL('/es/?plataforma=PS2&pagina=2');
    await expect(page.getByLabel('Plataforma')).toHaveValue('PS2');
    expect(await shownIds(page)).toEqual(ids);
    await expect(page.locator('.home-blocks')).toBeHidden();
    expect(await page.locator('#ld-collectionpage').count()).toBe(0);
  });

  test('hreflang de una página paginada apunta a equivalentes existentes y recíprocos', async ({ page, request }) => {
    await page.goto('/es/pagina/2/');
    const alts = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((els) => els.map((e) => [e.getAttribute('hreflang'), e.getAttribute('href')]));
    expect(alts.length).toBeGreaterThan(2);
    for (const [, href] of alts) {
      const path = href!.replace('https://xyzgamesonline.com', '');
      const html = await (await request.get(path)).text();
      expect(html, path).toContain('href="https://xyzgamesonline.com/es/pagina/2/"');
    }
  });
});

test.describe('revisión · enlaces editoriales siguiendo enlaces reales', () => {
  test('alemán: las novedades editoriales llevan a la ficha española, marcada como tal', async ({ page }) => {
    await page.goto('/de/novedades/');
    const link = page.locator('.news-list a[hreflang="es"]').first();
    await expect(link).toHaveAttribute('href', /^\/es\/(juego|guias)\//);
    await expect(link.locator('xpath=..').locator('.lang-note')).toHaveText('(auf Spanisch)');
    await link.click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    expect(await page.locator('.prose, article.guide').count()).toBeGreaterThan(0);
  });

  test('inglés: las guías de portada llevan a la guía española con nota visible', async ({ page }) => {
    await page.goto('/en/');
    const li = page.locator('#guides-h ~ .link-list li').first();
    await expect(li.locator('.lang-note')).toHaveText('(in Spanish)');
    await li.locator('a').click();
    await expect(page).toHaveURL(/\/es\/guias\//);
  });
});

for (const locale of ['de', 'ru'] as const) {
  test.describe(`revisión · móvil 360×800 en ${locale}`, () => {
    test.use({ viewport: { width: 360, height: 800 } });
    test('menú con foco y Escape; favoritos e historial; sin desbordamiento', async ({ page, context }) => {
      await offline(context);
      await page.goto(`/${locale}/`);
      const toggle = page.locator('.nav-toggle');
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('#site-nav a').first()).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(toggle).toBeFocused();
      await expect(page.locator('#site-nav')).toBeHidden();
      const star = page.locator('.card').first().locator('button.fav');
      await star.click();
      await expect(star).toHaveAttribute('aria-pressed', 'true');
      const [popup] = await Promise.all([context.waitForEvent('page'), page.locator('.card').nth(1).locator('[data-launch="button"]').click()]);
      await popup.close();
      await page.goto(`/${locale}/favoritos/`);
      await expect(page.locator('#fav-grid .card')).toHaveCount(1);
      await expect(page.locator('#recent-grid .card')).toHaveCount(1);
      for (const path of [`/${locale}/favoritos/`, `/${locale}/proyecto/`, `/${locale}/juego/grand-theft-auto-san-andreas/`]) {
        await page.goto(path);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0);
      }
    });
  });
}

test.describe('revisión · imágenes', () => {
  test('las tarjetas con logotipo lo indican discretamente en HTML estático, búsqueda y favoritos; la ficha usa el pie', async ({ page }) => {
    await page.goto('/es/');
    const gta = page.locator('.card[data-id="g001"]');
    await expect(gta.locator('.cover-tag')).toHaveText('Logotipo');
    await expect(gta.locator('.cover-tag')).toHaveAttribute('aria-hidden', 'true');
    await expect(gta.locator('img')).toHaveAttribute('alt', 'Logotipo de Grand Theft Auto: San Andreas');
    expect(await page.locator('.card .cover-tag').count()).toBe(await page.locator('.card img').count());
    await page.getByLabel('Buscar juego o saga').fill('san andreas');
    await expect(page.locator('#grid .card[data-id="g001"] .cover-tag')).toHaveText('Logotipo');
    await page.locator('#grid .card[data-id="g001"] button.fav').click();
    await page.goto('/de/favoritos/');
    await expect(page.locator('#fav-grid .card .cover-tag')).toHaveText('Logo');
    await page.goto('/es/juego/grand-theft-auto-san-andreas/');
    await expect(page.locator('.detail-cover .cover-tag')).toHaveCount(0);
    await expect(page.locator('.detail-cover figcaption')).toContainText('No es una portada ni una captura');
    await expect(page.locator('.detail-cover figcaption')).toContainText('EE. UU.');
  });
});

test.describe('revisión · miniaturas móviles', () => {
  test.use({ viewport: { width: 360, height: 800 } });
  test('360 px: la etiqueta de tipo no tapa el logotipo y el logotipo no se recorta', async ({ page }) => {
    for (const path of ['/es/', '/ru/', '/de/?q=veronica']) {
      await page.goto(path);
      const boxes = await page.locator('.card .cover-logo').evaluateAll((els) => els.map((el) => {
        const f = el.getBoundingClientRect(); const i = el.querySelector('img')!.getBoundingClientRect(); const t = el.querySelector('.cover-tag')!.getBoundingClientRect();
        return { overlap: !(t.top >= i.bottom || t.bottom <= i.top || t.left >= i.right || t.right <= i.left), inside: i.left >= f.left && i.right <= f.right && i.top >= f.top && i.bottom <= f.bottom };
      }));
      expect(boxes.length, path).toBeGreaterThan(0);
      for (const b of boxes) expect(b, path).toEqual({ overlap: false, inside: true });
    }
  });
});
