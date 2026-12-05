import { test, expect, type Page, type BrowserContext } from '@playwright/test';
import { GAME_COUNT, PS2_COUNT, NFS_PS2_COUNT, countLabel } from './inventory-fixture';

/** External providers are stubbed: we verify the URL that opens, not the provider. */
async function stubExternal(context: BrowserContext) {
  await context.route(/^https:\/\//, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>stub' }));
}

async function openFiltered(page: Page) {
  await page.goto('/es/');
  await page.getByLabel('Buscar juego o saga').fill('need for speed');
  await page.getByLabel('Plataforma').selectOption('PS2');
  await expect(page).toHaveURL(/\/es\/\?q=need\+for\+speed&plataforma=PS2$/);
  await expect(page.locator('#count')).toHaveText(`${NFS_PS2_COUNT} juegos`);
}

const KEY_GAMES = [
  { title: 'Grand Theft Auto: San Andreas', q: 'GTA SA', url: 'https://play.samp.directory/es' },
  { title: 'Need for Speed: Most Wanted (2005)', q: 'NFS Most Wanted', url: 'https://nfsmwonline.com/' },
  { title: 'Need for Speed: Carbon', q: 'NFS Carbon', url: 'https://nfscrb.xyz/' },
  { title: 'Need for Speed: Underground 2', q: 'NFSU2', url: 'https://nfsu2.xyz/' },
];

test.describe('recorrido principal', () => {
  for (const g of KEY_GAMES) {
    for (const via of ['button', 'title', 'cover'] as const) {
      test(`${g.title}: ${via} abre ${g.url} en otra pestaña`, async ({ page, context }) => {
        await stubExternal(context);
        await page.goto('/es/');
        await page.getByLabel('Buscar juego o saga').fill(g.q);
        await expect(page).toHaveURL(new RegExp(`\\?q=${encodeURIComponent(g.q).replace(/%20/g, '\\+')}$`));
        const card = page.locator('.card').first();
        await expect(card.locator('.card-title')).toContainText(g.title);
        const link = card.locator(`[data-launch="${via}"]`);
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        const before = page.url();
        const [popup] = await Promise.all([context.waitForEvent('page'), link.click({ force: via === 'cover' })]);
        await popup.waitForLoadState();
        expect(popup.url()).toBe(g.url);
        // The catalogue tab did not navigate and keeps its search.
        expect(page.url()).toBe(before);
        await expect(page.getByLabel('Buscar juego o saga')).toHaveValue(g.q);
        expect(await popup.evaluate(() => window.opener)).toBeNull();
      });
    }
  }

  test('la pestaña del catálogo conserva filtros y posición tras abrir un juego', async ({ page, context }) => {
    await stubExternal(context);
    await page.setViewportSize({ width: 360, height: 740 });
    await openFiltered(page);
    const target = page.locator('.card').nth(3).locator('[data-launch="button"]');
    await target.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => window.scrollY);
    const [popup] = await Promise.all([context.waitForEvent('page'), target.click()]);
    await popup.waitForLoadState();
    expect(popup.url()).toBe('https://nfsu.lol/');
    await page.bringToFront();
    await expect(page).toHaveURL(/q=need\+for\+speed&plataforma=PS2/);
    await expect(page.getByLabel('Plataforma')).toHaveValue('PS2');
    await expect(page.locator('#count')).toHaveText(`${NFS_PS2_COUNT} juegos`);
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
  });

  test('«Ver versiones» permite elegir otro dominio', async ({ page, context }) => {
    await stubExternal(context);
    await page.goto('/es/?q=NFS%20Most%20Wanted');
    const card = page.locator('.card').first();
    await card.getByText('Ver versiones (4)').click();
    const links = card.locator('[data-launch="version"]');
    await expect(links).toHaveCount(4);
    const [popup] = await Promise.all([context.waitForEvent('page'), links.nth(3).click()]);
    await popup.waitForLoadState();
    expect(popup.url()).toBe('https://web.nfsmwo.com/');
  });

  test('Detalles abre la ficha y Atrás devuelve el listado filtrado', async ({ page }) => {
    await openFiltered(page);
    await page.locator('.card').nth(1).getByRole('link', { name: /Ficha de/ }).click();
    await expect(page).toHaveURL('/es/juego/need-for-speed-underground-2/');
    await expect(page.locator('h1')).toHaveText('Need for Speed: Underground 2');
    await expect(page.locator('.dest')).toHaveCount(4);
    await expect(page.locator('#back-to-catalog')).toHaveAttribute('href', '/es/?q=need+for+speed&plataforma=PS2');
    await page.goBack();
    await expect(page).toHaveURL(/q=need\+for\+speed&plataforma=PS2/);
    await expect(page.getByLabel('Buscar juego o saga')).toHaveValue('need for speed');
    await expect(page.locator('#count')).toHaveText(`${NFS_PS2_COUNT} juegos`);
  });
});

test.describe('búsqueda, filtros y paginación', () => {
  test('consulta sin resultados muestra la consulta y permite limpiar', async ({ page }) => {
    await page.goto('/es/');
    await page.getByLabel('Buscar juego o saga').fill('zzzz');
    await expect(page.locator('#empty')).toBeVisible();
    await expect(page.locator('#empty-text')).toContainText('zzzz');
    await page.locator('#empty-clear').click();
    await expect(page).toHaveURL('/es/');
    await expect(page.locator('#count')).toHaveText(`${GAME_COUNT} juegos`);
  });

  test('coincidencia exacta primero', async ({ page }) => {
    await page.goto('/es/?q=FIFA%20Street');
    await expect(page.locator('.card-title').nth(0)).toContainText(/^FIFA Street\b(?! 2)/);
    await expect(page.locator('.card-title').nth(1)).toContainText('FIFA Street 2');
  });

  test('alias «Play 2» y filtro «Todas»', async ({ page }) => {
    await page.goto('/es/?q=Play%202');
    await expect(page.locator('#count')).toHaveText(`${PS2_COUNT} juegos`);
    await page.getByLabel('Plataforma').selectOption('');
    await page.getByLabel('Buscar juego o saga').fill('');
    await expect(page.locator('#count')).toHaveText(`${GAME_COUNT} juegos`);
  });

  test('paginación en la URL y Atrás', async ({ page }) => {
    await page.goto('/es/');
    await page.locator('#pager a[data-page="2"]').first().click();
    // Unfiltered pagination now navigates to the static page (encargo de correcciones, punto A; ver docs/informes/RESULTADO-CORRECCIONES.md).
    await expect(page).toHaveURL('/es/pagina/2/');
    await expect(page.locator('.page-num.is-current')).toHaveText('2');
    await page.getByLabel('Género', { exact: true }).selectOption('racing');
    await expect(page).toHaveURL('/es/?genero=racing'); // page resets when filters change
    await page.goBack();
    await expect(page).toHaveURL('/es/');
  });

  test('las páginas paginadas existen como HTML sin JavaScript', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/es/pagina/2/');
    await expect(page.locator('.card')).toHaveCount(24);
    await expect(page.locator('.card [data-launch="button"]').first()).toHaveAttribute('target', '_blank');
    await ctx.close();
  });

  test('teclado: buscar y llegar al botón del primer juego', async ({ page }) => {
    await page.goto('/es/');
    await page.getByLabel('Buscar juego o saga').focus();
    await page.keyboard.type('carbon');
    await expect(page.locator('#count')).toHaveText('1 juego');
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(() => document.activeElement?.getAttribute('data-launch') === 'button')) break;
    }
    expect(await page.evaluate(() => (document.activeElement as HTMLAnchorElement).href)).toBe('https://nfscrb.xyz/');
  });
});

test.describe('idiomas', () => {
  test('cambiar idioma desde una búsqueda filtrada conserva el contexto', async ({ page }) => {
    await openFiltered(page);
    await page.locator('#lang-select').selectOption('de');
    await expect(page).toHaveURL('/de/?q=need+for+speed&plataforma=PS2');
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(page.locator('#count')).toHaveText(countLabel('de', NFS_PS2_COUNT));
    await expect(page.getByLabel('Spiel oder Reihe suchen')).toHaveValue('need for speed');
    await page.locator('#lang-select').selectOption('ru');
    await expect(page).toHaveURL('/ru/?q=need+for+speed&plataforma=PS2');
    await expect(page.locator('#count')).toHaveText(countLabel('ru', NFS_PS2_COUNT));
  });

  test('cambiar idioma desde una ficha conserva el juego', async ({ page }) => {
    await page.goto('/es/juego/grand-theft-auto-san-andreas/');
    await page.locator('#lang-select').selectOption('pl');
    await expect(page).toHaveURL('/pl/juego/grand-theft-auto-san-andreas/');
    await expect(page.locator('h1')).toHaveText('Grand Theft Auto: San Andreas');
    await expect(page.getByRole('heading', { name: 'Edycje i adresy' })).toBeVisible();
  });

  test('el desplegable ofrece los ocho idiomas', async ({ page }) => {
    await page.goto('/es/');
    await expect(page.locator('#lang-select option')).toHaveText(['Español', 'English', 'Français', 'Deutsch', 'Português', 'Русский', 'Polski', 'Italiano']);
  });

  test('la raíz usa la preferencia guardada', async ({ page }) => {
    await page.goto('/es/');
    await page.locator('#lang-select').selectOption('it');
    await expect(page).toHaveURL('/it/');
    await page.goto('/');
    await expect(page).toHaveURL('/it/');
  });
});

test.describe('raíz sin preferencia', () => {
  test.use({ locale: 'fr-FR' });
  test('usa el idioma del navegador', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL('/fr/');
  });
});

test.describe('diseño adaptable', () => {
  for (const width of [360, 768, 1440]) {
    for (const locale of ['es', 'de', 'ru']) {
      test(`${width}px ${locale}: sin desbordamiento horizontal`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        for (const path of [`/${locale}/`, `/${locale}/juego/need-for-speed-most-wanted-2005/`]) {
          await page.goto(path);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(overflow, path).toBeLessThanOrEqual(0);
        }
      });
    }
  }

  test('móvil: la primera fila de juegos se ve al abrir', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/es/');
    const box = await page.locator('.card').first().boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(740);
  });

  test('columnas: 1 en móvil, 2 en tablet, 4 en escritorio', async ({ page }) => {
    for (const [width, cols] of [[360, 1], [768, 2], [1440, 4]] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/es/');
      const n = await page.locator('#grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      expect(n, `${width}px`).toBe(cols);
    }
  });

  test('controles de al menos 44 px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/es/');
    for (const sel of ['#q', '#plataforma', '#genero', '#lang-select', '.card [data-launch="button"]', '.card .link-details', '.versions summary']) {
      const h = (await page.locator(sel).first().boundingBox())!.height;
      expect(h, sel).toBeGreaterThanOrEqual(44);
    }
  });
});
