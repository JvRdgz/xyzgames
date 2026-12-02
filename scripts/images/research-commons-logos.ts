/**
 * Research tool (not part of the build): searches Wikimedia Commons for a
 * logo of EACH catalogue title and records every candidate with its per-file
 * licence metadata. A candidate is "eligible" only when Commons marks that
 * file as public domain because it is a text logo below the threshold of
 * originality (Category "PD textlogo", License "pd", Copyrighted False).
 * Trademark restrictions are recorded; nothing here grants trademark rights.
 *
 * Output: src/data/image-research.json (human review happens afterwards:
 * the chosen file must be the logo of that specific game, not of the series
 * or of a remaster). Run: node --experimental-strip-types scripts/images/research-commons-logos.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';

const UA = 'XYZGamesCatalogBuilder/1.0 (local research script; non-commercial)';
const API = 'https://commons.wikimedia.org/w/api.php';
const root = new URL('../../', import.meta.url);
const editorial = JSON.parse(readFileSync(new URL('src/data/editorial.json', root), 'utf8'));
const today = new Date().toISOString().slice(0, 10);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const strip = (s: unknown) => String(s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();

async function api(params: Record<string, string>) {
  const url = `${API}?${new URLSearchParams({ format: 'json', ...params })}`;
  for (let i = 0; i < 6; i++) {
    let r: Response;
    try {
      r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30_000) });
    } catch (e) {
      console.warn(`  ${(e as Error).name} ${url.slice(0, 80)}… reintento`);
      await sleep(5000);
      continue;
    }
    if (r.ok) return r.json();
    const wait = Number(r.headers.get('retry-after')) * 1000 || 15000 * 2 ** i;
    console.warn(`  HTTP ${r.status}, reintento en ${wait / 1000}s`);
    await sleep(wait);
  }
  throw new Error(`Commons API failed: ${url}`);
}

const REMASTER = /definitive|remaster|\bhd\b|collection|trilogy|reloaded|anniversary edition|director|legacy|origins|remake/i;

const outFile = new URL('src/data/image-research.json', root);
let previous: any = {};
try { previous = JSON.parse(readFileSync(outFile, 'utf8')).results ?? {}; } catch { /* first run */ }
const out: Record<string, unknown> = { ...previous };
const save = () => writeFileSync(outFile, JSON.stringify({ description: 'Registro de investigación de imágenes por ID (Wikimedia Commons, logotipos PD-textlogo). Generado por scripts/images/research-commons-logos.ts; la elección final se revisa a mano y se refleja en images.json.', generatedAt: today, results: out }, null, 2) + String.fromCharCode(10));
for (const [title, meta] of Object.entries<any>(editorial.games)) {
  if (out[meta.id] && process.argv[2] !== '--force') continue;
  const queries = [`"${title}" logo`, `${title} logo`];
  const files = new Set<string>();
  for (const q of queries) {
    const s = await api({ action: 'query', list: 'search', srnamespace: '6', srlimit: '15', srsearch: q });
    for (const hit of s.query?.search ?? []) if (/\.(svg|png)$/i.test(hit.title)) files.add(hit.title);
    await sleep(1500);
  }
  const candidates: any[] = [];
  const list = [...files];
  for (let i = 0; i < list.length; i += 20) {
    const info = await api({
      action: 'query', prop: 'imageinfo|categories', cllimit: 'max', iiprop: 'url|size|mime|extmetadata',
      iiextmetadatafilter: 'LicenseShortName|License|UsageTerms|Restrictions|Artist|Credit|ImageDescription|Copyrighted',
      titles: list.slice(i, i + 20).join('|'),
    });
    for (const p of Object.values<any>(info.query?.pages ?? {})) {
      const ii = p.imageinfo?.[0];
      if (!ii) continue;
      const m = ii.extmetadata ?? {};
      const cats: string[] = (p.categories ?? []).map((c: any) => c.title.replace(/^Category:/, ''));
      const desc = strip(m.ImageDescription?.value);
      const nTitle = norm(title.replace(/\s*\(.*\)$/, ''));
      const pdTextlogo = cats.includes('PD textlogo') && m.License?.value === 'pd' && String(m.Copyrighted?.value) === 'False';
      const gameCategory = cats.some((c) => norm(c) === norm(title) || norm(c) === nTitle);
      const nameMatch = norm(p.title).includes(nTitle) || norm(desc).includes(nTitle);
      const remaster = REMASTER.test(p.title + ' ' + desc) && !REMASTER.test(title);
      candidates.push({
        file: p.title,
        pageUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
        url: ii.url.split('?')[0], width: ii.width, height: ii.height, mime: ii.mime,
        license: strip(m.LicenseShortName?.value), restrictions: strip(m.Restrictions?.value),
        artist: strip(m.Artist?.value), credit: strip(m.Credit?.value).slice(0, 300), description: desc.slice(0, 300),
        categories: cats.filter((c) => !/^(Pages|Files|Media|Valid SVG|SVG created|Images with|All media)/.test(c)).slice(0, 12),
        pdTextlogo, gameCategory, nameMatch, remaster,
        score: (pdTextlogo ? 10 : -100) + (gameCategory ? 4 : 0) + (nameMatch ? 2 : 0) + (remaster ? -20 : 0) + (ii.mime === 'image/svg+xml' ? 1 : 0),
      });
    }
    await sleep(1500);
  }
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates.find((c) => c.pdTextlogo && !c.remaster && (c.gameCategory || c.nameMatch)) ?? null;
  out[meta.id] = { title, searchedAt: today, queries, considered: candidates.length, proposed: best?.file ?? null, candidates: candidates.slice(0, 6) };
  console.log(`${meta.id} ${title} → ${best ? best.file : '—'} (${candidates.length} candidatos)`);
  save();
}
save();
