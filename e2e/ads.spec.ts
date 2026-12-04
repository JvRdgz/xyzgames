import { test, expect, type BrowserContext } from '@playwright/test';

/**
 * AdSense. Every advertising host is intercepted at context level BEFORE any
 * navigation: nothing reaches Google, no real ad is requested, shown or clicked.
 */
const AD_HOST = /(^|\.)(googlesyndication\.com|doubleclick\.net|googleadservices\.com|adtrafficquality\.google|fundingchoicesmessages\.google\.com|googletagservices\.com)$/;
const CLIENT = 'ca-pub-2767671557190616';
const LOADER = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`;
const LOCAL = 'http://127.0.0.1:4322';

async function guard(context: BrowserContext) {
  const adRequests: string[] = [];
  const external: string[] = [];
  await context.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (AD_HOST.test(u.hostname)) { adRequests.push(u.href); return route.abort(); }
    if (u.hostname !== '127.0.0.1') { external.push(u.href); return route.abort(); }
    return route.continue();
  });
  return { adRequests, external };
}

test.describe('AdSense en local (build de producción en 127.0.0.1)', () => {
  test('ninguna solicitud publicitaria en páginas elegibles ni no elegibles', async ({ page, context }) => {
    const g = await guard(context);
    for (const path of ['/es/juego/tetris/', '/es/guias/problemas-de-carga/', '/es/', '/es/pagina/2/', '/de/juego/tetris/', '/es/favoritos/', '/es/no-existe/', '/']) {
      await page.goto(path);
      await page.waitForLoadState('load');
      expect(await page.locator('script[src*="adsbygoogle"]').count(), path).toBe(0);
    }
    expect(g.adRequests).toEqual([]);
  });

  test('cargador integrado una vez, en <head>, solo en fichas ampliadas y guías', async ({ page, context }) => {
    await guard(context);
    const expectAds = async (path: string, on: boolean) => {
      await page.goto(path);
      expect(await page.locator('head script[data-ads-loader]').count(), path).toBe(on ? 1 : 0);
      expect(await page.locator('script[data-ads-loader]').count(), path).toBe(on ? 1 : 0);
      expect(await page.locator('#xyz-ads-config').count(), path).toBe(on ? 1 : 0);
      if (on) {
        const cfg = JSON.parse((await page.locator('#xyz-ads-config').textContent())!);
        // Same production config that Actions builds (mode auto); on 127.0.0.1 it must still do nothing.
        expect(cfg).toEqual({ client: CLIENT, src: LOADER, mode: 'auto', hosts: ['xyzgamesonline.com', 'www.xyzgamesonline.com'] });
        await expect(page.locator('#consent-settings')).toBeHidden();
      }
    };
    await expectAds('/es/juego/grand-theft-auto-san-andreas/', true);
    await expectAds('/es/guias/como-elegir-version-web/', true);
    for (const p of ['/es/', '/es/pagina/2/', '/es/?q=zzzzzz', '/es/genero/carreras/', '/es/novedades/', '/es/proyecto/', '/es/favoritos/', '/en/juego/tetris/', '/es/juego/burnout-3-takedown/', '/es/no-existe/', '/'])
      await expectAds(p, false);
  });

  test('meta de verificación con el publisher exacto, sin efecto de red', async ({ page, context }) => {
    const g = await guard(context);
    await page.goto('/es/');
    await expect(page.locator('meta[name="google-adsense-account"]')).toHaveAttribute('content', CLIENT);
    await page.goto('/es/favoritos/');
    expect(await page.locator('meta[name="google-adsense-account"]').count()).toBe(0);
    expect(g.adRequests).toEqual([]);
  });

  test('ads.txt se sirve como texto plano con una sola línea de Google', async ({ request }) => {
    const r = await request.get('/ads.txt');
    expect(r.status()).toBe(200);
    expect(r.headers()['content-type']).toMatch(/^text\/plain/);
    const lines = (await r.text()).split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#'));
    expect(lines).toEqual(['google.com, pub-2767671557190616, DIRECT, f08c47fec0942fa0']);
  });

  test('la página de privacidad explica qué páginas cargan AdSense y que en local no se carga nada', async ({ page, context }) => {
    await guard(context);
    await page.goto('/es/proyecto/');
    await expect(page.locator('#publicidad')).toContainText('cargan el código de Google AdSense');
    await expect(page.locator('#publicidad')).toContainText('cuando ese mensaje esté activo');
    await page.goto('/de/proyecto/');
    await expect(page.locator('#publicidad')).toContainText('laden Code von Google AdSense');
  });
});

/**
 * Production branch with a simulated loader: the real domain is served from the
 * local build (route.fetch to 127.0.0.1) and the Google URL is fulfilled with a
 * stub. No request leaves the machine; the stub only counts its executions.
 */
async function simulateProduction(context: BrowserContext, cfgPatch: (html: string) => string) {
  const served: string[] = [];
  const escaped: string[] = [];
  await context.route('**/*', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.href === LOADER) {
      served.push(u.href);
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: 'window.__adsStubRuns=(window.__adsStubRuns||0)+1;' });
    }
    if (u.hostname === 'xyzgamesonline.com') {
      const res = await route.fetch({ url: LOCAL + u.pathname + u.search });
      const type = res.headers()['content-type'] ?? '';
      if (req.resourceType() === 'document' && type.includes('text/html')) return route.fulfill({ response: res, body: cfgPatch(await res.text()) });
      return route.fulfill({ response: res });
    }
    escaped.push(u.href);
    return route.abort();
  });
  return { served, escaped };
}
/** The build artifact exactly as Actions produces it (mode auto): no rewrite. */
const asBuilt = (html: string) => html;
/** Emergency switch: what a build with ADSENSE_MODE=off emits. */
const killSwitch = (html: string) => html.replace('"mode":"auto"', '"mode":"off"');

test.describe('AdSense: rama de producción con cargador simulado', () => {
  test('build de producción en el dominio real: un único cargador con atributos exactos', async ({ page, context }) => {
    const s = await simulateProduction(context, asBuilt);
    await page.goto('https://xyzgamesonline.com/es/juego/tetris/');
    await expect.poll(() => page.evaluate(() => (window as unknown as { __adsStubRuns?: number }).__adsStubRuns ?? 0)).toBe(1);
    const tags = await page.locator('script[src^="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]').evaluateAll((els) =>
      els.map((e) => ({ src: (e as HTMLScriptElement).src, async: (e as HTMLScriptElement).async, crossorigin: e.getAttribute('crossorigin'), inHead: e.parentElement === document.head })),
    );
    expect(tags).toEqual([{ src: LOADER, async: true, crossorigin: 'anonymous', inHead: true }]);
    // Re-running the loader (e.g. a duplicated include) must not add a second tag.
    await page.evaluate(() => { const s = document.querySelector('script[data-ads-loader]')!; new Function(s.textContent!)(); });
    expect(await page.locator('script[src*="adsbygoogle"]').count()).toBe(1);
    expect(s.served).toEqual([LOADER]);
    expect(s.escaped).toEqual([]);
    // No consent API from the stub → the privacy-settings button stays hidden; nothing is invented.
    await expect(page.locator('#consent-settings')).toBeHidden();
    const cookies = await context.cookies();
    expect(cookies).toEqual([]);
  });

  test('habilitado pero página no elegible o sin resultados: no se carga', async ({ page, context }) => {
    const s = await simulateProduction(context, asBuilt);
    for (const path of ['/es/', '/es/?q=zzzzzz', '/es/favoritos/', '/es/genero/carreras/'] ) {
      await page.goto(`https://xyzgamesonline.com${path}`);
      await page.waitForLoadState('load');
      expect(await page.locator('script[src*="adsbygoogle"]').count(), path).toBe(0);
    }
    expect(s.served).toEqual([]);
  });

  test('interruptor de emergencia (modo off): no se carga ni en el dominio real', async ({ page, context }) => {
    const s = await simulateProduction(context, killSwitch);
    await page.goto('https://xyzgamesonline.com/es/guias/problemas-de-carga/');
    await page.waitForLoadState('load');
    expect(await page.locator('script[src*="adsbygoogle"]').count()).toBe(0);
    expect(s.served).toEqual([]);
  });
});

