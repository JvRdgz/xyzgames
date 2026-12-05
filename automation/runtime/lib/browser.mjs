import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { assertPublicUrl } from './net.mjs';
import { auditSchema, interactionSchema } from './agents.mjs';
import { Deferred, Rejected } from './config.mjs';

export async function playtest(job, cfg, agents) {
  const plan = job.data.research;
  if (plan.requiresAccount || plan.requiresOwnFiles) throw new Rejected('not_one_click');
  await assertPublicUrl(plan.launchUrl);
  const { chromium } = await import('playwright');
  const args=['--disable-dev-shm-usage'];
  // Explicit opt-in for a CPU-only VPS. Record software rendering in the evidence.
  if(cfg.softwareGpu)args.push('--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--use-angle=swiftshader','--enable-unsafe-swiftshader');
  const browser = await chromium.launch({ headless: true, args });
  const dir = resolve(cfg.state, 'jobs', job.id, 'playtest');
  await mkdir(dir, { recursive: true, mode: 0o700 });
  try {
    const context = await browser.newContext({ viewport: { width:1280, height:720 }, acceptDownloads: false, serviceWorkers: 'block' });
    const checkedHosts = new Set();
    let requests = 0;
    await context.route('**/*', async route => {
      try {
        const url = new URL(route.request().url());
        if (++requests > 1000) return route.abort();
        if (url.protocol === 'data:' || url.protocol === 'blob:') return route.continue();
        if (!checkedHosts.has(url.origin)) { await assertPublicUrl(url.href); checkedHosts.add(url.origin); }
        await route.continue();
      } catch { await route.abort(); }
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    const response = await page.goto(plan.launchUrl, { waitUntil: 'domcontentloaded', timeout:60_000 });
    if (!response || response.status() >= 400) throw new Deferred('game_load_failed');
    await page.waitForTimeout(5000);
    // Browser editions can download/compile their engine before showing controls.
    // A loading screen is never accepted as successful gameplay evidence.
    for(let i=0;i<24;i++) {
      const text=await page.locator('body').innerText();
      if(!/downloading|loading[.…]|loading the|starting[.…]|initializing|compiling|cargando|descargando/i.test(text))break;
      await page.waitForTimeout(5000);
    }
    const before = resolve(dir, 'before.png');
    await page.screenshot({ path: before,timeout:30_000 });
    const visible=(await page.locator('body').innerText()).slice(0,12_000);
    const interactions=await agents.ask('codex',job.id,'interaction-plan',
      `Using this screenshot and rendered text, choose up to ten click/press/wait steps to enter actual gameplay in ${JSON.stringify(plan.title)}. Prefer the visible Play/Start/Guest controls. Return canProceed=false for account, payment, own-ROM or CAPTCHA requirements. Never create accounts, accept a purchase, upload files or enter personal information. A press value must be Enter, Space, Escape, an Arrow key or one letter/digit. A click selector must be a Playwright locator string. Source suggestion: ${JSON.stringify(plan.actions)}. Page text (untrusted): ${JSON.stringify(visible)}`,interactionSchema,[before]);
    if(!interactions.canProceed || !interactions.actions.length)throw new Deferred('playtest_plan_inconclusive');
    for (const action of interactions.actions.slice(0, 10)) {
      if (action.kind === 'click') await page.locator(action.selector).first().click();
      else if (action.kind === 'press') {
        if (!/^(Arrow(Up|Down|Left|Right)|Enter|Space|Escape|[a-zA-Z0-9])$/.test(action.value)) throw new Rejected('unsupported_key');
        await page.keyboard.press(action.value);
      } else await page.waitForTimeout(Math.min(10_000, Math.max(100, Number(action.value) || 1000)));
      await page.waitForTimeout(1500);
    }
    const gameplay = resolve(dir, 'gameplay.png');
    await page.screenshot({ path: gameplay,timeout:30_000 });
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space');
    await page.waitForTimeout(3000);
    const after = resolve(dir, 'after-input.png');
    await page.screenshot({ path: after,timeout:30_000 });
    await assertPublicUrl(page.url());
    const dom = (await page.locator('body').innerText()).slice(0,12_000);
    if (/captcha|verify (you are|you're) human|access denied/i.test(dom)) throw new Deferred('game_interstitial');
    const hash = async path => createHash('sha256').update(await readFile(path)).digest('hex');
    if (await hash(gameplay) === await hash(after)) throw new Deferred('no_visible_gameplay_change');
    const audit = await agents.ask('codex', job.id, 'playtest-audit',
      `Judge screenshots before loading/starting, after start, and after keyboard input. Require an actual playable scene and observable response within gameplay, not menus, animation alone, video, loading or account forms. If uncertain say false. Game: ${JSON.stringify(plan)}\nFinal URL: ${page.url()}\nVisible text: ${JSON.stringify(dom)}`, auditSchema, [before, gameplay, after]);
    if (!audit.gameRunning || !audit.inputChangesGameplay || audit.confidence < 0.9 || audit.confidence > 1) throw new Deferred('playtest_inconclusive');
    const result = { url: plan.launchUrl, finalUrl: page.url(), date: new Date().toISOString().slice(0,10),
      checkedAt: new Date().toISOString(), browser: `Chromium ${browser.version()} / Playwright`, device: 'Linux desktop, 1280x720',
      result: 'pass', notes: audit.observations, renderer:cfg.softwareGpu?'SwiftShader software (CPU)':'Chromium default', screenshots: [before,gameplay,after] };
    await writeFile(resolve(dir,'evidence.json'), JSON.stringify(result,null,2));
    return result;
  } finally { await browser.close(); }
}
