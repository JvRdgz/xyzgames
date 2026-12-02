/**
 * Image manifest (src/data/images.json): one record per stable game ID.
 * Pure validation shared by scripts/validate.ts and the tests. An image is only
 * rendered when its record is "integrated" with documented provenance.
 *
 * kind:
 *   cover      — box art. historicCover=true when it is the box of the original
 *                platform and not of the web version that opens.
 *   screenshot — in-game capture of the edition named in `represents`.
 *   logo       — the game's own title logo. Never presented as a cover.
 */

export type ImageKind = 'cover' | 'screenshot' | 'logo';

export interface IntegratedImage {
  status: 'integrated';
  title: string;
  /** Local authorised source, under src/assets/games/. */
  file: string;
  kind: ImageKind;
  /** Exact game/edition represented, in Spanish (editorial record). */
  represents: string;
  historicCover: boolean;
  /** Page documenting the file and its conditions. */
  source: string;
  /** Direct URL the file was downloaded from (only used by the fetch script, never at build or visit time). */
  downloadUrl: string;
  /** Rights holder / trademark owner. */
  holder: string;
  /** Who made this particular file (e.g. the vectoriser), as credited by the source. */
  author: string;
  license: string;
  licenseUrl: string;
  /** Remaining restrictions (e.g. trademark), shown in credits. */
  restrictions: string;
  /** Dimensions of the local source file. */
  width: number;
  height: number;
  obtainedAt: string;
  fit: 'contain' | 'cover';
  /** Logos: panel colour that keeps the ink readable. */
  panel?: 'light' | 'dark';
}
export interface PendingImage { status: 'pending'; title: string; reason: string; detail?: string }
export type ImageRecord = IntegratedImage | PendingImage;
export interface ImageManifest { checkedAt: string; reasons: Record<string, string>; images: Record<string, ImageRecord> }

const REQUIRED = ['file', 'represents', 'source', 'downloadUrl', 'holder', 'license', 'licenseUrl', 'restrictions', 'obtainedAt'] as const;

export function validateImageManifest(m: ImageManifest, games: { id: string; title: string }[], fileExists: (p: string) => boolean): string[] {
  const out: string[] = [];
  const ids = new Set(games.map((g) => g.id));
  for (const g of games) if (!m.images[g.id]) out.push(`imágenes: falta registro para ${g.id} («${g.title}»)`);
  for (const [id, r] of Object.entries(m.images)) {
    const w = `imágenes ${id}`;
    if (!ids.has(id)) out.push(`${w}: ID que no está en el catálogo`);
    if (r.status === 'pending') {
      if (!m.reasons[r.reason]) out.push(`${w}: motivo desconocido ${r.reason}`);
      continue;
    }
    if (r.status !== 'integrated') {
      out.push(`${w}: estado desconocido`);
      continue;
    }
    for (const k of REQUIRED) if (!String(r[k] ?? '').trim()) out.push(`${w}: falta ${k}`);
    // author may be empty when Commons states none (shown only when present); it must still be recorded.
    if (typeof r.author !== 'string') out.push(`${w}: falta author (cadena vacía si Commons no lo indica)`);
    if (!/^src\/assets\/games\/[a-z0-9-]+\.(jpe?g|png|webp)$/.test(r.file ?? '')) out.push(`${w}: el archivo debe estar en src/assets/games/`);
    else if (!fileExists(r.file)) out.push(`${w}: no existe ${r.file}`);
    if (!['cover', 'screenshot', 'logo'].includes(r.kind)) out.push(`${w}: kind inválido`);
    if (r.kind === 'logo' && r.historicCover) out.push(`${w}: un logotipo no es una portada`);
    if (r.kind === 'logo' && !['light', 'dark'].includes(r.panel ?? '')) out.push(`${w}: un logotipo necesita panel light|dark`);
    if (!['contain', 'cover'].includes(r.fit)) out.push(`${w}: fit inválido`);
    if (!(r.width > 0 && r.height > 0)) out.push(`${w}: dimensiones inválidas`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.obtainedAt ?? '')) out.push(`${w}: obtainedAt inválido`);
    for (const k of ['source', 'licenseUrl', 'downloadUrl'] as const) {
      try {
        if (new URL(r[k]).protocol !== 'https:') out.push(`${w}: ${k} no HTTPS`);
      } catch {
        out.push(`${w}: ${k} inválida`);
      }
    }
  }
  return out;
}

export function imageCoverage(m: ImageManifest, order?: string[]) {
  const recs = Object.entries(m.images);
  const integrated = recs.filter(([, r]) => r.status === 'integrated') as [string, IntegratedImage][];
  const byKind = (k: ImageKind) => integrated.filter(([, r]) => r.kind === k).map(([id]) => id);
  const firstPage = order ? new Set(order.slice(0, 24)) : null;
  return {
    integrated: integrated.map(([id]) => id),
    covers: byKind('cover'),
    screenshots: byKind('screenshot'),
    logos: byKind('logo'),
    firstPageIntegrated: firstPage ? integrated.filter(([id]) => firstPage.has(id)).length : null,
    pending: recs.filter(([, r]) => r.status === 'pending').map(([id, r]) => ({ id, reason: (r as PendingImage).reason })),
  };
}
