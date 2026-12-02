/**
 * Generates public/og/xyz-games.png (1200×630), the local brand image used for
 * Open Graph / Twitter cards. Original composition: brand colours and type only,
 * no third-party artwork. Run: node --experimental-strip-types scripts/make-og-image.ts
 */
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../public/og/xyz-games.png', import.meta.url));
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  body{margin:0;width:1200px;height:630px;background:#10151d;color:#f1f4f8;font-family:'Segoe UI',system-ui,sans-serif;display:flex;flex-direction:column;justify-content:center;padding:0 96px;box-sizing:border-box;position:relative;overflow:hidden}
  .grid{position:absolute;right:-40px;top:70px;display:grid;grid-template-columns:repeat(3,150px);gap:18px;transform:rotate(-8deg);opacity:.9}
  .grid span{height:96px;border-radius:14px;background:#1a2330;border:2px solid #2c394b}
  .grid span:nth-child(2),.grid span:nth-child(7){border-color:#c6f36a}
  .mark{display:inline-grid;place-items:center;width:96px;height:96px;border-radius:22px;background:#c6f36a;color:#10151d;font-weight:800;font-size:36px;margin-bottom:36px}
  h1{font-size:84px;margin:0;letter-spacing:-2px}
  p{font-size:34px;color:#bac4d0;margin:18px 0 0;max-width:640px;line-height:1.25}
</style></head><body><div class="grid">${'<span></span>'.repeat(12)}</div><div class="mark">XYZ</div><h1>XYZ Games</h1><p>Juegos de navegador: clásicos y versiones web documentadas</p></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.screenshot({ path: out, type: 'png' });
await browser.close();
console.log(`✔ ${out}`);
