/** Loads the Git-tracked data files through Vite and builds the catalogue once per build. */
import catalog from '../../catalogo-ps2.json';
import extra from '../data/other-platforms.json';
import editorial from '../data/editorial.json';
import linkStatus from '../data/link-status.json';
import playtests from '../data/playtests.json';
import { buildCatalog, type Inputs } from './catalog.ts';

export const inputs = { catalog, extra, editorial, linkStatus, playtests } as unknown as Inputs;
export const games = buildCatalog(inputs);
export const reviewDate = catalog.reviewDate;
export const PAGE_SIZE = 24;
