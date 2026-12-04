/**
 * Catalogue model. Pure functions only: the same code runs in Astro (build),
 * in scripts/validate.ts (Node) and in the unit tests.
 *
 *   Juego 1─n Edición web 1─n Destino
 */
import { dedupeKey, displayHost, normalizeUrl } from './url.ts';

export type HistoricPlatform = 'PS2' | 'PS3' | 'PC' | 'Otras';
export const HISTORIC_PLATFORMS: HistoricPlatform[] = ['PS2', 'PS3', 'PC', 'Otras'];
export type Genre =
  | 'action' | 'adventure' | 'fighting' | 'platformer' | 'puzzle' | 'racing'
  | 'rpg' | 'sandbox' | 'shooter' | 'sports' | 'stealth';
export const GENRES: Genre[] = ['action', 'adventure', 'fighting', 'platformer', 'puzzle', 'racing', 'rpg', 'sandbox', 'shooter', 'sports', 'stealth'];
export type Variant = 'original' | 'adaptation' | 'multiplayer' | 'demo' | 'unspecified';
export type Requirement = 'keyboard' | 'gamepad' | 'ownFiles' | 'account' | 'webgl';
/** Evidence ladder shown in the UI. Each level implies the previous one. */
export type Evidence = 'documented' | 'accessible' | 'playtested';
/** Operational state used to decide whether a destination may be launched. */
export type Health = 'ok' | 'unchecked' | 'review' | 'excluded';

// ---------- raw input shapes ----------
export interface RawDestination { url: string; source: string; edition: string; variant?: Variant; browserPlatform?: string; requirements?: Requirement[] }
export interface RawPs2Game { title: string; platform: string; destinations: RawDestination[]; editorialRank: number }
export interface RawOtherGame { title: string; platform: string; url: string; edition: string; source: string }
export interface RawCatalog { reviewDate: string; verification: string; games: RawPs2Game[]; otherPlatforms: RawOtherGame[] }
export interface RawExtraGame { rankReason?: string; reviewDate?: string; title: string; platforms: HistoricPlatform[]; platformSource: string; editorialRank: number; destinations: RawDestination[] }
export interface EditorialEntry { id: string; slug: string; genre: Genre; aliases: string[] }
export interface Editorial { reviewDate: string; rankReason: string; games: Record<string, EditorialEntry> }
export interface LinkStatus { url: string; checkedAt: string; outcome: string; httpStatus: number | null; finalUrl: string | null; title: string | null; detail: string }
export interface Playtest { url: string; date: string; browser: string; device: string; result: 'pass' | 'partial' | 'fail'; notes: string }

export interface Inputs {
  catalog: RawCatalog;
  extra: { games: RawExtraGame[] };
  editorial: Editorial;
  linkStatus: { results: Record<string, LinkStatus> };
  playtests: { tests: Playtest[] };
}

// ---------- output model ----------
export interface Destination {
  id: string;
  editionId: string;
  provider: string;
  url: string;
  host: string;
  source: string;
  evidence: Evidence;
  health: Health;
  technicalCheck: { date: string; outcome: string; detail: string } | null;
  playtest: Playtest | null;
}
export interface Edition {
  id: string;
  gameId: string;
  /** Label as documented in the source data ("" when the source does not say). */
  label: string;
  variant: Variant;
  /** Platform of the build that actually runs in the browser, when known. */
  browserPlatform: string | null;
  requirements: Requirement[];
  testedDevices: string[];
  destinations: Destination[];
}
export interface Game {
  id: string;
  slug: string;
  title: string;
  aliases: string[];
  genre: Genre;
  /** Platforms on which the title was originally released (historic). */
  platforms: HistoricPlatform[];
  platformSource: string;
  editorialRank: number;
  rankReason: string;
  reviewDate: string;
  inventory: 'ps2' | 'other';
  editions: Edition[];
  /** Destination opened by cover, title and «Abrir juego». */
  primary: Destination | null;
  /** Other launchable destinations, best first. */
  alternatives: Destination[];
}

const HEALTH_FROM_OUTCOME: Record<string, Health> = {
  ok: 'ok',
  blocked: 'review',
  'server-error': 'review',
  unreachable: 'review',
  gone: 'excluded',
  parked: 'excluded',
  'generic-redirect': 'excluded',
};

const KNOWN_BUILD_PLATFORMS = ['PS2', 'PSP', 'PC', 'Xbox 360', 'PS3', 'GameCube', 'Wii'];

/** Interprets the free-text `edition` field of catalogo-ps2.json. */
export function interpretEdition(label: string, historic: HistoricPlatform[]): { variant: Variant; browserPlatform: string | null; requirements: Requirement[] } {
  const l = label.trim();
  const requirements: Requirement[] = [];
  if (/cuenta|account/i.test(l)) requirements.push('account');
  if (/archivos originales|own files|steam/i.test(l)) requirements.push('ownFiles');
  if (/^SA-MP/i.test(l)) return { variant: 'multiplayer', browserPlatform: 'PC', requirements };
  if (/^MWO$/i.test(l)) return { variant: 'multiplayer', browserPlatform: 'PC', requirements };
  if (/multijugador|multiplayer/i.test(l)) return { variant: 'multiplayer', browserPlatform: null, requirements };
  if (/demo/i.test(l)) return { variant: 'demo', browserPlatform: null, requirements };
  const build = KNOWN_BUILD_PLATFORMS.find((p) => l === p || l.startsWith(`${p} `) || l.startsWith(`${p} ·`));
  if (build) {
    const variant: Variant = historic.includes(build as HistoricPlatform) ? 'original' : 'adaptation';
    return { variant, browserPlatform: build, requirements };
  }
  return { variant: 'unspecified', browserPlatform: null, requirements };
}

export function parseHistoricPlatforms(raw: string): HistoricPlatform[] {
  const parts = raw.split(/[\/,]/).map((p) => p.trim().toUpperCase());
  // Keep the order documented in the source ("PC / PS3").
  const out = parts.flatMap((part) => HISTORIC_PLATFORMS.filter((p) => p.toUpperCase() === part));
  return out.length ? out : ['Otras'];
}

function evidenceOf(health: Health, playtest: Playtest | null): Evidence {
  if (playtest?.result === 'pass') return 'playtested';
  if (health === 'ok') return 'accessible';
  return 'documented';
}

const TIER: Record<string, number> = { playtested: 0, ok: 1, unchecked: 2, review: 3 };
function tierOf(d: Destination) {
  return d.evidence === 'playtested' ? TIER.playtested : TIER[d.health];
}

interface PendingGame {
  rankReason?: string;
  reviewDate?: string;
  title: string;
  platforms: HistoricPlatform[];
  platformSource: string;
  editorialRank: number;
  inventory: Game['inventory'];
  destinations: RawDestination[];
}

export function buildCatalog(inputs: Inputs): Game[] {
  const { catalog, extra, editorial, linkStatus, playtests } = inputs;
  const pending: PendingGame[] = [
    ...catalog.games.map((g) => ({
      title: g.title,
      platforms: parseHistoricPlatforms(g.platform),
      platformSource: 'catalogo-ps2.json',
      editorialRank: g.editorialRank,
      inventory: 'ps2' as const,
      destinations: g.destinations,
    })),
    ...catalog.otherPlatforms.map((g, i) => ({
      title: g.title,
      platforms: parseHistoricPlatforms(g.platform),
      platformSource: 'catalogo-ps2.json',
      editorialRank: catalog.games.length + 1 + i,
      inventory: 'other' as const,
      destinations: [{ url: g.url, source: g.source, edition: g.edition }],
    })),
    ...extra.games.map((g) => ({
      rankReason: g.rankReason,
      reviewDate: g.reviewDate,
      title: g.title,
      platforms: g.platforms,
      platformSource: g.platformSource,
      editorialRank: g.editorialRank,
      inventory: 'other' as const,
      destinations: g.destinations,
    })),
  ];

  const latestPlaytest = new Map<string, Playtest>();
  for (const t of [...playtests.tests].sort((a, b) => a.date.localeCompare(b.date))) latestPlaytest.set(normalizeUrl(t.url), t);

  const games = pending.map((p): Game => {
    const meta = editorial.games[p.title];
    if (!meta) throw new Error(`Falta metadato editorial para «${p.title}»`);
    const editionsByLabel = new Map<string, Edition>();
    for (const raw of p.destinations) {
      const url = normalizeUrl(raw.url);
      const label = raw.edition.trim();
      let edition = editionsByLabel.get(label);
      if (!edition) {
        const interp = interpretEdition(label, p.platforms);
        edition = {
          id: `${meta.id}-e${editionsByLabel.size + 1}`,
          gameId: meta.id,
          label,
          variant: raw.variant ?? interp.variant,
          browserPlatform: raw.browserPlatform ?? interp.browserPlatform,
          requirements: [...new Set([...(raw.requirements ?? []), ...interp.requirements])],
          testedDevices: [],
          destinations: [],
        };
        editionsByLabel.set(label, edition);
      }
      const status = linkStatus.results[url];
      const playtest = latestPlaytest.get(url) ?? null;
      let health: Health = status ? HEALTH_FROM_OUTCOME[status.outcome] ?? 'review' : 'unchecked';
      if (playtest?.result === 'fail' && health === 'ok') health = 'review';
      const host = displayHost(url);
      edition.destinations.push({
        id: `${edition.id}-d${edition.destinations.length + 1}`,
        editionId: edition.id,
        provider: host,
        url,
        host,
        source: raw.source,
        evidence: evidenceOf(health, playtest),
        health,
        technicalCheck: status ? { date: status.checkedAt, outcome: status.outcome, detail: status.detail } : null,
        playtest,
      });
      if (playtest?.result === 'pass' && !edition.testedDevices.includes(playtest.device)) edition.testedDevices.push(playtest.device);
    }
    const editions = [...editionsByLabel.values()];
    const launchable = editions
      .flatMap((e) => e.destinations)
      .map((d, order) => ({ d, order }))
      .filter(({ d }) => d.health !== 'excluded')
      .sort((a, b) => tierOf(a.d) - tierOf(b.d) || a.order - b.order)
      .map(({ d }) => d);
    return {
      id: meta.id,
      slug: meta.slug,
      title: p.title,
      aliases: meta.aliases,
      genre: meta.genre,
      platforms: p.platforms,
      platformSource: p.platformSource,
      editorialRank: p.editorialRank,
      rankReason: p.rankReason ?? (p.inventory === 'ps2' ? editorial.rankReason : 'Inventario secundario: se ordena tras el inventario principal PS2 importado.'),
      reviewDate: p.reviewDate ?? catalog.reviewDate,
      inventory: p.inventory,
      editions,
      primary: launchable[0] ?? null,
      alternatives: launchable.slice(1),
    };
  });

  return sortEditorial(games);
}

export function sortEditorial<T extends { editorialRank: number; title: string; id: string }>(games: T[]): T[] {
  return [...games].sort((a, b) => a.editorialRank - b.editorialRank || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

export function allDestinations(game: Game): Destination[] {
  return game.editions.flatMap((e) => e.destinations);
}

export function editionOf(game: Game, d: Destination): Edition {
  return game.editions.find((e) => e.id === d.editionId)!;
}

// ---------- validation ----------
export interface ValidationIssue { level: 'error' | 'warning'; message: string }

export function validateCatalog(inputs: Inputs, games: Game[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const err = (message: string) => issues.push({ level: 'error', message });
  const warn = (message: string) => issues.push({ level: 'warning', message });

  const titleKeys = new Map<string, string>();
  const slugs = new Set<string>();
  const ids = new Set<string>();
  const urlOwner = new Map<string, string>();
  const ranks = new Map<number, string>();

  for (const raw of inputs.catalog.games) {
    if (!raw.title?.trim()) err('Juego sin título en catalogo-ps2.json');
    if (raw.title !== raw.title.trim()) err(`Título con espacios sobrantes: «${raw.title}»`);
    if (!Number.isInteger(raw.editorialRank) || raw.editorialRank < 1) err(`Prioridad editorial inválida en «${raw.title}»`);
    if (!raw.destinations?.length) err(`«${raw.title}» no tiene destinos`);
    for (const d of raw.destinations ?? []) {
      try { normalizeUrl(d.url); } catch (e) { err(`«${raw.title}»: ${(e as Error).message}`); }
      try { new URL(d.source); } catch { err(`«${raw.title}»: fuente inválida ${d.source}`); }
    }
  }

  for (const g of games) {
    const key = g.title.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
    if (titleKeys.has(key)) err(`Título duplicado: «${g.title}» y «${titleKeys.get(key)}»`);
    titleKeys.set(key, g.title);
    if (slugs.has(g.slug)) err(`Slug duplicado: ${g.slug}`);
    slugs.add(g.slug);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(g.slug)) err(`Slug no válido: ${g.slug}`);
    if (ids.has(g.id)) err(`ID duplicado: ${g.id}`);
    ids.add(g.id);
    if (g.inventory === 'ps2') {
      if (ranks.has(g.editorialRank)) err(`Prioridad editorial repetida ${g.editorialRank}: «${g.title}» y «${ranks.get(g.editorialRank)}»`);
      ranks.set(g.editorialRank, g.title);
    }
    if (!GENRES.includes(g.genre)) err(`Género desconocido en «${g.title}»: ${g.genre}`);
    for (const d of allDestinations(g)) {
      const k = dedupeKey(d.url);
      if (urlOwner.has(k)) err(`Destino duplicado ${d.url} en «${g.title}» y «${urlOwner.get(k)}»`);
      urlOwner.set(k, g.title);
      if (d.health === 'unchecked') warn(`Sin comprobación técnica: ${d.url} («${g.title}»). Ejecuta npm run check:links`);
      if (d.health === 'excluded') warn(`Destino excluido de lanzamiento (${d.technicalCheck?.detail}): ${d.url} («${g.title}»)`);
      if (d.health === 'review') warn(`Destino en revisión (${d.technicalCheck?.detail}): ${d.url} («${g.title}»)`);
    }
    if (!g.primary) warn(`«${g.title}» no tiene ningún destino lanzable; se mostrará su estado`);
  }

  const known = new Set(games.map((g) => g.title));
  for (const t of Object.keys(inputs.editorial.games)) if (!known.has(t)) warn(`Metadato editorial sin juego: «${t}»`);
  const allUrls = new Set(games.flatMap((g) => allDestinations(g).map((d) => d.url)));
  for (const t of inputs.playtests.tests) {
    if (!allUrls.has(normalizeUrl(t.url))) err(`Prueba de partida para una URL que no está en el catálogo: ${t.url}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t.date) || !t.browser || !t.device) err(`Prueba de partida incompleta (fecha, navegador y dispositivo): ${t.url}`);
  }
  return issues;
}
