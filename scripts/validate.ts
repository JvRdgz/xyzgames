/** Build-time data validation. Exits with code 1 on errors; warnings never block. */
import { readFileSync } from 'node:fs';
import { buildCatalog, validateCatalog, allDestinations, type Inputs } from '../src/lib/catalog.ts';
import { translationIssues } from '../src/i18n/ui.ts';

const read = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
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
const errors = issues.filter((i) => i.level === 'error');
const warnings = issues.filter((i) => i.level === 'warning');
for (const w of warnings) console.warn(`⚠ ${w.message}`);
for (const e of errors) console.error(`✖ ${e.message}`);

const ps2 = games.filter((g) => g.inventory === 'ps2');
const dests = (gs: typeof games) => gs.reduce((n, g) => n + allDestinations(g).length, 0);
const evidence: Record<string, number> = {};
for (const d of games.flatMap(allDestinations)) evidence[d.evidence] = (evidence[d.evidence] ?? 0) + 1;
console.log(`Juegos: ${games.length} (PS2: ${ps2.length}, otras plataformas: ${games.length - ps2.length})`);
console.log(`Destinos: ${dests(games)} (PS2: ${dests(ps2)}, otras plataformas: ${dests(games) - dests(ps2)})`);
console.log(`Evidencia por destino:`, evidence);
console.log(`Juegos sin destino lanzable: ${games.filter((g) => !g.primary).length}`);
if (errors.length) {
  console.error(`\n${errors.length} errores de validación.`);
  process.exit(1);
}
console.log(`\n✔ Validación correcta (${warnings.length} avisos).`);
