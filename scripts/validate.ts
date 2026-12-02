/** Build-time data validation. Exits with code 1 on errors; warnings never block. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { buildCatalog, validateCatalog, allDestinations, type Inputs } from '../src/lib/catalog.ts';
import { translationIssues, type Locale } from '../src/i18n/ui.ts';
import { parseFrontmatter, validateFicha, validateGuide, type FichaMeta, type GuideMeta } from '../src/lib/editorial-schema.ts';
import { validateImageManifest, imageCoverage, type ImageManifest } from '../src/lib/image-manifest.ts';
import sharp from 'sharp';
import { validateChangelog, latestNewsDate, type Changelog } from '../src/lib/news.ts';
import { buildRoutes } from '../src/lib/routes.ts';
import { resolveAdsConfig } from '../src/config/ads.ts';
import { adsTxtIssues } from '../src/lib/ads-txt.ts';

const root = new URL('../', import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const inputs: Inputs = {
  catalog: read('catalogo-ps2.json'),
  extra: read('src/data/other-platforms.json'),
  editorial: read('src/data/editorial.json'),
  linkStatus: read('src/data/link-status.json'),
  playtests: read('src/data/playtests.json'),
};

let games;
try {
  games = buildCatalog(inputs);
} catch (e) {
  console.error(`✖ ${(e as Error).message}`);
  process.exit(1);
}
const issues = [...validateCatalog(inputs, games), ...translationIssues().map((message) => ({ level: 'error' as const, message }))];
const err = (message: string) => issues.push({ level: 'error', message });
const warn = (message: string) => issues.push({ level: 'warning', message });

// ---------- editorial content ----------
function readContent<T>(dir: string) {
  const base = new URL(`src/content/${dir}/`, root);
  if (!existsSync(base)) return [];
  return readdirSync(base).flatMap((locale) =>
    readdirSync(new URL(`${locale}/`, base))
      .filter((f) => f.endsWith('.md'))
      .map((f) => {
        const text = readFileSync(new URL(`${locale}/${f}`, base), 'utf8');
        try {
          return { locale: locale as Locale, slug: f.replace(/\.md$/, ''), ...parseFrontmatter<T>(text) };
        } catch (e) {
          err(`${dir}/${locale}/${f}: frontmatter inválido (${(e as Error).message})`);
          return null;
        }
      })
      .filter((x) => x !== null),
  );
}
const fichas = readContent<FichaMeta>('fichas');
const guides = readContent<GuideMeta>('guias');
const changelog: Changelog = read('src/data/changelog.json');
const routes = buildRoutes({
  games,
  pageSize: 24,
  catalogReviewDate: inputs.catalog.reviewDate,
  fichas: fichas.map((f) => ({ locale: f.locale, gameId: f.data.gameId, reviewedAt: f.data.reviewedAt })),
  guides: guides.map((g) => ({ locale: g.locale, slug: g.slug, reviewedAt: g.data.reviewedAt })),
  latestNewsDate: latestNewsDate(changelog),
});
const ctx = { gamesById: new Map(games.map((g) => [g.id, g])), knownPaths: new Set(routes.map((r) => r.path)) };
for (const f of fichas) {
  const r = validateFicha(f.data, f.body, f, ctx);
  r.errors.forEach(err);
  r.warnings.forEach(warn);
}
for (const g of guides) validateGuide(g.data, g.body, g, ctx).forEach(err);

// ---------- news, images ----------
validateChangelog(changelog, new Set(games.map((g) => g.id)), new Set(guides.map((g) => g.slug)), new Set(fichas.map((f) => f.data.gameId))).forEach(err);
const images: ImageManifest = read('src/data/images.json');
validateImageManifest(images, games, (p) => existsSync(new URL(p, root))).forEach(err);
for (const [id, rec] of Object.entries(images.images)) {
  if (rec.status !== 'integrated' || !existsSync(new URL(rec.file, root))) continue;
  const m = await sharp(readFileSync(new URL(rec.file, root))).metadata();
  if (m.width !== rec.width || m.height !== rec.height) err(`imágenes ${id}: ${rec.file} mide ${m.width}×${m.height}, el manifiesto dice ${rec.width}×${rec.height}`);
}
const research = existsSync(new URL('src/data/image-research.json', root)) ? read('src/data/image-research.json').results : {};
for (const [id, rec] of Object.entries(images.images)) if (rec.status === 'pending' && !research[id]) warn(`imágenes ${id}: pendiente sin registro de investigación`);


// Advertising: central config and ads.txt (format: support.google.com/adsense/answer/12171612).
const ads = resolveAdsConfig(process.env);
for (const w of ads.warnings) warn(`publicidad: ${w}`);
const adsTxtPath = new URL('../public/ads.txt', import.meta.url);
if (!existsSync(adsTxtPath)) err('public/ads.txt no existe');
else for (const issue of adsTxtIssues(readFileSync(adsTxtPath, 'utf8'))) err(`ads.txt: ${issue}`);
const errors = issues.filter((i) => i.level === 'error');
const warnings = issues.filter((i) => i.level === 'warning');
for (const w of warnings) console.warn(`⚠ ${w.message}`);
for (const e of errors) console.error(`✖ ${e.message}`);

const ps2 = games.filter((g) => g.inventory === 'ps2');
const dests = (gs: typeof games) => gs.reduce((n, g) => n + allDestinations(g).length, 0);
const evidence: Record<string, number> = {};
for (const d of games.flatMap(allDestinations)) evidence[d.evidence] = (evidence[d.evidence] ?? 0) + 1;
const cov = imageCoverage(images, games.map((g) => g.id));
console.log(`Juegos: ${games.length} (PS2: ${ps2.length}, otras plataformas: ${games.length - ps2.length})`);
console.log(`Destinos: ${dests(games)} (PS2: ${dests(ps2)}, otras plataformas: ${dests(games) - dests(ps2)})`);
console.log(`Evidencia por destino:`, evidence);
console.log(`Juegos sin destino lanzable: ${games.filter((g) => !g.primary).length}`);
console.log(`Fichas ampliadas: ${fichas.length} · Guías: ${guides.length} · Rutas indexables: ${routes.length}`);
console.log(`Imágenes: ${cov.integrated.length}/${games.length} integradas (primeras 24: ${cov.firstPageIntegrated}/24; portadas ${cov.covers.length}, capturas ${cov.screenshots.length}, logotipos ${cov.logos.length}); ${cov.pending.length} pendientes`);
console.log(`Publicidad: modo ${ads.mode} → cargador ${ads.enabled ? "habilitado en fichas ampliadas y guías, solo en xyzgamesonline.com" : "desactivado (interruptor de emergencia)"}`);
if (errors.length) {
  console.error(`\n${errors.length} errores de validación.`);
  process.exit(1);
}
console.log(`\n✔ Validación correcta (${warnings.length} avisos).`);
