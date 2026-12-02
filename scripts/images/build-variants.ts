/**
 * Build step (local only, no network): turns every "integrated" record of
 * src/data/images.json into optimised files under public/img/games/ and
 * writes the metadata the site reads (src/data/generated/image-builds.json).
 * Both directories are generated and git-ignored; the authorised sources live
 * in src/assets/games/. Run automatically by `npm run build`.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LOGO_PANELS, buildImage, type ImageBuild } from '../../src/lib/image-pipeline.ts';
import type { ImageManifest } from '../../src/lib/image-manifest.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const manifest: ImageManifest = JSON.parse(readFileSync(`${root}src/data/images.json`, 'utf8'));
const outDir = `${root}public/img/games`;
const dataDir = `${root}src/data/generated`;
rmSync(outDir, { recursive: true, force: true });
mkdirSync(dataDir, { recursive: true });

const PANEL = LOGO_PANELS;
const builds: Record<string, ImageBuild> = {};
for (const [id, rec] of Object.entries(manifest.images)) {
  if (rec.status !== 'integrated') continue;
  const input = `${root}${rec.file}`;
  if (!existsSync(input)) throw new Error(`Falta ${rec.file} (${id})`);
  const background = rec.kind === 'logo' ? PANEL[rec.panel ?? 'light'] : '#10151d';
  builds[id] = await buildImage({ id, input, outDir, urlPrefix: '/img/games', background });
}
writeFileSync(`${dataDir}/image-builds.json`, JSON.stringify(builds, null, 1) + '\n');
console.log(`✔ Imágenes procesadas: ${Object.keys(builds).length} (variantes en public/img/games)`);
