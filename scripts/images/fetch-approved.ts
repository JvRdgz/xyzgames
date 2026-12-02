/**
 * Maintenance tool (network; never run by the build): downloads the files
 * approved in src/data/image-selection.json, stores them under
 * src/assets/games/ and records full provenance in src/data/images.json.
 *
 * Only Wikimedia Commons files whose own page marks them as public-domain text
 * logos (Category "PD textlogo", License "pd", Copyrighted False) are accepted;
 * the licence metadata is re-read from the Commons API at download time.
 * SVGs are rasterised locally (no visual change), transparent margins trimmed.
 * Records not approved get a specific pending reason from the research log.
 *
 * Run: node --experimental-strip-types scripts/images/fetch-approved.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { panelContrast } from '../../src/lib/image-pipeline.ts';
import type { ImageManifest, ImageRecord } from '../../src/lib/image-manifest.ts';

const UA = 'XYZGamesCatalogBuilder/1.0 (local maintenance script; non-commercial)';
const root = new URL('../../', import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const manifest: ImageManifest = read('src/data/images.json');
const selection: { approved: Record<string, { file: string; holder: string; represents: string; author?: string }>; rejected: Record<string, string> } = read('src/data/image-selection.json');
const research = read('src/data/image-research.json').results as Record<string, any>;
const today = new Date().toISOString().slice(0, 10);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const strip = (s: unknown) => String(s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

async function get(url: string): Promise<Response> {
  for (let i = 0; i < 6; i++) {
    let r: Response;
    try {
      r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30_000) });
    } catch (e) {
      console.warn(`  ${(e as Error).name} ${url.slice(0, 80)}… reintento`);
      await sleep(5000);
      continue;
    }
    if (r.ok) return r;
    const wait = Number(r.headers.get('retry-after')) * 1000 || 10000 * 2 ** i;
    console.warn(`  HTTP ${r.status} ${url.slice(0, 80)}… reintento en ${wait / 1000}s`);
    await sleep(wait);
  }
  throw new Error(`Descarga fallida: ${url}`);
}

async function commonsInfo(file: string) {
  const url = `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({
    format: 'json', action: 'query', prop: 'imageinfo|categories', cllimit: 'max', iiprop: 'url|size|mime|extmetadata',
    iiextmetadatafilter: 'LicenseShortName|License|Restrictions|Artist|Copyrighted', titles: file,
  })}`;
  const j = await (await get(url)).json();
  const p: any = Object.values(j.query.pages)[0];
  const ii = p.imageinfo[0];
  const cats: string[] = (p.categories ?? []).map((c: any) => c.title.replace(/^Category:/, ''));
  return {
    pageUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
    url: String(ii.url).split('?')[0],
    mime: ii.mime as string,
    artist: strip(ii.extmetadata?.Artist?.value),
    pd: cats.includes('PD textlogo') && ii.extmetadata?.License?.value === 'pd' && String(ii.extmetadata?.Copyrighted?.value) === 'False',
    trademarked: /trademark/i.test(strip(ii.extmetadata?.Restrictions?.value)),
  };
}

mkdirSync(new URL('src/assets/games/', root), { recursive: true });
const images: Record<string, ImageRecord> = {};
for (const [id, rec] of Object.entries(manifest.images)) {
  const approved = selection.approved[id];
  if (!approved) {
    const r = research[id];
    const reason = rec.status === 'pending' && rec.reason !== 'commercial-no-license' ? rec.reason : r?.candidates?.length ? 'no-specific-pd-logo' : 'no-candidate';
    const detail = selection.rejected[id] ?? (r ? `Commons: ${r.considered} archivos revisados el ${r.searchedAt}; ninguno es un logotipo de este juego concreto marcado como PD-textlogo.` : undefined);
    images[id] = { status: 'pending', title: rec.title, reason, ...(detail ? { detail } : {}) };
    continue;
  }
  const info = await commonsInfo(approved.file);
  if (!info.pd) throw new Error(`${id}: ${approved.file} ya no figura como PD-textlogo en Commons`);
  const local = `src/assets/games/${id}-logo.png`;
  if (!existsSync(new URL(local, root)) || process.argv.includes('--force')) {
    const buf = Buffer.from(await (await get(info.url)).arrayBuffer());
    const img = info.mime === 'image/svg+xml' ? sharp(buf, { density: 300 }).resize({ width: 1200, withoutEnlargement: false }) : sharp(buf);
    const png = await img.png().toBuffer();
    // Trim fully transparent margins only (no change to the logo itself).
    const trimmed = await sharp(png).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 }).png({ compressionLevel: 9 }).toBuffer().catch(() => png);
    writeFileSync(new URL(local, root), trimmed);
    await sleep(1500);
  }
  const meta = await sharp(readFileSync(new URL(local, root))).metadata();
  const pc = await panelContrast(fileURLToPath(new URL(local, root)));
  images[id] = {
    status: 'integrated',
    title: rec.title,
    file: local,
    kind: 'logo',
    represents: approved.represents,
    historicCover: false,
    source: info.pageUrl,
    downloadUrl: info.url,
    holder: approved.holder,
    // Curated override when Commons' Artist field is empty or mixed with uploader notes.
    author: approved.author ?? info.artist,
    license: 'PD-textlogo',
    licenseUrl: 'https://commons.wikimedia.org/wiki/Template:PD-textlogo',
    restrictions: info.trademarked ? `Marca registrada de ${approved.holder}` : `Marca de ${approved.holder}`,
    width: meta.width!,
    height: meta.height!,
    obtainedAt: (rec.status === 'integrated' && !process.argv.includes('--force') ? rec.obtainedAt : today),
    fit: 'contain',
    panel: pc.best,
  };
  console.log(`✔ ${id} ${rec.title}: ${approved.file} (${meta.width}×${meta.height}, contraste ≥3:1 claro ${Math.round(pc.light * 100)} % / oscuro ${Math.round(pc.dark * 100)} % → panel ${pc.best})`);
}

manifest.images = images;
manifest.checkedAt = today;
manifest.reasons = {
  ...manifest.reasons,
  'no-candidate': 'La búsqueda en Wikimedia Commons no devolvió ningún archivo de logotipo para este título, y no se ha encontrado una política del titular que permita usar su portada o capturas en un sitio de terceros.',
  'no-specific-pd-logo': 'Commons tiene archivos relacionados, pero ninguno es el logotipo de este juego concreto marcado como dominio público (PD-textlogo): son de otra entrega, de la saga, de una remasterización, o tienen derechos reservados. No se ha encontrado una política del titular que permita usar su portada o capturas.',
};
writeFileSync(new URL('src/data/images.json', root), JSON.stringify(manifest, null, 2) + '\n');
