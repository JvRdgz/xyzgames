import { test, expect, type BrowserContext } from '@playwright/test';
import { PS2_COUNT, FIGHTING_COUNT, RACING_COUNT, NEWS_COUNT, ADDED_COUNT } from './inventory-fixture';

/** External providers are stubbed: these tests check our pages, never a real game session. */
async function stubExternal(context: BrowserContext) {
  await context.route(/^https:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>stub' }));
}

test.describe('cabecera y navegación', () => {
  test('escritorio: enlaces HTML a las secciones y estado actual', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/es/');
    const nav = page.getByRole('navigation', { name: 'Navegación principal' });
    for (const name of ['Juegos', 'Géneros', 'Plataformas', 'Novedades', 'Guías', 'Favoritos']) await expect(nav.getByRole('link', { name })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Juegos' })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.nav-toggle')).toBeHidden();
  });

  test('móvil: menú accesible con estado, foco y Escape', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/es/');
    const toggle = page.getByRole('button', { name: 'Menú' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#site-nav')).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#site-nav')).toBeVisible();
    await expect(page.locator('#site-nav a').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
    await expect(page.locator('#site-nav')).toBeHidden();
  });

  test('360 × 800: se ve el comienzo de la primera tarjeta sin desplazarse', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/es/');
    const box = (await page.locator('.card').first().boundingBox())!;
    expect(box.y).toBeLessThan(800 - 60);
    await expect(page.locator('h1')).toHaveText('Juegos de navegador: descubre clásicos y versiones web');
  });

  test('en otro idioma, «Guías» se marca como contenido en español', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/de/');
    const link = page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('link', { name: /Ratgeber/ });
    await expect(link).toHaveAttribute('href', '/es/guias/');
    await expect(link).toHaveAttribute('hreflang', 'es');
  });
});

test.describe('páginas temáticas, fichas y guías', () => {
  test('género con recuento, tarjetas, migas y enlace al filtro', async ({ page }) => {
    await page.goto('/es/genero/lucha/');
    await expect(page.locator('h1')).toHaveText('Juegos de lucha de navegador');
    await expect(page.locator('.breadcrumb')).toContainText('Géneros');
    await expect(page.locator('.count')).toHaveText(`${FIGHTING_COUNT} juegos`);
    await expect(page.locator('.card')).toHaveCount(Math.min(24, FIGHTING_COUNT));
    await expect(page.getByRole('link', { name: 'Abrir en el catálogo con buscador y filtros' })).toHaveAttribute('href', '/es/?genero=fighting');
  });

  test('PS2 explica que no todo es emulación y se pagina', async ({ page }) => {
    await page.goto('/es/plataforma/ps2/');
    await expect(page.locator('.topic-intro')).toContainText('No todas son emulación de PS2');
    await expect(page.locator('.card')).toHaveCount(24);
    await page.locator('.pagination a[data-page="4"]').click();
    await expect(page).toHaveURL('/es/plataforma/ps2/pagina/4/');
    await expect(page.locator('.card')).toHaveCount(Math.min(24, PS2_COUNT - 72));
  });

  test('ficha ampliada: contenido, relacionados internos y fuentes', async ({ page }) => {
    await page.goto('/es/juego/need-for-speed-most-wanted-2005/');
    await expect(page.getByRole('heading', { name: 'Qué ofrece cada versión web' })).toBeVisible();
    const related = page.locator('.related-list a');
    expect(await related.count()).toBeGreaterThanOrEqual(3);
    await expect(related.first()).toHaveAttribute('href', /^\/es\/juego\//);
    await expect(page.locator('.sources li').first()).toContainText('consultada el');
  });

  test('la ficha en otro idioma no copia el texto español y lo ofrece enlazado', async ({ page }) => {
    await page.goto('/en/juego/need-for-speed-most-wanted-2005/');
    await expect(page.locator('.prose')).toHaveCount(0);
    await expect(page.locator('.note-box a[hreflang="es"]')).toHaveAttribute('href', '/es/juego/need-for-speed-most-wanted-2005/');
    await expect(page.getByRole('heading', { name: /More racing games on PS2/ })).toBeVisible();
  });

  test('cambiar de idioma en una guía no traducida lleva al inicio de ese idioma', async ({ page }) => {
    await page.goto('/es/guias/problemas-de-carga/');
    await expect(page.locator('#lang-select option[value="en"]')).toHaveText('English · not translated: go to home');
    await page.locator('#lang-select').selectOption('en');
    await expect(page).toHaveURL('/en/');
  });

  test('las guías no existen en otros idiomas (404 real)', async ({ request }) => {
    expect((await request.get('/en/guias/')).status()).toBe(404);
    expect((await request.get('/es/no-existe/')).status()).toBe(404);
    expect((await request.get('/es/guias/')).status()).toBe(200);
  });
});

test.describe('favoritos y abiertos recientemente', () => {
  test('marcar en la tarjeta, persistir al recargar y al cambiar de idioma, vaciar', async ({ page }) => {
    await page.goto('/es/');
    const star = page.locator('.card').first().locator('button.fav');
    await expect(star).toBeVisible();
    await expect(star).toHaveAttribute('aria-pressed', 'false');
    await star.click();
    await expect(star).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.locator('.card').first().locator('button.fav')).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/ru/favoritos/');
    await expect(page.locator('#fav-grid .card')).toHaveCount(1);
    await expect(page.locator('#fav-grid .card-title')).toContainText('Grand Theft Auto IV');
    await page.getByRole('button', { name: 'Очистить избранное' }).click();
    await expect(page.locator('#fav-grid .card')).toHaveCount(0);
    await expect(page.locator('#fav-empty')).toBeVisible();
  });

  test('el favorito sigue disponible tras buscar (render del cliente)', async ({ page }) => {
    await page.goto('/es/');
    await page.getByLabel('Buscar juego o saga').fill('tekken');
    await expect(page.locator('#count')).toHaveText('2 juegos');
    const star = page.locator('.card').first().locator('button.fav');
    await expect(star).toBeVisible();
    await star.click();
    await expect(star).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/es/juego/tekken-5/');
    await expect(page.locator('.detail-title-row button.fav')).toHaveAttribute('aria-pressed', 'true');
  });

  test('abrir un juego lo registra sin impedir la navegación y se puede borrar', async ({ page, context }) => {
    await stubExternal(context);
    await page.goto('/es/?q=tetris');
    const btn = page.locator('.card').first().locator('[data-launch="button"]');
    const [popup] = await Promise.all([context.waitForEvent('page'), btn.click()]);
    await popup.waitForLoadState();
    expect(popup.url()).toBe('https://play.tetris.com/');
    await page.goto('/es/favoritos/');
    await expect(page.locator('#recent-grid .card-title')).toContainText('Tetris');
    await page.getByRole('button', { name: 'Borrar historial' }).click();
    await expect(page.locator('#recent-grid .card')).toHaveCount(0);
  });

  test('almacenamiento corrupto o con IDs retirados no rompe la página', async ({ page }) => {
    await page.goto('/es/');
    await page.evaluate(() => {
      localStorage.setItem('xyz-favorites', '{roto');
      localStorage.setItem('xyz-recent', JSON.stringify(['g001', 'g999']));
    });
    await page.goto('/es/favoritos/');
    await expect(page.locator('#fav-empty')).toBeVisible();
    await expect(page.locator('#recent-grid .card')).toHaveCount(1);
    await expect(page.locator('#personal-status')).toContainText('ya no están en el catálogo');
  });

  test('la página de favoritos no es indexable', async ({ page }) => {
    await page.goto('/es/favoritos/');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
  });
});

test.describe('sin JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('navegación, temáticas, fichas, guías y novedades siguen accesibles', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/es/');
    await expect(page.locator('#site-nav')).toBeVisible();
    await expect(page.locator('.card')).toHaveCount(24);
    await page.locator('#site-nav').getByRole('link', { name: 'Géneros' }).click();
    await expect(page).toHaveURL('/es/generos/');
    await page.getByRole('link', { name: 'Juegos de carreras de navegador' }).click();
    await expect(page.locator('.card')).toHaveCount(Math.min(24, RACING_COUNT));
    await page.goto('/es/juego/gran-turismo-4/');
    await expect(page.locator('.prose')).toContainText('NTSC');
    await page.goto('/es/guias/como-elegir-version-web/');
    await expect(page.locator('h1')).toHaveText('Cómo elegir una versión web de un juego');
    await page.goto('/es/novedades/');
    await expect(page.locator('section[aria-labelledby="log-h"] .news-list > li')).toHaveCount(NEWS_COUNT);
    await expect(page.locator('section[aria-labelledby="added-h"] .news-list > li')).toHaveCount(ADDED_COUNT);
  });
  test('favoritos explica que necesita JavaScript y los botones quedan ocultos', async ({ page, request }) => {
    // Playwright no activa el modo «sin scripts» del analizador, así que <noscript> se comprueba en el HTML servido.
    const html = await (await request.get('/es/favoritos/')).text();
    expect(html).toMatch(/<noscript><p class="note-box">Esta página necesita JavaScript/);
    await page.goto('/es/');
    await expect(page.locator('.card button.fav').first()).toBeHidden();
  });
});

test.describe('diseño adaptable de páginas nuevas', () => {
  for (const width of [360, 768, 1440]) {
    test(`${width}px: sin desbordamiento en temáticas, guía, novedades y ficha ampliada (es/de/ru)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ['/de/genero/lucha/', '/ru/plataforma/ps2/', '/es/guias/problemas-de-carga/', '/ru/novedades/', '/es/juego/need-for-speed-most-wanted-2005/', '/de/proyecto/', '/ru/generos/']) {
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, path).toBeLessThanOrEqual(0);
      }
    });
  }
});
