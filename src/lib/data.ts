/** Loads the Git-tracked data files through Vite and builds the catalogue once per build. */
import catalog from '../../catalogo-ps2.json';
import extra from '../data/other-platforms.json';
import editorial from '../data/editorial.json';
import linkStatus from '../data/link-status.json';
import playtests from '../data/playtests.json';
import changelogJson from '../data/changelog.json';
import { buildCatalog, type Game, type Inputs } from './catalog.ts';
import { buildRoutes, alternatesFor } from './routes.ts';
import { fichas, guides } from './editorial.ts';
import { latestNewsDate, type Changelog } from './news.ts';
import { imageAssetsFor } from './images.ts';
import { cardView } from './view.ts';
import type { Locale } from '../i18n/ui.ts';

export const inputs = { catalog, extra, editorial, linkStatus, playtests } as unknown as Inputs;
export const games = buildCatalog(inputs);
export const gamesById = new Map(games.map((g) => [g.id, g]));
export const reviewDate = catalog.reviewDate;
export const PAGE_SIZE = 24;
export const changelog = changelogJson as unknown as Changelog;

export const routes = buildRoutes({
  games,
  pageSize: PAGE_SIZE,
  catalogReviewDate: catalog.reviewDate,
  fichas: fichas.map((f) => ({ locale: f.locale, gameId: f.meta.gameId, reviewedAt: f.meta.reviewedAt })),
  guides: guides.map((g) => ({ locale: g.locale, slug: g.slug, reviewedAt: g.meta.reviewedAt })),
  latestNewsDate: latestNewsDate(changelog),
});
export const alternates = (key: string) => alternatesFor(routes, key);

export const imageAssets = imageAssetsFor(games);
/** Card view with the build-time image (if any). Used by SSR pages and the JSON index. */
export const view = (locale: Locale, game: Game) => cardView(locale, game, imageAssets.get(game.id));
