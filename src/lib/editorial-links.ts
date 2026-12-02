/**
 * Where an editorial link should point. Editorial content (extended game
 * pages, guides) only exists in the languages it was written in.
 *   1. If it exists in the current locale, link there.
 *   2. Otherwise use an explicit preference — default locale (es), then en,
 *      then the declared LOCALES order — never the order files were found in.
 * The caller must then show the target language to every reader when it
 * differs from the page language (visible text + hreflang + lang).
 */
import { DEFAULT_LOCALE, LOCALES, type Locale } from '../i18n/ui.ts';

export const FALLBACK_ORDER: Locale[] = [...new Set<Locale>([DEFAULT_LOCALE, 'en', ...LOCALES])];

export function resolveContentLocale(available: readonly Locale[], current: Locale): Locale | null {
  if (available.includes(current)) return current;
  return FALLBACK_ORDER.find((l) => available.includes(l)) ?? null;
}

/** Language name written in the reader's language, e.g. ("en", "es") → "Spanish". */
export function languageName(reader: Locale, target: Locale): string {
  const name = new Intl.DisplayNames([reader], { type: 'language' }).of(target) ?? target;
  // English and German capitalise language names; the other UI languages do not.
  return reader === 'de' || reader === 'en' ? name : name.toLocaleLowerCase(reader);
}
