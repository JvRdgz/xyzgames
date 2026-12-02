/**
 * Personal, browser-only features: favourites and «recently opened».
 * Stored by stable game ID in localStorage (shared by every locale, so they
 * survive language changes). Blocked or corrupt storage never breaks a page:
 * the favourite buttons simply stay hidden and lists read as empty.
 * Recording a launch never prevents the navigation (capture listener, no
 * preventDefault); we only know a link was opened, not any progress inside it.
 */
export const FAVORITES_KEY = 'xyz-favorites';
export const RECENT_KEY = 'xyz-recent';
export const MAX_RECENT = 12;
const ID = /^[a-z0-9-]{1,40}$/;

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export function getStorage(): KV | null {
  try {
    const s = window.localStorage;
    const probe = '__xyz_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export function readIds(s: KV | null, key: string): string[] {
  if (!s) return [];
  try {
    const v: unknown = JSON.parse(s.getItem(key) ?? '[]');
    return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && ID.test(x)))] : [];
  } catch {
    return [];
  }
}

export function writeIds(s: KV | null, key: string, ids: string[]): boolean {
  if (!s) return false;
  try {
    if (ids.length) s.setItem(key, JSON.stringify(ids));
    else s.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function toggleFavorite(s: KV | null, id: string): boolean {
  const favs = readIds(s, FAVORITES_KEY);
  const on = !favs.includes(id);
  writeIds(s, FAVORITES_KEY, on ? [id, ...favs] : favs.filter((x) => x !== id));
  return on;
}

export function recordRecent(s: KV | null, id: string): string[] {
  if (!ID.test(id)) return readIds(s, RECENT_KEY);
  const list = [id, ...readIds(s, RECENT_KEY).filter((x) => x !== id)].slice(0, MAX_RECENT);
  writeIds(s, RECENT_KEY, list);
  return list;
}

/** Drops IDs that are no longer in the catalogue. Returns the IDs removed. */
export function pruneIds(s: KV | null, key: string, known: Set<string>): string[] {
  const ids = readIds(s, key);
  const removed = ids.filter((id) => !known.has(id));
  if (removed.length) writeIds(s, key, ids.filter((id) => known.has(id)));
  return removed;
}

export function syncFavButtons(s: KV | null, root: ParentNode = document) {
  if (!s) return;
  const favs = new Set(readIds(s, FAVORITES_KEY));
  root.querySelectorAll<HTMLButtonElement>('button[data-fav]').forEach((b) => {
    b.hidden = false;
    b.setAttribute('aria-pressed', String(favs.has(b.dataset.fav!)));
  });
}

export function initPersonal() {
  const s = getStorage();
  if (!s) return;
  syncFavButtons(s);
  document.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button[data-fav]');
    if (!b) return;
    toggleFavorite(s, b.dataset.fav!);
    syncFavButtons(s);
    document.dispatchEvent(new CustomEvent('xyz:favorites'));
  });
  const onLaunch = (e: MouseEvent) => {
    if (e.type === 'auxclick' && e.button !== 1) return;
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-launch]');
    const id = a?.closest<HTMLElement>('[data-id]')?.dataset.id;
    if (id) recordRecent(s, id);
  };
  document.addEventListener('click', onLaunch, true);
  document.addEventListener('auxclick', onLaunch, true);
  document.addEventListener('xyz:rendered', () => syncFavButtons(s));
  window.addEventListener('storage', (e) => {
    if (e.key === FAVORITES_KEY) syncFavButtons(s);
  });
}
