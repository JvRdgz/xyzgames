import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

export const STAGES = ['editorial', 'discover', 'research', 'verify', 'implement', 'validate', 'deploy', 'production', 'creative', 'publish', 'monitor', 'notify'];
export const NETWORKS = ['instagram', 'twitter', 'tiktok'];
export class Deferred extends Error { constructor(code) { super(code); this.code = code; this.deferred = true; } }
export class Rejected extends Error { constructor(code) { super(code); this.code = code; this.rejected = true; } }
export const canonical = value => String(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const slugify = value => canonical(value).replace(/ /g, '-').slice(0, 100);
export const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
export function config(env = process.env) {
  const state = resolve(env.XYZ_STATE_DIR || '/state');
  const dir = resolve(env.XYZ_CONFIG_DIR || resolve(state, 'config'));
  const defaults = readJson(new URL('../../config/settings.json', import.meta.url));
  const custom = existsSync(resolve(dir, 'settings.json')) ? readJson(resolve(dir, 'settings.json')) : {};
  const settings = { ...defaults, ...custom, channels: Object.fromEntries(NETWORKS.map(name=>[name,custom.channels?.[name] ?? defaults.channels[name] ?? ''])) };
  if (!/^[\w.-]+\/[\w.-]+$/.test(settings.repository) || !/^[\w./-]+$/.test(settings.branch) || settings.branch.startsWith('-')) throw new Error('invalid_repository_config');
  const site = new URL(settings.productionUrl);
  if (site.protocol !== 'https:' || site.username || site.password) throw new Error('invalid_production_url');
  for (const [k, lo, hi] of [['maxJobsPerStage', 1, 5], ['maxNewCandidatesPerDiscovery', 1, 20], ['maxAgentCallsPerDay', 1, 100], ['maxResearchAgentCallsPerDay',1,100], ['maxSocialAgentCallsPerDay',1,100], ['maxAttemptsPerStage', 1, 10], ['agentTimeoutSeconds', 30, 900], ['maxPublicationsPerDay', 1, 10]]) {
    if (!Number.isInteger(settings[k]) || settings[k] < lo || settings[k] > hi) throw new Error(`invalid_setting_${k}`);
  }
  for(const [k,lo,hi] of [['dailyCatalogHour',0,23],['socialWatchIntervalHours',1,72],['maxSocialSourcesPerCycle',1,10],['maxSocialPostsPerAnalysis',1,4],['maxSocialAnalysesPerDay',1,12],['maxSocialSearchesPerDay',1,12],['socialMetricsIntervalHours',6,168],['socialGrowthReportDays',1,30]])if(!Number.isInteger(settings[k]) || settings[k]<lo || settings[k]>hi)throw new Error(`invalid_setting_${k}`);
  for(const key of ['dailyCatalogEnabled','dailyCatalogUnannouncedOnly','socialWatchEnabled','socialIndexedSearchEnabled','socialSeoEnabled','socialGrowthEnabled','requireGameCover'])if(typeof settings[key]!=='boolean')throw new Error(`invalid_setting_${key}`);
  new Intl.DateTimeFormat('en',{timeZone:settings.editorialTimezone}).format();
  return { ...settings, state, configDir: dir, env, deployEnabled: env.XYZ_DEPLOY_ENABLED === 'true', publishEnabled: env.XYZ_PUBLISH_ENABLED === 'true',
    telegramEnabled: env.XYZ_TELEGRAM_ENABLED === 'true', telegramPublishEnabled: env.XYZ_TELEGRAM_PUBLISH_ENABLED === 'true' };
}
export function redact(value, env = process.env, maxLength = 600) {
  let text = String(value);
  for (const [key, secret] of Object.entries(env)) if (/TOKEN|KEY|SECRET|PASSWORD/.test(key) && secret?.length > 5) text = text.split(secret).join('[redacted]');
  return text.replace(/https:\/\/[^\s/@]+:[^\s/@]+@/g, 'https://[redacted]@').slice(0, maxLength);
}
