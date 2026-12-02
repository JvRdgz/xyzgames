/**
 * Language switcher: keeps the current game, query and filters when the page
 * exists in the target locale. When it does not (e.g. a guide only written in
 * Spanish), the option is labelled as such and goes to that locale's home.
 */
export const LOCALE_KEY = 'xyz-locale';
const SUPPORTED = ['es', 'en', 'fr', 'de', 'pt', 'ru', 'pl', 'it'];

export function swapLocale(pathname: string, search: string, hash: string, locale: string): string {
  const rest = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, '');
  return `/${locale}${rest || '/'}${search}${hash}`;
}

export function pickLocale(saved: string | null, languages: readonly string[]): string {
  if (saved && SUPPORTED.includes(saved)) return saved;
  for (const l of languages) {
    const base = l.toLowerCase().split('-')[0];
    if (SUPPORTED.includes(base)) return base;
  }
  return 'es';
}

const save = (l: string) => {
  try { localStorage.setItem(LOCALE_KEY, l); } catch { /* storage disabled */ }
};

export function initLanguage() {
  const select = document.getElementById('lang-select') as HTMLSelectElement | null;
  const go = (l: string) => {
    save(l);
    location.assign(swapLocale(location.pathname, location.search, location.hash, l));
  };
  select?.addEventListener('change', () => {
    const opt = select.selectedOptions[0];
    if (opt?.dataset.fallback) {
      save(select.value);
      location.assign(opt.dataset.href!);
    } else go(select.value);
  });
  // Footer links also carry the live query/filters.
  document.querySelectorAll<HTMLAnchorElement>('[data-lang-link]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      go(a.dataset.langLink!);
    }),
  );
  document.querySelectorAll<HTMLAnchorElement>('[data-lang-fallback]').forEach((a) => a.addEventListener('click', () => save(a.dataset.langFallback!)));
}
