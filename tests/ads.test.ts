import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { ADSENSE_CLIENT, ADSENSE_LOADER_SRC, ADSENSE_PUBLISHER, ADS_ELIGIBLE_KINDS, DEFAULT_ADS_MODE, PRODUCTION_HOSTS, resolveAdsConfig } from '../src/config/ads.ts';
import { LOADER_JS, runtimeConfig, shouldLoad, type AdsRuntimeConfig } from '../src/lib/ads.ts';
import { GOOGLE_ADS_TXT_LINE, adsTxtIssues, parseAdsTxt } from '../src/lib/ads-txt.ts';

const enabled = runtimeConfig(resolveAdsConfig({}));
const disabled = runtimeConfig(resolveAdsConfig({ PUBLIC_ADSENSE_MODE: 'off' }));

/** Runs the real inline loader against a minimal fake document. Nothing touches the network. */
function runLoader(cfg: AdsRuntimeConfig | null | string, hostname: string, opts: { times?: number; tcf?: (cb: (d: unknown, ok: boolean) => void) => void } = {}) {
  const head: Record<string, unknown>[] = [];
  const button = { hidden: true };
  const clicks: ((ev: unknown) => void)[] = [];
  const revocations: number[] = [];
  const document = {
    head: { appendChild: (n: Record<string, unknown>) => head.push(n) },
    getElementById: (id: string) =>
      id === 'xyz-ads-config' ? (cfg === null ? null : { textContent: typeof cfg === 'string' ? cfg : JSON.stringify(cfg) }) : id === 'consent-settings' ? button : null,
    querySelector: (sel: string) => {
      expect(sel).toContain('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js');
      return head.find((n) => String(n.src).startsWith('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js')) ?? null;
    },
    createElement: (tag: string) => ({ tagName: tag }),
    addEventListener: (type: string, fn: (ev: unknown) => void) => type === 'click' && clicks.push(fn),
  };
  const ctx: Record<string, unknown> = { document, location: { hostname }, JSON };
  ctx.window = ctx;
  if (opts.tcf) ctx.__tcfapi = (cmd: string, version: number, cb: (d: unknown, ok: boolean) => void) => { expect(cmd).toBe('addEventListener'); opts.tcf!(cb); };
  vm.createContext(ctx);
  for (let i = 0; i < (opts.times ?? 1); i++) vm.runInContext(LOADER_JS, ctx);
  const fc = ctx.googlefc as { callbackQueue?: Record<string, () => void>[]; showRevocationMessage?: () => void } | undefined;
  return {
    scripts: head,
    button,
    queue: fc?.callbackQueue ?? [],
    fireConsentApiReady: () => fc?.callbackQueue?.forEach((e) => e.CONSENT_API_READY?.()),
    click: (target: unknown) => {
      if (fc) fc.showRevocationMessage = () => revocations.push(1);
      clicks.forEach((fn) => fn({ target }));
      return revocations.length;
    },
  };
}

describe('AdSense · configuración', () => {
  it('usa el publisher exacto del propietario y el cargador oficial', () => {
    expect(ADSENSE_CLIENT).toBe('ca-pub-2767671557190616');
    expect(ADSENSE_PUBLISHER).toBe('pub-2767671557190616');
    expect(ADSENSE_LOADER_SRC).toBe('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2767671557190616');
    expect(PRODUCTION_HOSTS).toEqual(['xyzgamesonline.com', 'www.xyzgamesonline.com']);
  });

  it('modo versionado «auto»; «off» es el interruptor de emergencia; un valor desconocido apaga', () => {
    expect(DEFAULT_ADS_MODE).toBe('auto');
    expect(resolveAdsConfig({})).toMatchObject({ mode: 'auto', enabled: true });
    expect(resolveAdsConfig({ PUBLIC_ADSENSE_MODE: 'auto' }).enabled).toBe(true);
    expect(resolveAdsConfig({ PUBLIC_ADSENSE_MODE: 'off' })).toMatchObject({ mode: 'off', enabled: false });
    const bad = resolveAdsConfig({ PUBLIC_ADSENSE_MODE: 'yes' });
    expect(bad.enabled).toBe(false);
    expect(bad.warnings.join()).toMatch(/no es válido/);
  });

  it('la activación no depende de declarar consentimiento ni aprobación en el build', () => {
    expect(Object.keys(resolveAdsConfig({})).sort()).toEqual(['enabled', 'mode', 'warnings']);
    expect(Object.keys(enabled).sort()).toEqual(['client', 'hosts', 'mode', 'src']);
  });

  it('política de contenido: solo fichas ampliadas y guías', () => {
    expect([...ADS_ELIGIBLE_KINDS]).toEqual(['ficha', 'guide']);
  });

  it('decisión por hostname: nunca en local ni en servidores de prueba', () => {
    for (const h of ['localhost', '127.0.0.1', '[::1]', '0.0.0.0', 'xyzgames.github.io', 'preview.xyzgamesonline.com', 'xyzgamesonline.com.evil.test'])
      expect(shouldLoad(enabled, h), h).toBe(false);
    expect(shouldLoad(enabled, 'xyzgamesonline.com')).toBe(true);
    expect(shouldLoad(disabled, 'xyzgamesonline.com')).toBe(false);
  });
});

describe('AdSense · cargador en línea (ejecutado en un documento simulado)', () => {
  it('build de producción servido en localhost o 127.0.0.1: ninguna inserción', () => {
    for (const h of ['localhost', '127.0.0.1', 'xyzgames.github.io']) expect(runLoader(enabled, h).scripts).toHaveLength(0);
  });

  it('desactivado, sin configuración o con configuración corrupta: ninguna inserción', () => {
    expect(runLoader(disabled, 'xyzgamesonline.com').scripts).toHaveLength(0);
    expect(runLoader(null, 'xyzgamesonline.com').scripts).toHaveLength(0);
    expect(runLoader('{no json', 'xyzgamesonline.com').scripts).toHaveLength(0);
    expect(runLoader({ ...enabled, mode: 'AUTO' as unknown as 'auto' }, 'xyzgamesonline.com').scripts).toHaveLength(0);
    expect(runLoader({ ...enabled, hosts: [] }, 'xyzgamesonline.com').scripts).toHaveLength(0);
  });

  it('habilitado en el dominio real: un único script con async, crossorigin y el publisher exacto', () => {
    const r = runLoader(enabled, 'xyzgamesonline.com', { times: 3 });
    expect(r.scripts).toHaveLength(1);
    expect(r.scripts[0]).toMatchObject({ tagName: 'script', async: true, crossOrigin: 'anonymous', src: ADSENSE_LOADER_SRC });
  });

  it('consentimiento: el código no crea estados; el botón solo aparece si la CMP de Google dice que aplica el RGPD', () => {
    const none = runLoader(enabled, 'xyzgamesonline.com');
    expect(none.queue.some((e) => typeof e.CONSENT_API_READY === 'function')).toBe(true);
    none.fireConsentApiReady(); // sin __tcfapi: no se inventa nada
    expect(none.button.hidden).toBe(true);

    const outside = runLoader(enabled, 'xyzgamesonline.com', { tcf: (cb) => cb({ gdprApplies: false }, true) });
    outside.fireConsentApiReady();
    expect(outside.button.hidden).toBe(true);

    const eea = runLoader(enabled, 'xyzgamesonline.com', { tcf: (cb) => cb({ gdprApplies: true }, true) });
    eea.fireConsentApiReady();
    expect(eea.button.hidden).toBe(false);
    expect(eea.click({ closest: (s: string) => (s === '#consent-settings' ? {} : null) })).toBe(1);
    expect(eea.click({ closest: () => null })).toBe(1);
  });

  it('el cargador no lleva IDs de bloque ni llamadas a adsbygoogle.push', () => {
    expect(LOADER_JS).not.toMatch(/data-ad-slot|adsbygoogle\.push|\(adsbygoogle/);
  });
});

describe('ads.txt', () => {
  const real = readFileSync(new URL('../public/ads.txt', import.meta.url), 'utf8');

  it('contiene la línea oficial con pub- (sin ca-), DIRECT y el ID de certificación de Google, una sola vez', () => {
    expect(GOOGLE_ADS_TXT_LINE).toBe('google.com, pub-2767671557190616, DIRECT, f08c47fec0942fa0');
    expect(adsTxtIssues(real)).toEqual([]);
    expect(parseAdsTxt(real).records.filter((r) => r.domain === 'google.com')).toHaveLength(1);
  });

  it('detecta duplicados, el prefijo ca-, certificación errónea y ausencias, y conserva otros vendedores', () => {
    expect(adsTxtIssues(`${GOOGLE_ADS_TXT_LINE}\n${GOOGLE_ADS_TXT_LINE}\n`).join()).toMatch(/duplicado/);
    expect(adsTxtIssues('google.com, ca-pub-2767671557190616, DIRECT, f08c47fec0942fa0').join()).toMatch(/sin «ca-»/);
    expect(adsTxtIssues('google.com, pub-2767671557190616, DIRECT, 0000').join()).toMatch(/certificación/);
    expect(adsTxtIssues('# vacío\n').join()).toMatch(/falta la línea/);
    expect(adsTxtIssues(`# vendedores\nexample-ssp.com, 12345, RESELLER\nCONTACT=ads@example.com\n${GOOGLE_ADS_TXT_LINE}\n`)).toEqual([]);
  });
});

describe('AdSense · workflow de despliegue', () => {
  it('el build de Actions recibe el modo de forma reproducible (variable del repositorio, por defecto auto)', () => {
    const wf = readFileSync(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8');
    expect(wf).toMatch(/PUBLIC_ADSENSE_MODE: ${{ vars.ADSENSE_MODE || 'auto' }}/);
    expect(wf).not.toMatch(/PUBLIC_ADSENSE_CMP|google-published/);
  });
});
