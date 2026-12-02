/**
 * Catalogue enhancement: search, filters and pagination kept in the URL
 * (?q, plataforma, genero, pagina). The compact per-locale index is only
 * downloaded when the user searches/filters/paginates or arrives with state.
 * Game links are plain HTML anchors (target=_blank), so this tab never navigates
 * away when a game opens and its state stays intact.
 */
import { filterAndRank, paginate } from '../lib/search.ts';
import { cardHtml, countText, esc, paginationHtml } from '../lib/card-html.ts';
import type { CardStrings, CardView } from '../lib/view.ts';

interface Config { locale: string; strings: CardStrings; pageSize: number; indexUrl: string; total: number; ssrPage: number }
interface State { q: string; platform: string; genre: string; page: number }

export const LAST_CATALOG_KEY = 'xyz-last-catalog';
const SCROLL_KEY = 'xyz-scroll:';

export function readState(url: URL, ssrPage = 1): State {
  const p = url.searchParams;
  return {
    q: p.get('q') ?? '',
    platform: p.get('plataforma') ?? '',
    genre: p.get('genero') ?? '',
    page: Math.max(1, parseInt(p.get('pagina') ?? '', 10) || ssrPage),
  };
}

export function stateToSearch(s: State): string {
  const p = new URLSearchParams();
  if (s.q) p.set('q', s.q);
  if (s.platform) p.set('plataforma', s.platform);
  if (s.genre) p.set('genero', s.genre);
  if (s.page > 1) p.set('pagina', String(s.page));
  const str = p.toString();
  return str ? `?${str}` : '';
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
  const base = `/${cfg.locale}/`;

  let index: CardView[] | null = null;
  let loading: Promise<CardView[]> | null = null;
  const load = () => (loading ??= fetch(cfg.indexUrl).then((r) => r.json()).then((d: CardView[]) => (index = d)));

  let state = readState(new URL(location.href), cfg.ssrPage);

  const isFiltered = (s: State) => !!(s.q || s.platform || s.genre);
  const syncControls = () => {
    if (q.value !== state.q) q.value = state.q;
    platform.value = state.platform;
    genre.value = state.genre;
    clear.hidden = !isFiltered(state);
  };

  const writeUrl = (mode: 'push' | 'replace') => {
    const url = base + stateToSearch(state);
    if (url !== location.pathname + location.search) history[mode === 'push' ? 'pushState' : 'replaceState'](null, '', url);
    try { sessionStorage.setItem(LAST_CATALOG_KEY, stateToSearch(state)); } catch { /* ignore */ }
  };

  const render = () => {
    if (!index) return;
    const results = filterAndRank(index, { q: state.q, platform: state.platform, genre: state.genre });
    const { slice, page, pages } = paginate(results, state.page, cfg.pageSize);
    state.page = page;
    grid.innerHTML = slice.map((c) => cardHtml(c, cfg.strings)).join('');
    pager.innerHTML = paginationHtml(cfg.strings, page, pages, (n) => base + stateToSearch({ ...state, page: n }));
    count.textContent = countText(cfg.strings, cfg.locale, results.length);
    empty.hidden = results.length > 0;
    if (!results.length) {
      emptyText.innerHTML = state.q
        ? esc(cfg.strings['results.none']).replace('{q}', `<strong>${esc(state.q)}</strong>`)
        : esc(cfg.strings['results.noneFilters']);
    }
    syncControls();
  };

  const update = async (patch: Partial<State>, mode: 'push' | 'replace') => {
    state = { ...state, ...patch };
    writeUrl(mode);
    syncControls();
    await load();
    render();
  };

  let timer: number | undefined;
  q.addEventListener('input', () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => update({ q: q.value.trim() ? q.value : '', page: 1 }, 'replace'), 120);
  });
  q.addEventListener('focus', () => void load(), { once: true });
  // Every control change reads all controls, so a pending (debounced) query is never lost.
  const fromControls = () => {
    clearTimeout(timer);
    return update({ q: q.value.trim() ? q.value : '', platform: platform.value, genre: genre.value, page: 1 }, 'replace');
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
  pager.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-page]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    update({ page: Number(a.dataset.page) }, 'push').then(() => {
      document.getElementById('count')?.scrollIntoView({ block: 'start' });
    });
  });
  window.addEventListener('popstate', async () => {
    state = readState(new URL(location.href), 1);
    syncControls();
    await load();
    render();
  });

  // Scroll position survives a Back from «Detalles» even without bfcache.
  history.scrollRestoration = 'manual';
  const scrollKey = () => SCROLL_KEY + location.pathname + location.search;
  window.addEventListener('pagehide', () => {
    try { sessionStorage.setItem(scrollKey(), String(window.scrollY)); } catch { /* ignore */ }
  });
  const restoreScroll = () => {
    const y = Number(sessionStorage.getItem(scrollKey()) ?? 0);
    if (y) requestAnimationFrame(() => window.scrollTo(0, y));
  };

  try { sessionStorage.setItem(LAST_CATALOG_KEY, stateToSearch(state)); } catch { /* ignore */ }
  const urlHasState = isFiltered(state) || new URL(location.href).searchParams.has('pagina');
  // The browser may also restore form values on Back; honour the URL instead.
  if (urlHasState) {
    syncControls();
    load().then(() => { render(); restoreScroll(); });
  } else {
    syncControls();
    restoreScroll();
  }
}
