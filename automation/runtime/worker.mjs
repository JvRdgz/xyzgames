import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, STAGES } from './lib/config.mjs';
import { Store } from './lib/store.mjs';
import { Pipeline } from './pipeline.mjs';
import { TelegramTasks } from './lib/telegram-tasks.mjs';

export function getStatus(env = process.env, pipeline = null) {
  return {
    service: 'xyz-automation', stage: 'pipeline-prepared',
    publishingEnabled: Boolean(pipeline?.cfg.publishEnabled && pipeline.settingsStatus().configured),
    integrations: {
      telegramConfigured: Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID),
      bufferConfigured: Boolean(env.BUFFER_API_KEY),
      publicMediaConfigured: Boolean(env.MEDIA_PUBLIC_URL),
    },
    ...(pipeline ? { pipeline:pipeline.settingsStatus() } : {}),
  };
}

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function body(req) {
  let text='';
  for await (const chunk of req) { text+=chunk; if (Buffer.byteLength(text)>4096) throw new Error('body_too_large'); }
  return text?JSON.parse(text):{};
}
export function createWorker(env = process.env, fetchImpl = fetch, pipeline = null, telegram = null) {
  return createServer(async (req, res) => {
    try {
      if (req.method === 'GET' && req.url === '/health') {
        const ok=!pipeline?.cfg.telegramEnabled || telegram?.ready===true;
        return json(res,ok?200:503,{ok});
      }
      if (req.method === 'GET' && req.url === '/status') return json(res, 200, getStatus(env,pipeline));
      if (pipeline && req.method === 'POST' && req.url === '/operations') {
        const input=await body(req);
        if (!STAGES.includes(input.stage)) return json(res,400,{error:'unknown_stage'});
        if (pipeline.running) return json(res,409,{error:'operation_busy'});
        if(input.jobId!==undefined && !/^[a-f0-9]{20}$/.test(input.jobId))return json(res,400,{error:'invalid_job_id'});
        return json(res,202,await pipeline.dispatch(input.stage,input.jobId || null));
      }
      const operation=req.url?.match(/^\/operations\/([a-f0-9-]{36})$/);
      if (pipeline && req.method==='GET' && operation) {
        const result=pipeline.store.operation(operation[1]);
        return json(res,result?200:404,result || {error:'not_found'});
      }
      if (pipeline && req.method==='POST' && req.url==='/preflight') return json(res,200,await pipeline.preflight());
      if (pipeline && req.method==='POST' && req.url==='/workflow-error') {
        pipeline.event(null,'n8n_error','Una ejecución de n8n ha fallado. Revisar la ejecución en el editor; el estado de los juegos se conserva.');
        void pipeline.notify().catch(()=>{});
        return json(res,202,{recorded:true});
      }
      const retry=req.url?.match(/^\/jobs\/([a-f0-9]{20})\/retry$/);
      if(pipeline && req.method==='POST' && retry) {
        try { return json(res,200,pipeline.retryJob(retry[1])); }
        catch { return json(res,409,{error:'job_not_retryable'}); }
      }
      if (req.method === 'POST' && req.url === '/notifications/test') {
        if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
          return json(res, 409, { error: 'telegram_not_configured' });
        }
        // Fixed content: request inputs cannot choose a recipient or arbitrary text.
        const response = await fetchImpl(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(15_000),
          body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID,
            text: 'XYZ Games: prueba de conexión recibida. El estado del flujo se consulta en n8n.' }),
        });
        const result = await response.json();
        // Provider errors can contain credentials. Never forward response bodies.
        if (!response.ok || result.ok !== true) return json(res, 502, { error: 'telegram_delivery_failed' });
        return json(res, 200, { delivered: true, messageId: result.result?.message_id });
      }
      return json(res, 404, { error: 'not_found' });
    } catch { return json(res, 502, { error: 'operation_failed' }); }
  });
}

export function createMediaServer(root) {
  return createServer(async (req, res) => {
    try {
      if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); return res.end(); }
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const base = await realpath(root);
      const path = await realpath(resolve(base, '.' + pathname));
      const type = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp4': 'video/mp4' }[extname(path).toLowerCase()];
      if (!path.startsWith(base + sep) || !type || !(await stat(path)).isFile()) throw new Error();
      const info = await stat(path);
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': info.size, 'X-Content-Type-Options': 'nosniff' });
      if (req.method === 'HEAD') return res.end();
      createReadStream(path).on('error', () => res.destroy()).pipe(res);
    } catch { res.writeHead(404); res.end(); }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const state = process.env.XYZ_STATE_DIR || '/state';
  const cfg=config();
  const store=new Store(resolve(state,'pipeline.sqlite'));
  store.recover();
  const pipeline=new Pipeline(cfg,store);
  const telegram=new TelegramTasks(pipeline);
  createWorker(process.env,fetch,pipeline,telegram).listen(Number(process.env.XYZ_WORKER_PORT || 8765), process.env.XYZ_WORKER_HOST || '127.0.0.1');
  createMediaServer(resolve(state, 'media')).listen(Number(process.env.XYZ_MEDIA_PORT || 8787), '0.0.0.0');
  void telegram.start().catch(()=>{console.error('Telegram receiver failed to start; check owner configuration and webhook.');process.exit(1);});
  process.on('SIGTERM',()=>{telegram.stop();process.exit(0);});
}
