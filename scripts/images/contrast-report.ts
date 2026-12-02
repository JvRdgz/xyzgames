/**
 * Offline report: for each integrated logo, share of opaque pixels with WCAG
 * contrast ≥ 3:1 against the light and the dark panel. `--write` sets each
 * manifest panel to the better one (same rule as fetch-approved.ts).
 * Run: node --experimental-strip-types scripts/images/contrast-report.ts [--write]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { panelContrast } from '../../src/lib/image-pipeline.ts';
import type { ImageManifest } from '../../src/lib/image-manifest.ts';

const root = new URL('../../', import.meta.url);
const file = new URL('src/data/images.json', root);
const m: ImageManifest = JSON.parse(readFileSync(file, 'utf8'));
let changed = 0;
for (const [id, r] of Object.entries(m.images)) {
  if (r.status !== 'integrated' || r.kind !== 'logo') continue;
  const pc = await panelContrast(fileURLToPath(new URL(r.file, root)));
  const flag = pc.best !== r.panel ? ` ← mejor ${pc.best}` : '';
  console.log(`${id} ${r.title.padEnd(36)} panel ${r.panel!.padEnd(5)} claro ${Math.round(pc.light * 100)} % · oscuro ${Math.round(pc.dark * 100)} %${flag}`);
  if (flag && process.argv.includes('--write')) { r.panel = pc.best; changed++; }
}
if (changed) writeFileSync(file, JSON.stringify(m, null, 2) + '\n');
console.log(changed ? `Paneles actualizados: ${changed}` : 'Sin cambios en el manifiesto.');
