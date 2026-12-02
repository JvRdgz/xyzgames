/**
 * Build-time image data (Astro only). Reads the manifest and the metadata
 * produced by scripts/images/build-variants.ts, so the static HTML, the JSON
 * search index, game pages and social metadata all use the same files and the
 * same real dimensions. No network access at build or visit time.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import manifestJson from '../data/images.json';
import type { ImageManifest, IntegratedImage } from './image-manifest.ts';
import { srcsetOf, type ImageBuild } from './image-pipeline.ts';
import type { ImageAsset } from './view.ts';

export const imageManifest = manifestJson as unknown as ImageManifest;

/** Game page cover: full width on phones, half of the 1184px container from 640px. */
export const DETAIL_SIZES = '(min-width: 1184px) 576px, (min-width: 640px) calc(50vw - 24px), calc(100vw - 32px)';

function loadBuilds(): Record<string, ImageBuild> {
  const file = join(process.cwd(), 'src/data/generated/image-builds.json');
  if (!existsSync(file)) return {};
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function toAsset(rec: IntegratedImage, build: ImageBuild, historicPlatform: string | null): ImageAsset {
  return {
    src: build.fallback.src,
    width: build.fallback.width,
    height: build.fallback.height,
    avif: srcsetOf(build, 'avif'),
    webp: srcsetOf(build, 'webp'),
    fit: rec.fit,
    kind: rec.kind,
    historicCover: rec.historicCover,
    historicPlatform: rec.historicCover ? historicPlatform : null,
    panel: rec.kind === 'logo' ? rec.panel ?? 'light' : null,
    social: { src: build.social.src, width: build.social.width, height: build.social.height },
    credit: { holder: rec.holder, author: rec.author, license: rec.license, licenseUrl: rec.licenseUrl, source: rec.source, restrictions: rec.restrictions },
  };
}

const builds = loadBuilds();
export function imageAssetsFor(games: { id: string; platforms: string[] }[]): Map<string, ImageAsset> {
  const map = new Map<string, ImageAsset>();
  for (const g of games) {
    const rec = imageManifest.images[g.id];
    const build = builds[g.id];
    if (rec?.status === 'integrated' && build) map.set(g.id, toAsset(rec, build, g.platforms[0] ?? null));
  }
  return map;
}
