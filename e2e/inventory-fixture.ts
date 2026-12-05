import { readFileSync } from 'node:fs';
import { buildCatalog, type Inputs } from '../src/lib/catalog.ts';
import { filterAndRank } from '../src/lib/search.ts';
export { countLabel } from '../src/i18n/ui.ts';
const read = (file: string) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
export const inventoryGames = buildCatalog({ catalog: read('catalogo-ps2.json'), extra: read('src/data/other-platforms.json'), editorial: read('src/data/editorial.json'), linkStatus: read('src/data/link-status.json'), playtests: read('src/data/playtests.json') } as Inputs);
export const GAME_COUNT = inventoryGames.length;
export const PS2_COUNT = inventoryGames.filter((g) => g.platforms.includes('PS2')).length;
export const NFS_PS2_COUNT = filterAndRank(inventoryGames.map((g) => ({ ...g, rank: g.editorialRank })), { q: 'need for speed', platform: 'PS2', genre: '' }).length;
export const FIGHTING_COUNT = inventoryGames.filter((g) => g.genre === 'fighting').length;
export const RACING_COUNT = inventoryGames.filter((g) => g.genre === 'racing').length;
export const NEWS_COUNT = read('src/data/changelog.json').entries.length + 1; // Initial-catalogue notice is also a list item.
export const LAST_PAGE = Math.ceil(GAME_COUNT / 24);
