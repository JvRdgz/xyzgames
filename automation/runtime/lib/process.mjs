import { spawn } from 'node:child_process';
import { Deferred } from './config.mjs';

export function cleanEnv(cfg, provider = '') {
  const e = cfg.env;
  const result = { PATH: e.PATH || process.env.PATH, HOME: `${cfg.state}/home`, LANG: 'C.UTF-8', TZ: e.TZ || 'Europe/Madrid',
    PLAYWRIGHT_BROWSERS_PATH: e.PLAYWRIGHT_BROWSERS_PATH || '/opt/playwright', CI: 'true', GIT_TERMINAL_PROMPT: '0' };
  if (provider === 'claude' && e.CLAUDE_CODE_OAUTH_TOKEN) result.CLAUDE_CODE_OAUTH_TOKEN = e.CLAUDE_CODE_OAUTH_TOKEN;
  return result;
}
export function run(command, args, { cwd, env = process.env, input, timeout = 300_000, maxBytes = 2_000_000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env, detached: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', timedOut = false, size = 0;
    const kill = () => { try { process.kill(-child.pid, 'SIGKILL'); } catch {} };
    const timer = setTimeout(() => { timedOut = true; kill(); }, timeout);
    for (const [stream, key] of [[child.stdout, 'stdout'], [child.stderr, 'stderr']]) stream.on('data', chunk => {
      size += chunk.length;
      if (size > maxBytes) { timedOut = true; kill(); return; }
      if (key === 'stdout') stdout += chunk; else stderr += chunk;
    });
    child.once('error', () => { clearTimeout(timer); reject(new Deferred(`command_unavailable:${command}`)); });
    child.once('close', code => {
      clearTimeout(timer);
      if (timedOut) return reject(new Deferred(`command_timeout:${command}`));
      if (code !== 0) {
        const quota = /rate.?limit|usage limit|quota|authentication|not logged|unauthorized|token.*expired/i.test(stderr + stdout);
        return reject(new Deferred(quota ? `quota_or_auth:${command}` : `command_failed:${command}`));
      }
      resolve(stdout);
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input || '');
  });
}
