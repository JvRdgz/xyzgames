import { spawn } from 'node:child_process';
import { mkdir, cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';

if (!process.env.N8N_ENCRYPTION_KEY || process.env.N8N_ENCRYPTION_KEY.length < 32) {
  console.error('N8N_ENCRYPTION_KEY must be configured; run ./xyz init.');
  process.exit(1);
}
for (const path of ['/state/home', '/state/media', '/state/jobs', '/state/workspaces', '/state/config']) {
  await mkdir(path, { recursive: true, mode: 0o700 });
}
for (const name of ['settings.json','inbox.json','media-rights.json']) {
  if (!existsSync(`/state/config/${name}`)) await cp(`/opt/xyz/config/${name}`,`/state/config/${name}`);
}
if (!existsSync('/state/config/assets')) await cp('/opt/xyz/config/assets','/state/config/assets',{recursive:true});
// n8n only coordinates: provider tokens stay out of its process environment.
const n8nEnv = { ...process.env };
for (const name of Object.keys(n8nEnv)) {
  if (/^(BUFFER_|TELEGRAM_|CLAUDE_|ANTHROPIC_|OPENAI_|CODEX_API_KEY|GITHUB_TOKEN)/.test(name)) delete n8nEnv[name];
}
const children = [
  spawn('flock', ['--nonblock','--no-fork','/state/worker.lock',process.execPath, '/opt/xyz/runtime/worker.mjs'], { stdio: 'inherit' }),
  spawn('n8n', ['start'], { stdio: 'inherit', env: n8nEnv }),
];
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  const timer = setTimeout(() => {
    for (const child of children) child.kill('SIGKILL');
    process.exit(code);
  }, 50_000);
  Promise.all(children.map(child => child.exitCode !== null || child.signalCode !== null
    ? Promise.resolve() : new Promise(resolve => child.once('exit', resolve))))
    .then(() => { clearTimeout(timer); process.exit(code); });
}
for (const child of children) {
  child.on('error', () => stop(1));
  child.on('exit', () => { if (!stopping) stop(1); });
}
process.on('SIGTERM', () => stop(0));
process.on('SIGINT', () => stop(0));
