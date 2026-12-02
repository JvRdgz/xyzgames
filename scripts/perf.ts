/**
 * Local lab measurement of the production build (npm run preview must be running).
 * Mobile profile, documented: viewport 412×823 @ DPR 1.75, touch, CPU throttled ×4
 * (CDP Emulation.setCPUThrottlingRate) and network ~"Slow 4G" (150 ms RTT,
 * 1.6 Mbit/s down, 750 kbit/s up), empty cache, 3 runs per page, median reported.
 * These are LAB values on this machine, not field Core Web Vitals; there is no
 * INP here (no real interaction), only LCP and CLS during load.
 * Own initial JS = gzip size of the /_astro/*.js files the page loads before idle.
 */
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4321';
const PAGES = (process.argv.slice(2).length ? process.argv.slice(2) : ['/es/', '/es/juego/grand-theft-auto-san-andreas/', '/es/genero/carreras/']);
const RUNS = 3;
const dist = fileURLToPath(new URL('../dist', import.meta.url));
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

const browser = await chromium.launch();
for (const path of PAGES) {
  const lcp: number[] = [], cls: number[] = [];
  let jsGzip = 0, jsFiles: string[] = [];
  for (let i = 0; i < RUNS; i++) {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const scripts = new Set<string>();
    page.on('request', (r) => { const u = new URL(r.url()); if (u.origin === BASE && u.pathname.endsWith('.js')) scripts.add(u.pathname); });
    await page.addInitScript(() => {
      (window as any).__lcp = 0; (window as any).__cls = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) (window as any).__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries() as any[]) if (!e.hadRecentInput) (window as any).__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(BASE + path, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const m = await page.evaluate(() => ({ lcp: (window as any).__lcp as number, cls: (window as any).__cls as number }));
    lcp.push(m.lcp); cls.push(m.cls);
    jsFiles = [...scripts];
    jsGzip = jsFiles.reduce((n, f) => n + gzipSync(readFileSync(dist + f)).length, 0);
    await ctx.close();
  }
  console.log(`${path}\n  LCP mediana ${Math.round(median(lcp))} ms (runs: ${lcp.map(Math.round).join(', ')})\n  CLS mediana ${median(cls).toFixed(3)}\n  JS propio inicial ${(jsGzip / 1024).toFixed(1)} KB gzip (${jsFiles.length} archivos)`);
}
await browser.close();
