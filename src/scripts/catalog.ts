/**
 * Catalogue enhancement: search and filters kept in the URL (?q, plataforma,
 * genero, pagina). Game links are plain HTML anchors (target=_blank), so this
 * tab never navigates away when a game opens and its state stays intact.
 *
 * Navigation state — one interpretation, explicit precedence:
 *   1. Filters come from ?q, ?plataforma, ?genero (unknown values are dropped).
 *   2. Page comes from ?pagina when it is a positive integer, otherwise from the
 *      static path /{locale}/pagina/{n}/, otherwise 1. It is clamped to the
 *      pages that exist for the current results.
 *   3. Without filters the canonical location is the static page
 *      (/{locale}/ or /{locale}/pagina/{n}/): pagination is plain navigation and
 *      each page loads its own HTML, metadata and editorial blocks. Legacy
 *      ?pagina=n URLs are normalised once with location.replace (no loop: the
 *      target has no parameters).
 *   4. With filters the state lives at /{locale}/?… and is rendered here from
 *      the compact JSON index; the page's CollectionPage/ItemList JSON-LD and
 *      the home-only blocks are withdrawn because they no longer describe what
 *      is shown, and restored when the static page content is shown again.
 */
import { filterAndRank, paginate } from '../lib/search.ts';
import { cardsHtml, countText, esc, paginationHtml } from '../lib/card-html.ts';
import type { CardStrings, CardView } from '../lib/view.ts';

interface Config { locale: string; strings: CardStrings; pageSize: number; indexUrl: string; total: number; ssrPage: number }
export interface State { q: string; platform: string; genre: string; page: number }

export const LAST_CATALOG_KEY = 'xyz-last-catalog';
const SCROLL_KEY = 'xyz-scroll:';

export function pageFromPath(pathname: string): number | null {
  const m = pathname.match(/^\/[a-z]{2}\/pagina\/(\d+)\/?$/);
  return m ? Number(m[1]) : null;
}

export function readState(url: URL): State {
  const p = url.searchParams;
  const qp = Number(p.get('pagina'));
  const page = Number.isInteger(qp) && qp >= 1 ? qp : pageFromPath(url.pathname) ?? 1;
  return { q: p.get('q') ?? '', platform: p.get('plataforma') ?? '', genre: p.get('genero') ?? '', page };
}

export const isFiltered = (s: State) => !!(s.q.trim() || s.platform || s.genre);

export function stateToSearch(s: State): string {
  const p = new URLSearchParams();
  if (s.q.trim()) p.set('q', s.q);
  if (s.platform) p.set('plataforma', s.platform);
  if (s.genre) p.set('genero', s.genre);
  if (s.page > 1) p.set('pagina', String(s.page));
  const str = p.toString();
  return str ? `?${str}` : '';
}

/** Canonical location of a state: static page without filters, base path + query with filters. */
export function stateUrl(locale: string, s: State): string {
  if (!isFiltered(s)) return s.page > 1 ? `/${locale}/pagina/${s.page}/` : `/${locale}/`;
  return `/${locale}/${stateToSearch(s)}`;
}

/** Drops unknown filter values and clamps the page to [1, pages]. */
export function sanitizeState(s: State, allowed: { platforms: string[]; genres: string[] }, pages: number): State {
  return {
    q: s.q.trim() ? s.q : '',
    platform: allowed.platforms.includes(s.platform) ? s.platform : '',
    genre: allowed.genres.includes(s.genre) ? s.genre : '',
    page: Math.min(Math.max(1, s.page), Math.max(1, pages)),
  };
}

export function initCatalog() {
  const cfgEl = document.getElementById('catalog-config');
  if (!cfgEl) return;
  const cfg: Config = JSON.parse(cfgEl.textContent!);
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const form = $<HTMLFormElement>('filters');
  const q = $<HTMLInputElement>('q');
  const platform = $<HTMLSelectElement>('plataforma');
  const genre = $<HTMLSelectElement>('genero');
  const grid = $('grid');
  const pager = $('pager');
  const count = $('count');
  const clear = $<HTMLButtonElement>('clear');
  const empty = $('empty');
  const emptyText = $('empty-text');
  const blocks = document.querySelector<HTMLElement>('.home-blocks');
  const collectionLd = document.getElementById('ld-collectionpage');
  const ldParent = collectionLd?.parentNode ?? null;
  const ldNext = collectionLd?.nextSibling ?? null;
  const loc = cfg.locale;
  const allowed = {
    platforms: [...platform.options].map((o) => o.value).filter(Boolean),
    genres: [...genre.options].map((o) => o.value).filter(Boolean),
  };
  const staticPages = Math.max(1, Math.ceil(cfg.total / cfg.pageSize));
  // What the server rendered for this document (restored when the state matches it again).
  const ssr = { grid: grid.innerHTML, pager: pager.innerHTML, count: count.textContent ?? '' };

  let index: CardView[] | null = null;
  let loading: Promise<CardView[]> | null = null;
  const load = () => (loading ??= fetch(cfg.indexUrl).then((r) => r.json()).then((d: CardView[]) => (index = d)));

  const fromUrl = () => {
    const raw = readState(new URL(location.href));
    // Before filtering we only know the size of the full catalogue; filtered pages are clamped in render().
    return sanitizeState(raw, allowed, isFiltered(raw) ? Number.MAX_SAFE_INTEGER : staticPages);
  };
  let state = fromUrl();

  const remember = () => {
    try { sessionStorage.setItem(LAST_CATALOG_KEY, location.pathname + location.search); } catch { /* ignore */ }
  };
  const syncControls = () => {
    if (q.value !== state.q) q.value = state.q;
    platform.value = state.platform;
    genre.value = state.genre;
    clear.hidden = !isFiltered(state);
  };
  const setUrl = (mode: 'push' | 'replace') => {
    const url = stateUrl(loc, state);
    if (url !== location.pathname + location.search) history[mode === 'push' ? 'pushState' : 'replaceState'](null, '', url);
    remember();
  };

  /** Static page content (this document): server HTML, home blocks and listing JSON-LD. */
  const showServerPage = () => {
    grid.innerHTML = ssr.grid;
    pager.innerHTML = ssr.pager;
    count.textContent = ssr.count;
    empty.hidden = true;
    if (blocks) blocks.hidden = false;
    if (collectionLd && ldParent && !collectionLd.isConnected) ldParent.insertBefore(collectionLd, ldNext);
    syncControls();
    document.dispatchEvent(new CustomEvent('xyz:rendered'));
  };

  /** Goes to an unfiltered state: same document → restore it; another page → load its HTML. */
  const goStatic = (mode: 'push' | 'replace') => {
    if (state.page === cfg.ssrPage) {
      setUrl(mode);
      showServerPage();
    } else {
      location[mode === 'push' ? 'assign' : 'replace'](stateUrl(loc, state));
    }
  };

  const render = () => {
    if (!index) return;
    const results = filterAndRank(index, { q: state.q, platform: state.platform, genre: state.genre });
    const { slice, page, pages } = paginate(results, state.page, cfg.pageSize);
    const clamped = page !== state.page;
    state.page = page;
    grid.innerHTML = cardsHtml(slice, cfg.strings);
    pager.innerHTML = paginationHtml(cfg.strings, page, pages, (n) => stateUrl(loc, { ...state, page: n }));
    count.textContent = countText(cfg.strings, cfg.locale, results.length);
    empty.hidden = results.length > 0;
    if (!results.length) {
      emptyText.innerHTML = state.q
        ? esc(cfg.strings['results.none']).replace('{q}', `<strong>${esc(state.q)}</strong>`)
        : esc(cfg.strings['results.noneFilters']);
    }
    // Filtered views are not the static listing: withdraw what no longer describes them.
    if (blocks) blocks.hidden = true;
    collectionLd?.remove();
    if (clamped) setUrl('replace');
    syncControls();
    document.dispatchEvent(new CustomEvent('xyz:rendered'));
  };

  const update = async (patch: Partial<State>, mode: 'push' | 'replace') => {
    state = sanitizeState({ ...state, ...patch }, allowed, Number.MAX_SAFE_INTEGER);
    if (!isFiltered(state)) return goStatic(mode);
    setUrl(mode);
    syncControls();
    await load();
    render();
  };

  let timer: number | undefined;
  q.addEventListener('input', () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => update({ q: q.value, page: 1 }, 'replace'), 120);
  });
  q.addEventListener('focus', () => void load(), { once: true });
  // Every control change reads all controls, so a pending (debounced) query is never lost.
  const fromControls = () => {
    clearTimeout(timer);
    return update({ q: q.value, platform: platform.value, genre: genre.value, page: 1 }, 'replace');
  };
  platform.addEventListener('change', fromControls);
  genre.addEventListener('change', fromControls);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    fromControls();
  });
  const reset = () => {
    clearTimeout(timer);
    update({ q: '', platform: '', genre: '', page: 1 }, 'replace');
    q.focus();
  };
  clear.addEventListener('click', reset);
  $('empty-clear').addEventListener('click', reset);
  // Filtered pagination stays on this document; unfiltered pagination is ordinary link navigation.
  pager.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-page]');
    if (!a || !isFiltered(state) || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    update({ page: Number(a.dataset.page) }, 'push').then(() => {
      document.getElementById('count')?.scrollIntoView({ block: 'start' });
    });
  });
  window.addEventListener('popstate', async () => {
    state = fromUrl();
    if (!isFiltered(state)) {
      if (state.page === cfg.ssrPage) showServerPage();
      else location.reload(); // the URL is a static page: load its own HTML
      return;
    }
    syncControls();
    await load();
    render();
  });

  // Scroll position survives a Back from a game page even without bfcache.
  history.scrollRestoration = 'manual';
  const scrollKey = () => SCROLL_KEY + location.pathname + location.search;
  window.addEventListener('pagehide', () => {
    try { sessionStorage.setItem(scrollKey(), String(window.scrollY)); } catch { /* ignore */ }
  });
  const restoreScroll = () => {
    const y = Number(sessionStorage.getItem(scrollKey()) ?? 0);
    if (y) requestAnimationFrame(() => window.scrollTo(0, y));
  };

  if (!isFiltered(state)) {
    const target = stateUrl(loc, state);
    if (target !== location.pathname + location.search) {
      // Legacy ?pagina=n, empty parameters or an out-of-range page.
      if (state.page === cfg.ssrPage) history.replaceState(null, '', target);
      else return location.replace(target);
    }
    remember();
    syncControls();
    restoreScroll();
    return;
  }
  // The browser may also restore form values on Back; honour the URL instead.
  syncControls();
  setUrl('replace');
  load().then(() => { render(); restoreScroll(); });
}
