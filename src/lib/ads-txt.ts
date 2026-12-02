/** ads.txt checks (IAB format; Google line per support.google.com/adsense/answer/12171612). */
import { ADSENSE_PUBLISHER, GOOGLE_ADS_TXT_CERT } from '../config/ads.ts';

export const GOOGLE_ADS_TXT_LINE = `google.com, ${ADSENSE_PUBLISHER}, DIRECT, ${GOOGLE_ADS_TXT_CERT}`;

export interface AdsTxtRecord { domain: string; account: string; relation: string; certId?: string; line: number }

/** Data records only (comments, blank lines and variables such as CONTACT= are skipped). */
export function parseAdsTxt(text: string): { records: AdsTxtRecord[]; malformed: number[] } {
  const records: AdsTxtRecord[] = [];
  const malformed: number[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/#.*/, '').trim();
    if (!line || /^[A-Za-z_-]+=/.test(line)) return;
    const f = line.split(',').map((s) => s.trim());
    if (f.length < 3 || f.length > 4 || !f[0] || !f[1] || !/^(DIRECT|RESELLER)$/i.test(f[2])) return malformed.push(i + 1);
    records.push({ domain: f[0].toLowerCase(), account: f[1], relation: f[2].toUpperCase(), certId: f[3], line: i + 1 });
  });
  return { records, malformed };
}

export function adsTxtIssues(text: string): string[] {
  const issues: string[] = [];
  const { records, malformed } = parseAdsTxt(text);
  for (const n of malformed) issues.push(`línea ${n} mal formada`);
  const seen = new Set<string>();
  for (const r of records) {
    const key = `${r.domain},${r.account.toLowerCase()},${r.relation}`;
    if (seen.has(key)) issues.push(`registro duplicado en la línea ${r.line}: ${r.domain}, ${r.account}, ${r.relation}`);
    seen.add(key);
    if (r.domain === 'google.com' && /^ca-/i.test(r.account)) issues.push(`línea ${r.line}: el publisher de ads.txt va sin «ca-» (${r.account.replace(/^ca-/i, '')})`);
  }
  const google = records.filter((r) => r.domain === 'google.com' && r.account === ADSENSE_PUBLISHER);
  if (google.length === 0) issues.push(`falta la línea «${GOOGLE_ADS_TXT_LINE}»`);
  for (const g of google) {
    if (g.relation !== 'DIRECT') issues.push(`línea ${g.line}: el publisher propio debe ser DIRECT`);
    if (g.certId !== GOOGLE_ADS_TXT_CERT) issues.push(`línea ${g.line}: ID de certificación ${g.certId ?? '(vacío)'} ≠ ${GOOGLE_ADS_TXT_CERT}`);
  }
  return issues;
}
