/**
 * Mobile menu. Without JavaScript the navigation is always visible (the
 * `.js` class is never added). With JavaScript, below the desktop breakpoint,
 * the button toggles it: aria-expanded state, focus moves into the menu,
 * Escape and outside clicks close it and return focus to the button.
 */
export function initNav() {
  const btn = document.querySelector<HTMLButtonElement>('.nav-toggle');
  const nav = document.getElementById('site-nav');
  if (!btn || !nav) return;
  btn.hidden = false;
  const isOpen = () => btn.getAttribute('aria-expanded') === 'true';
  const set = (open: boolean, focus: 'menu' | 'button' | null = null) => {
    btn.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    if (focus === 'menu') nav.querySelector<HTMLElement>('a')?.focus();
    if (focus === 'button') btn.focus();
  };
  btn.addEventListener('click', () => set(!isOpen(), isOpen() ? null : 'menu'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) {
      e.preventDefault();
      set(false, 'button');
    }
  });
  document.addEventListener('click', (e) => {
    if (isOpen() && !nav.contains(e.target as Node) && !btn.contains(e.target as Node)) set(false);
  });
  window.matchMedia('(min-width: 1024px)').addEventListener('change', () => set(false));
}
