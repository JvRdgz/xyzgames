/**
 * Image pipeline (Node + sharp, the same library Astro uses). Pure enough to
 * be unit-tested with a fixture outside the catalogue:
 *   source file (local, authorised) → AVIF/WebP variants at real widths,
 *   a WebP fallback, and a 1200×630 social PNG composed on the brand
 *   background. Every output records the dimensions of the file actually
 *   written, never those of the original.
 * File names carry a content hash so they can be cached forever.
 */
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Widths cover a 112px mobile card at 3× up to a ~576px detail cover at 2×. */
export const VARIANT_WIDTHS = [160, 320, 480, 640, 960, 1200];
export const SOCIAL = { width: 1200, height: 630 };

export interface Dim { width: number; height: number }
export interface Variant extends Dim { format: 'avif' | 'webp'; src: string; bytes: number }
export interface ImageBuild {
  id: string;
  source: string;
  sourceHash: string;
  original: Dim;
  variants: Variant[];
  fallback: Variant;
  social: Dim & { src: string; bytes: number };
}

export interface BuildOptions {
  id: string;
  input: string;
  /** Directory where files are written (e.g. public/img/games). */
  outDir: string;
  /** URL prefix for that directory (e.g. /img/games). */
  urlPrefix: string;
  /** Background of the social composition and of transparent logos. */
  background: string;
}

export async function buildImage(opts: BuildOptions): Promise<ImageBuild> {
  const buf = readFileSync(opts.input);
  const sourceHash = createHash('sha256').update(buf).digest('hex');
  const short = sourceHash.slice(0, 10);
  mkdirSync(opts.outDir, { recursive: true });
  const meta = await sharp(buf).metadata();
  if (!meta.width || !meta.height) throw new Error(`Sin dimensiones: ${opts.input}`);
  const original = { width: meta.width, height: meta.height };
  const widths = VARIANT_WIDTHS.filter((w) => w <= original.width);
  if (!widths.length) widths.push(original.width);

  const variants: Variant[] = [];
  for (const format of ['avif', 'webp'] as const) {
    for (const w of widths) {
      const pipeline = sharp(buf).resize({ width: w, withoutEnlargement: true });
      const out = format === 'avif' ? pipeline.avif({ quality: 55, effort: 4 }) : pipeline.webp({ quality: 78 });
      const { data, info } = await out.toBuffer({ resolveWithObject: true });
      const name = `${opts.id}-${short}-${info.width}.${format}`;
      writeFileSync(join(opts.outDir, name), data);
      variants.push({ format, width: info.width, height: info.height, src: `${opts.urlPrefix}/${name}`, bytes: data.length });
    }
  }
  const webps = variants.filter((v) => v.format === 'webp');
  // Fallback <img src>: a middle size (sharp on most screens without the largest download).
  const fallback = webps.find((v) => v.width >= 480) ?? webps.at(-1)!;

  // Social card: the image contained on the background, never stretched.
  const inner = await sharp(buf)
    .resize({ width: Math.round(SOCIAL.width * 0.8), height: Math.round(SOCIAL.height * 0.8), fit: 'inside', withoutEnlargement: false })
    .png()
    .toBuffer();
  const social = await sharp({ create: { width: SOCIAL.width, height: SOCIAL.height, channels: 4, background: opts.background } })
    .composite([{ input: inner, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toBuffer({ resolveWithObject: true });
  const socialName = `${opts.id}-${short}-social.png`;
  writeFileSync(join(opts.outDir, socialName), social.data);

  return {
    id: opts.id,
    source: opts.input.replace(/\\/g, '/'),
    sourceHash,
    original,
    variants,
    fallback,
    social: { width: social.info.width, height: social.info.height, src: `${opts.urlPrefix}/${socialName}`, bytes: social.data.length },
  };
}

/** srcset string for one format. */
export const srcsetOf = (b: Pick<ImageBuild, 'variants'>, format: 'avif' | 'webp') =>
  b.variants.filter((v) => v.format === format).map((v) => `${v.src} ${v.width}w`).join(', ');

/**
 * Mean luminance (0–255) of the opaque pixels: tells whether a transparent
 * logo has dark ink (needs a light panel) or light ink (needs a dark panel).
 */
export async function inkLuminance(input: string): Promise<number> {
  const { data, info } = await sharp(readFileSync(input)).ensureAlpha().resize(200, 200, { fit: 'inside' }).raw().toBuffer({ resolveWithObject: true });
  let sum = 0, n = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    if (data[i + 3] < 128) continue;
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    n++;
  }
  return n ? sum / n : 255;
}


export const LOGO_PANELS = { light: '#e9edf2', dark: '#1a2330' } as const;
const relLum = (r: number, g: number, b: number) => {
  const lin = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const hexLum = (hex: string) => relLum(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16));

/**
 * Share (0–1) of opaque logo pixels whose WCAG contrast against each panel is
 * at least 3:1 (non-text graphics). The panel with the larger share is used:
 * a mean-luminance rule fails on multicolour logos (e.g. yellow or grey text).
 */
export async function panelContrast(input: string): Promise<{ light: number; dark: number; best: 'light' | 'dark' }> {
  const { data, info } = await sharp(readFileSync(input)).ensureAlpha().resize(400, 400, { fit: 'inside' }).raw().toBuffer({ resolveWithObject: true });
  const pl = hexLum(LOGO_PANELS.light), pd = hexLum(LOGO_PANELS.dark);
  const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  let n = 0, light = 0, dark = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    if (data[i + 3] < 128) continue;
    n++;
    const l = relLum(data[i], data[i + 1], data[i + 2]);
    if (ratio(l, pl) >= 3) light++;
    if (ratio(l, pd) >= 3) dark++;
  }
  const s = { light: n ? light / n : 0, dark: n ? dark / n : 0 };
  return { ...s, best: s.dark > s.light ? 'dark' : 'light' };
}
/**
 * Re-reads every file of a build from disk and compares it with the recorded
 * metadata. Returns human-readable problems (missing file, wrong dimensions).
 */
export async function verifyImageBuild(b: ImageBuild, fileFor: (src: string) => string): Promise<string[]> {
  const out: string[] = [];
  const check = async (src: string, want: Dim, what: string) => {
    try {
      const m = await sharp(readFileSync(fileFor(src))).metadata();
      if (m.width !== want.width || m.height !== want.height) out.push(`${b.id}: ${what} ${src} mide ${m.width}×${m.height}, declarado ${want.width}×${want.height}`);
    } catch {
      out.push(`${b.id}: falta ${what} ${src}`);
    }
  };
  for (const v of b.variants) await check(v.src, v, `variante ${v.format}`);
  await check(b.fallback.src, b.fallback, 'fallback');
  await check(b.social.src, b.social, 'imagen social');
  if (b.social.width !== SOCIAL.width || b.social.height !== SOCIAL.height) out.push(`${b.id}: la imagen social no es ${SOCIAL.width}×${SOCIAL.height}`);
  for (const v of b.variants) {
    const expected = Math.round((b.original.height * v.width) / b.original.width);
    if (Math.abs(v.height - expected) > 1) out.push(`${b.id}: variante ${v.src} deformada (${v.width}×${v.height}, esperado alto ${expected})`);
  }
  return out;
}
