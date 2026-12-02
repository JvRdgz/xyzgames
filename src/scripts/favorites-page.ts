/** Favourites page: renders saved IDs with the same card component as the catalogue. */
import { cardsHtml } from '../lib/card-html.ts';
import type { CardStrings, CardView } from '../lib/view.ts';
import { FAVORITES_KEY, RECENT_KEY, getStorage, pruneIds, readIds, writeIds, syncFavButtons } from './personal.ts';

interface Config { locale: string; strings: CardStrings; indexUrl: string; text: { empty: string; recentEmpty: string; blocked: string; pruned: string } }

export async function initFavoritesPage() {
  const cfg: Config = JSON.parse(document.getElementById('personal-config')!.textContent!);
  const $ = (id: string) => document.getElementById(id)!;
  const status = $('personal-status');
  const s = getStorage();
  if (!s) {
    status.textContent = cfg.text.blocked;
    status.hidden = false;
  }
  let index: CardView[] = [];
  try {
    index = await fetch(cfg.indexUrl).then((r) => r.json());
  } catch { /* offline: lists read as empty */ }
  const byId = new Map(index.map((c) => [c.id, c]));
  const known = new Set(byId.keys());
  if (s && index.length) {
    const removed = [...pruneIds(s, FAVORITES_KEY, known), ...pruneIds(s, RECENT_KEY, known)];
    if (removed.length) {
      status.textContent = cfg.text.pruned;
      status.hidden = false;
    }
  }
  const render = (key: string, grid: string, empty: string, clear: string, emptyText: string) => {
    const cards = readIds(s, key).map((id) => byId.get(id)).filter((c): c is CardView => !!c);
    $(grid).innerHTML = cardsHtml(cards, cfg.strings);
    $(empty).textContent = emptyText;
    $(empty).hidden = cards.length > 0;
    $(clear).hidden = cards.length === 0;
  };
  const renderAll = () => {
    render(FAVORITES_KEY, 'fav-grid', 'fav-empty', 'fav-clear', cfg.text.empty);
    render(RECENT_KEY, 'recent-grid', 'recent-empty', 'recent-clear', cfg.text.recentEmpty);
    syncFavButtons(s);
  };
  renderAll();
  $('fav-clear').addEventListener('click', () => {
    writeIds(s, FAVORITES_KEY, []);
    renderAll();
    $('fav-h').focus?.();
  });
  $('recent-clear').addEventListener('click', () => {
    writeIds(s, RECENT_KEY, []);
    renderAll();
  });
  // Un-favouriting from this page removes the card; opening a game updates «recent».
  document.addEventListener('xyz:favorites', renderAll);
  window.addEventListener('focus', renderAll);
}
