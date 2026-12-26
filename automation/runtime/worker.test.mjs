import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { createWorker, createMediaServer, getStatus } from './worker.mjs';

async function serve(server, fn) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try { await fn(`http://127.0.0.1:${server.address().port}`); }
  finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
}

test('status never exposes tokens or mistakes configured integrations for a working pipeline', () => {
  const status = getStatus({ BUFFER_API_KEY: 'secret-buffer', TELEGRAM_BOT_TOKEN: 'secret-telegram', TELEGRAM_CHAT_ID: '123', XYZ_PUBLISH_ENABLED: 'true' });
  assert.equal(status.integrations.bufferConfigured, true);
  assert.equal(status.publishingEnabled, false);
  assert.equal(JSON.stringify(status).includes('secret'), false);
});

test('Telegram test is explicit, uses fixed recipient and sanitizes provider errors', async () => {
  let calls = 0;
  const worker = createWorker({ TELEGRAM_BOT_TOKEN: 'private-token', TELEGRAM_CHAT_ID: '123' }, async (url, opts) => {
    calls++;
    assert.ok(url.includes('private-token'));
    assert.equal(JSON.parse(opts.body).chat_id, '123');
    return new Response(JSON.stringify({ ok: false, description: 'private-token' }), { status: 401 });
  });
  await serve(worker, async url => {
    assert.equal((await fetch(url + '/notifications/test')).status, 404);
    assert.equal(calls, 0);
    const response = await fetch(url + '/notifications/test', { method: 'POST' });
    assert.equal(response.status, 502);
    assert.equal((await response.text()).includes('private-token'), false);
    assert.equal(calls, 1);
  });
});

test('missing Telegram configuration does not attempt delivery', async () => {
  await serve(createWorker({}, () => { throw new Error('must not fetch'); }), async url => {
    assert.equal((await fetch(url + '/notifications/test', { method: 'POST' })).status, 409);
  });
});

test('media hosting serves only selected files inside media, including through symlinks', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'xyz-media-'));
  try {
    await mkdir(join(dir, 'media'));
    await writeFile(join(dir, 'secret.jpg'), 'private');
    await writeFile(join(dir, 'media', 'cover.jpg'), 'public');
    await writeFile(join(dir, 'media', '.env'), 'private');
    await symlink(join(dir, 'secret.jpg'), join(dir, 'media', 'escape.jpg'));
    await serve(createMediaServer(join(dir, 'media')), async url => {
      assert.equal(await (await fetch(url + '/cover.jpg')).text(), 'public');
      for (const path of ['/.env', '/escape.jpg', '/%2e%2e%2fsecret.jpg', '/']) {
        assert.equal((await fetch(url + path)).status, 404);
      }
      assert.equal((await fetch(url + '/cover.jpg', { method: 'POST' })).status, 405);
    });
  } finally { await rm(dir, { recursive: true, force: true }); }
});
