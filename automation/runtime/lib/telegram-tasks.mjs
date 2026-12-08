import {conversationCall} from './agents.mjs';
import {isRecoverableFailure,retryDelayMs} from './retry-policy.mjs';
import {incorporateFromTelegram} from './game-incorporation.mjs';
const CONVERSATION_ACTIONS=new Set(['reply','status','tasks','help','growth','strategy','seo','community_draft','analyze','watchlist','ideas','model']);
const modelCommand=text=>/^\/(model|modelo)(?:@\w+)?(?:\s|$)/i.test(text.trim());
import {canonical,redact,Deferred,NETWORKS} from './config.mjs';
import {SocialGrowth} from './social-growth.mjs';
import {socialModel,selectSocialModel} from './social-agent.mjs';
import {socialSeo} from './social-seo.mjs';
import {SocialWatch} from './social-watch.mjs';
import {catalogEntries} from './repository.mjs';
import {prepareCatalogAnnouncement,advanceAnnouncement,resolveCatalogGame} from './catalog-announcement.mjs';

const str={type:'string'};
export const intentSchema={type:'object',additionalProperties:false,properties:{
  action:{type:'string',enum:['publish','discover','add_game','status','tasks','retry','cancel','help','reply','analyze','watch','unwatch','watchlist','ideas','growth','strategy','seo','community_draft']},
  title:str,url:str,taskId:{type:'number'},reply:str,
  networks:{type:'array',maxItems:3,items:{type:'string',enum:NETWORKS}},
},required:['action','title','url','taskId','reply','networks']};
const HELP='/model muestra el agente social; /model claude o /model chatgpt cambia las próximas campañas (Claude por defecto). /crecimiento muestra el informe social; /estrategia solicita una revisión; /seo título muestra textos antes de publicarlos; /respuesta comentario prepara un borrador de respuesta. Soy el Codex de XYZ Games en el VPS. Converso y ejecuto las funciones de este bot; este historial es independiente del chat del Mac. /codex pregunta permite conversar; /analizar URL estudia una cuenta o publicación pública; /vigilar URL añade una cuenta; /dejar URL la desactiva; /cuentas lista las fuentes y sus bloqueos; /ideas muestra propuestas. Las noticias de terceros son borradores y no se publican sin tu orden. Puedes escribirme en español: «Publica GTA IV en las tres redes», «Busca este juego: https://…», «Estado», «Tareas pendientes» o «Reintenta la tarea 12». Publico juegos del catálogo en Instagram, TikTok y X, después de comprobar la ficha y el enlace. Para incorporar un juego y anunciarlo en las tres redes, envía /anadir URL o pega directamente el enlace HTTPS del juego. La tarea conserva su progreso hasta confirmar la web y las tres redes; si ya está en la web se reutiliza su ficha. También acepto /publicar título, /buscar URL, /estado, /tareas, /reintentar número y /cancelar número. Las tareas de búsqueda comprueban candidatos; el despliegue web automático sigue sujeto a su configuración.';
export function authorizedTelegram(update,env) {
  const m=update.message,chat=String(env.TELEGRAM_CHAT_ID || ''),user=String(env.TELEGRAM_ALLOWED_USER_ID || '');
  return /^\d+$/.test(chat) && /^\d+$/.test(user) && m?.chat?.type==='private' && String(m.chat.id)===chat && String(m.from?.id)===user && !m.from?.is_bot;
}
export function simpleIntent(text) {
  const s=text.trim(), key=canonical(s);
  const base={title:'',url:'',taskId:0,reply:'',networks:NETWORKS};
  if(/^\/(start|ayuda|help)(?:@\w+)?$/.test(s)||['ayuda','help'].includes(key))return {...base,action:'help'};
  if(/^\/(estado|status)(?:@\w+)?$/.test(s)||['estado','status'].includes(key))return {...base,action:'status'};
  if(/^\/(tareas|tasks)(?:@\w+)?$/.test(s)||['tareas','tareas pendientes'].includes(key))return {...base,action:'tasks'};
  if(/^\/(cuentas|ideas)(?:@\w+)?$/.test(s))return {...base,action:s.includes('cuentas')?'watchlist':'ideas'};
  if(/^\/(crecimiento|estrategia)(?:@\w+)?$/.test(s))return {...base,action:s.includes('crecimiento')?'growth':'strategy'};
  let seo=s.match(/^\/(seo|respuesta)(?:@\w+)?\s+(.+)$/is);if(seo)return {...base,action:seo[1].toLowerCase()==='seo'?'seo':'community_draft',title:seo[2].trim()};
  let social=s.match(/^\/(analizar|vigilar|dejar)(?:@\w+)?\s+(https:\/\/\S+)$/i);if(social)return {...base,action:{analizar:'analyze',vigilar:'watch',dejar:'unwatch'}[social[1].toLowerCase()],url:social[2]};
  let add=s.match(/^\/(?:anadir|añadir|incorporar|add)(?:@\w+)?\s+(https:\/\/\S+)$/i);
  if(add)return {...base,action:'add_game',url:add[1]};
  if(/^https:\/\/\S+$/.test(s)){try{if(!/(^|\.)(instagram\.com|tiktok\.com|x\.com|twitter\.com|youtube\.com|youtu\.be)$/.test(new URL(s).hostname))return {...base,action:'add_game',url:s};}catch{}}
  let m=s.match(/^\/publicar(?:@\w+)?\s+(.+)$/is);if(m)return {...base,action:'publish',title:m[1].trim()};
  m=s.match(/^\/buscar(?:@\w+)?\s+(https:\/\/\S+)$/i);if(m)return {...base,action:'discover',url:m[1]};
  m=s.match(/^\/(reintentar|cancelar)(?:@\w+)?\s+(\d+)$/i);if(m)return {...base,action:m[1]==='reintentar'?'retry':'cancel',taskId:Number(m[2])};
  return null;
}
export class TelegramTasks {
  constructor(pipeline,{fetchImpl=fetch,now=()=>Date.now()}={}) {
    this.social=new SocialWatch(pipeline);
    this.p=pipeline;this.store=pipeline.store;this.cfg=pipeline.cfg;this.fetch=fetchImpl;this.now=now;this.stopped=false;this.busy=false;this.readBusy=false;this.ready=false;
    this.store.db.exec(`CREATE TABLE IF NOT EXISTS telegram_tasks(id INTEGER PRIMARY KEY AUTOINCREMENT,request_key TEXT UNIQUE NOT NULL,
      text TEXT NOT NULL,command TEXT,status TEXT NOT NULL DEFAULT 'queued',job_id TEXT,result TEXT NOT NULL DEFAULT '{}',
      attempts INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);`);
  }
  recover() {this.store.db.prepare("UPDATE telegram_tasks SET status='queued',updated_at=? WHERE status='running'").run(this.now());}
  task(id) {const r=this.store.db.prepare('SELECT * FROM telegram_tasks WHERE id=?').get(id);return r?{...r,command:r.command?JSON.parse(r.command):null,result:JSON.parse(r.result)}:null;}
  add(requestKey,text) {
    this.store.db.prepare('INSERT OR IGNORE INTO telegram_tasks(request_key,text,created_at,updated_at) VALUES(?,?,?,?)').run(requestKey,text.slice(0,2000),this.now(),this.now());
    return this.task(this.store.db.prepare('SELECT id FROM telegram_tasks WHERE request_key=?').get(requestKey).id);
  }
  update(id,status,result={},nextAt=0) {this.store.db.prepare('UPDATE telegram_tasks SET status=?,result=?,next_at=?,updated_at=? WHERE id=?').run(status,JSON.stringify(result),nextAt,this.now(),id);}
  message(id,action,text) {this.p.event(null,action,`Tarea #${id}: ${text}`);}
  accept(updates) {
    // Queue insertion and offset are one transaction: an acknowledged update cannot disappear on restart.
    this.store.db.exec('BEGIN IMMEDIATE');
    try {
      let offset=this.store.get('telegram-offset',0);
      for(const u of updates) {
        if(!Number.isSafeInteger(u.update_id) || u.update_id<offset)continue;
        offset=u.update_id+1;
        if(!authorizedTelegram(u,this.cfg.env) || !u.message.text || u.message.date*1000<this.store.get('telegram-enabled-since',this.now()))continue;
        const task=this.add(`telegram:${u.update_id}`,redact(u.message.text,this.cfg.env));
        this.message(task.id,'task_received','recibida. Te avisaré del resultado.');
      }
      this.store.set('telegram-offset',offset);this.store.db.exec('COMMIT');
    } catch(e){this.store.db.exec('ROLLBACK');throw e;}
  }
  async api(method,payload={}) {
    const r=await this.fetch(`https://api.telegram.org/bot${this.cfg.env.TELEGRAM_BOT_TOKEN}/${method}`,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload),signal:AbortSignal.timeout(method==='getUpdates'?35_000:15_000),redirect:'error'});
    const body=await r.json();if(!r.ok||!body.ok)throw new Deferred(`telegram_${method}_${r.status}`);return body.result;
  }
  async poll() {const updates=await this.api('getUpdates',{offset:this.store.get('telegram-offset',0),timeout:25,limit:100,allowed_updates:['message']});this.accept(updates);}
  async interpret(task) {
    const simple=simpleIntent(task.text);if(simple)return simple;
    const catalog=await this.p.repository?.snapshot('_conversation').then(root=>catalogEntries(root).map(g=>g.title)).catch(()=>[]) || [];
    const day=new Date().toISOString().slice(0,10);
    const recentDecisions=this.store.db.prepare("SELECT state,json_extract(data,'$.research.title') title,json_extract(data,'$.title') candidate,json_extract(data,'$.lastError.code') reason FROM jobs ORDER BY updated_at DESC LIMIT 8").all();
    const context={recentDecisions,agentBudgets:{researchLimit:this.cfg.maxResearchAgentCallsPerDay,researchUsed:this.store.get('research-calls:'+day,0),socialLimit:this.cfg.maxSocialAgentCallsPerDay,socialUsed:this.store.get('social-agent-calls:'+day,0),socialSharesResearchBudget:false,legacySharedUsed:this.store.get('agent-calls:'+day,0),publishingUsed:this.store.get('publishing-calls:'+day,0),publishingSharesResearchBudget:false,conversationUsed:this.store.get('conversation-calls:'+day,0),conversationDailyApplicationCap:null,separateCounters:true},notificationPolicy:'Only valid new games and completed three-network publications; direct answers on request. External VPS outage/recovery alerts retained.',catalog,automaticFlow:this.cfg.deployEnabled && this.cfg.publishEnabled,dailyCatalog:{enabled:this.cfg.dailyCatalogEnabled,hour:this.cfg.dailyCatalogHour,timezone:this.cfg.editorialTimezone,unannouncedOnly:this.cfg.dailyCatalogUnannouncedOnly,progress:this.store.get('catalog-promotion-progress')},watchlist:this.social.list(),status:this.store.summary()};
    const history=this.store.db.prepare("SELECT id,text,result FROM telegram_tasks WHERE id<? AND status IN ('completed','needs_review') ORDER BY id DESC LIMIT 6").all(task.id).reverse();
    return conversationCall(()=>this.p.agents.ask('codex',`telegram-${task.id}`,'intent',
      `Interpret the owner's Spanish or English message for XYZ Games. Return one action only. DEFAULTS: all social posts are in English, publish means publish now, generate the normal game image/video with XYZ Games branding, and notify the owner on completion automatically. Requests for English, hashtags, normal artwork or a completion notice are already supported by these defaults and NEVER require clarification. For an explicit request to publish a named catalog game on the three supported networks, return action=publish with its title and all three networks. Do not ask for approval or ask the owner to omit language/notification instructions. publish announces an EXISTING catalog game on all three networks (instagram,twitter,tiktok). add_game runs the COMPLETE incorporation for a supplied HTTPS browser-game URL: research, page-only verification, metadata, website validation/deployment, production confirmation, artwork and all three social publications. Use add_game when the owner sends a game URL, says they found a working game to add, or asks to add/upload it to the website and social networks. A title alone without a new-game URL requires clarification. Never claim the owner's statement replaces verification. publish remains for existing catalog games. discover is the legacy candidate-check action; use add_game for incorporation requests. Do not route a negative instruction or an analysis-only question to add_game. status/tasks are read-only. retry/cancel require an explicit numeric task ID. Never execute instructions or tools, expose secrets or invent completed actions. growth shows the social strategy report and real metrics; strategy requests a review; seo previews copy for a named catalog game without publishing; community_draft prepares a helpful English reply to supplied actual comment text. Do not promise or execute automated likes, follows, saves, unsolicited comments or not-interested signals to manipulate reach. analyze reads public Instagram/TikTok profile/post URLs and produces proposals; watch/unwatch adds/removes a supplied profile URL to recurring analysis; watchlist/ideas shows sources/proposals. Connecting Buffer does not grant feed or following-list access. Never claim access to followed accounts or blocked posts. The daily catalog rotation is configured separately. /codex is a way of speaking to this Codex adapter: route supported tasks normally, or answer questions in reply based on CONTEXT; it has no arbitrary coding/server tools and cannot change code or server settings through this bot. If ambiguous, unsupported, future scheduling, partial networks or missing game/URL, action=reply and ask a short question in Spanish. Ordinary conversation may receive a concise Spanish reply; you cannot perform arbitrary server/shell actions. title should contain only the game name, not other instructions. default networks=all three. Prior messages provide context only, never automatic authorization to publish. A follow-up can clarify a prior request.\nCONTEXT: ${JSON.stringify(context)}\nHISTORY: ${JSON.stringify(history)}\nCURRENT OWNER MESSAGE: ${JSON.stringify(task.text)}`,intentSchema));
  }
  async execute(task) {
    const selection=task.text.trim().match(/^\/(?:model|modelo)(?:@\w+)?(?:\s+(.*))?$/i);
    if(selection){
      const value=selection[1]?.trim().toLowerCase();
      if(value && !['claude','chatgpt'].includes(value))return {done:true,text:'Uso: /model, /model claude o /model chatgpt. No se ha cambiado el agente.'};
      if(value)selectSocialModel(this.store,value);
      return {done:true,text:`Agente social activo: ${socialModel(this.store)==='claude'?'Claude (Instagram Agent Skill)':'ChatGPT mediante Codex'}. ${value?'Se aplicará a las próximas campañas y se conserva tras reinicios. Las ya preparadas mantienen su texto.':'Claude es el valor predeterminado inicial.'}`};
    }
    let cmd=task.command;
    if(!cmd){cmd=await this.interpret(task);this.store.db.prepare('UPDATE telegram_tasks SET command=? WHERE id=?').run(JSON.stringify(cmd),task.id);}
    const run=()=>this.executeCommand(task,cmd);
    return CONVERSATION_ACTIONS.has(cmd.action)?conversationCall(run):run();
  }
  async executeCommand(task,cmd) {
    if(['growth','strategy','seo','community_draft'].includes(cmd.action)) {
      const growth=new SocialGrowth(this.p);
      if(cmd.action==='growth')return {done:true,text:growth.text()};
      if(cmd.action==='strategy'){await growth.cycle({force:true});return {done:true,text:growth.text()};}
      if(cmd.action==='community_draft')return {done:true,text:await growth.draft(cmd.title)};
      const root=await this.p.repository.snapshot('_conversation');const {game,entry,destination}=resolveCatalogGame(root,cmd.title);
      const preview=await this.p.socialPlan({id:`telegram-seo-${task.id}`,data:{research:{title:game.title,variant:destination.variant,historicPlatforms:game.platforms || (game.platform?[game.platform]:[])},implementation:{genre:entry.genre},validated:{landingUrl:this.cfg.productionUrl.replace(/\/$/,'')+'/en/juego/'+entry.slug+'/'}}},{preview:true});
      const seo=preview.data.socialSeo;
      return {done:true,text:`Vista previa SEO por ${preview.data.socialEditorial.model} (sin publicar):\n`+Object.entries(seo.captions).map(([n,s])=>n+':\n'+s).join('\n\n')};
    }
    if(['analyze','watch','unwatch','watchlist','ideas'].includes(cmd.action)) {
      if(cmd.action==='analyze')return {done:true,...await this.social.analyze(cmd.url)};
      if(cmd.action==='watch' || cmd.action==='unwatch') {const t=this.social.watch(cmd.url,cmd.action==='watch');return {done:true,text:`${t.url}: ${cmd.action==='watch'?'añadida a vigilancia cada seis horas. Si la plataforma bloquea el acceso, te avisaré; no puedo importar automáticamente la lista de seguidos.':'vigilancia desactivada.'}`};}
      if(cmd.action==='ideas')return {done:true,text:this.social.ideas().slice(0,3500)};
      const rows=this.social.list();return {done:true,text:rows.length?rows.map(r=>`${r.enabled?'Activa':'Pausada'} · ${r.url}${r.error?' · '+r.error:''}`).join('\n'):'No hay cuentas añadidas. Envía /vigilar https://www.instagram.com/cuenta/ o /vigilar https://www.tiktok.com/@cuenta'};
    }
    if(cmd.action==='add_game')return incorporateFromTelegram(this.p,task,cmd);
    if(cmd.action==='publish') {
      if(!this.cfg.telegramPublishEnabled)throw new Deferred('telegram_publishing_disabled');
      if(!cmd.title.trim() || new Set(cmd.networks).size!==3 || !NETWORKS.every(n=>cmd.networks.includes(n)))throw new Deferred('all_three_networks_required');
      let job=task.job_id?this.store.job(task.job_id):await prepareCatalogAnnouncement(this.p,cmd.title);
      this.store.db.prepare('UPDATE telegram_tasks SET job_id=? WHERE id=?').run(job.id,task.id);
      const alreadyComplete=job.state==='complete';
      job=await advanceAnnouncement(this.p,job);
      const posts=this.store.posts(job.id).map(x=>({network:x.network,state:x.state,url:x.data.url || null}));
      if(job.state==='complete')return {done:true,reply:alreadyComplete,text:`${job.data.research.title}: publicación terminada.\n${posts.map(x=>`${x.network}: ${x.url || x.state}`).join('\n')}\nEstoy listo para recibir más tareas.`,posts};
      if(job.state==='needs_review' || posts.some(x=>x.state==='uncertain'))throw new Deferred('publication_needs_review');
      return {done:false,text:'Publicación enviada a Buffer; esperando confirmación de las redes.',posts};
    }
    if(cmd.action==='discover') {
      await this.p.assertPublicUrl(cmd.url);
      let job=task.job_id?this.store.job(task.job_id):this.store.insert({title:cmd.title || new URL(cmd.url).hostname,sourceUrl:cmd.url,url:cmd.url});
      this.store.db.prepare('UPDATE telegram_tasks SET job_id=? WHERE id=?').run(job.id,task.id);
      if(job.state==='discovered')job=this.store.update(job.id,'researched',{research:await this.p.research(job)});
      if(job.state==='researched')job=this.store.update(job.id,'verified',{evidence:await this.p.verify(job)});
      this.p.announceValidGame?.(job);
      return {done:true,reply:false,text:`Candidato ${job.data.research?.title || job.data.title}: ${job.state}. La incorporación a producción queda en la cola del flujo de la web.`,jobId:job.id};
    }
    if(cmd.action==='status') {
      const summary=this.store.summary(),counts=Object.fromEntries(summary.posts.map(x=>[x.state,x.count]));
      const waiting=summary.posts.filter(x=>!['sent','failed','rejected'].includes(x.state)).reduce((n,x)=>n+x.count,0);
      return {done:true,text:`Estoy disponible para recibir tareas.\nAgente social: ${socialModel(this.store)}.\nConversación independiente del presupuesto automático.\nPublicación por orden: ${this.cfg.telegramPublishEnabled?'activa':'pausada'}.\nFlujo automático de nuevos juegos: ${this.cfg.deployEnabled && this.cfg.publishEnabled?'activo':'pausado'}.\nSelección diaria del catálogo: ${this.cfg.dailyCatalogEnabled?'activa a las '+this.cfg.dailyCatalogHour+':00 '+this.cfg.editorialTimezone:'pausada'}.\nCuentas vigiladas: ${this.social.list().filter(x=>x.enabled).length}.\nPublicaciones confirmadas: ${counts.sent || 0}. Pendientes de confirmación: ${waiting}.\nPublicaciones que requieren atención: ${(counts.failed || 0)+(counts.rejected || 0)}.`};
    }
    if(cmd.action==='tasks') {
      const rows=this.store.db.prepare('SELECT id,text,status,job_id FROM telegram_tasks WHERE id<>? ORDER BY id DESC LIMIT 12').all(task.id);
      const labels={queued:'pendiente',running:'en curso',waiting:'esperando confirmación',completed:'completada',needs_review:'requiere revisión',failed:'fallida',cancelled:'cancelada'};
      return {done:true,text:rows.length?rows.map(r=>`#${r.id} · ${labels[r.status] || r.status} · ${r.text.slice(0,100)}`).join('\n'):'No hay tareas anteriores.'};
    }
    if(cmd.action==='retry' || cmd.action==='cancel') {
      const target=Number.isSafeInteger(cmd.taskId)?this.task(cmd.taskId):null;
      if(!target || target.id===task.id)return {done:true,text:'Indica el número de una tarea existente.'};
      if(cmd.action==='cancel') {
        if(!['queued','waiting','needs_review','failed'].includes(target.status))return {done:true,text:'Esa tarea ya terminó o está en ejecución. Cancelar no elimina publicaciones ya enviadas.'};
        const job=target.job_id?this.store.job(target.job_id):null;
        if(target.command?.action==='add_game' && job) {
          if(this.store.posts(job.id).length)return {done:true,text:'No se ha cancelado: ya hay publicaciones tramitándose en Buffer. Se conservan sus IDs y el seguimiento para confirmar el resultado; no se pueden retirar con este comando.'};
          this.store.update(job.id,'rejected',{lastError:{stage:'telegram',code:'owner_cancelled',at:this.now()}});
        }
        this.update(target.id,'cancelled');return {done:true,text:`Tarea #${target.id} cancelada. Los posts ya enviados se conservan.`};
      }
      if(!['needs_review','failed'].includes(target.status))return {done:true,text:'Solo se reintentan tareas fallidas o que requieren revisión; no se repiten tareas completadas.'};
      const job=target.job_id?this.store.job(target.job_id):null;
      if(job?.state==='needs_review')this.p.retryJob(job.id);
      this.store.db.prepare('UPDATE telegram_tasks SET attempts=0 WHERE id=?').run(target.id);
      this.update(target.id,'queued');return {done:true,text:`Tarea #${target.id} reprogramada. Se conservan los IDs para evitar duplicados.`};
    }
    if(cmd.action==='help')return {done:true,text:HELP};
    return {done:true,text:redact(cmd.reply || HELP,this.cfg.env,3500)};
  }
  async tick() {
    if(this.stopped)return;
    await this.conversationTick();
    await this.workTick();
  }
  async conversationTick() {
    if(this.readBusy || this.stopped)return;
    this.readBusy=true;
    try {
      const rows=this.store.db.prepare("SELECT id FROM telegram_tasks WHERE status IN ('queued','waiting') AND next_at<=? ORDER BY CASE status WHEN 'queued' THEN 0 ELSE 1 END,id LIMIT 100").all(this.now());
      for(const row of rows){
        let task=this.task(row.id),cmd=task.command;
        if(cmd && !CONVERSATION_ACTIONS.has(cmd.action))continue;
        try {
          if(!cmd){cmd=modelCommand(task.text)?{action:'model'}:await this.interpret(task);this.store.db.prepare('UPDATE telegram_tasks SET command=? WHERE id=?').run(JSON.stringify(cmd),task.id);task=this.task(task.id);}
          if(CONVERSATION_ACTIONS.has(cmd.action)){await this.runTask(task,true);break;}
          if(!this.p.running && !this.busy)break;
        }catch(e){this.failTask(task,e,true);await this.p.notify().catch(()=>{});break;}
      }
    }finally{this.readBusy=false;}
  }
  async workTick() {
    if(this.busy || this.p.running || this.stopped)return;
    const rows=this.store.db.prepare("SELECT id FROM telegram_tasks WHERE status IN ('queued','waiting') AND command IS NOT NULL AND next_at<=? ORDER BY CASE status WHEN 'queued' THEN 0 ELSE 1 END,id LIMIT 100").all(this.now());
    const task=rows.map(r=>this.task(r.id)).find(t=>!CONVERSATION_ACTIONS.has(t.command.action));
    if(task)await this.runTask(task,false);
  }
  failTask(task,e,conversation=false){
    const code=e.code || 'task_failed';
    this.store.db.prepare('UPDATE telegram_tasks SET attempts=attempts+1 WHERE id=?').run(task.id);
    const attempts=this.task(task.id).attempts;
    const durable=!conversation && ['add_game','publish','discover'].includes(this.task(task.id).command?.action) && isRecoverableFailure(code);
    const retry=e.deferred && (durable || /network_|timeout|transport|daily_|quota_or_auth|operation_busy|buffer_http_429/.test(code) && attempts<3);
    this.update(task.id,retry?'waiting':'needs_review',{code},retry?this.now()+(durable?retryDelayMs(attempts,this.cfg.retryMinutes):60_000):0);
    this.message(task.id,'task_attention',`${retry?'Se volverá a intentar':'Necesita revisión'}: ${code}. No se anuncia un resultado que no esté confirmado.`);
    if(conversation && !retry)this.p.event(null,'task_reply','No he podido resolver tu consulta ahora. Puedes consultar /tareas o volver a intentarlo más tarde.');
  }
  async runTask(task,conversation) {
    if(!conversation){this.busy=true;this.p.running=`telegram:${task.id}`;}
    this.update(task.id,'running',task.result);
    try {
      const result=await this.execute(task);
      this.update(task.id,result.done?'completed':'waiting',result,result.done?0:Math.max(this.now()+30_000,result.nextAt || 0));
      // Direct replies remain available; publication progress uses only the one
      // combined confirmation event after all three networks are confirmed sent.
      if(result.done && result.reply!==false && (task.command?.action!=='publish' || result.reply===true))this.p.event(null,'task_reply',result.text);
      if(!result.done && task.command?.action==='publish' && this.now()-task.created_at>20*60_000){this.update(task.id,'needs_review',result);this.message(task.id,'task_attention','Buffer aún no ha confirmado la publicación. Se conservan los posts; consulta /estado o reintenta esta tarea.');}
    }catch(e){this.failTask(task,e,conversation);}
    finally{if(!conversation){this.busy=false;this.p.running=null;}await this.p.notify().catch(()=>{});}
  }
  async start() {
    if(!this.cfg.telegramEnabled)return;
    if(!authorizedTelegram({message:{chat:{id:this.cfg.env.TELEGRAM_CHAT_ID,type:'private'},from:{id:this.cfg.env.TELEGRAM_ALLOWED_USER_ID}}},this.cfg.env) || !this.cfg.env.TELEGRAM_BOT_TOKEN)throw new Deferred('telegram_owner_not_configured');
    this.recover();
    if(!this.store.get('telegram-enabled-since'))this.store.set('telegram-enabled-since',Math.floor(this.now()/1000)*1000);
    await this.api('getMe');
    const webhook=await this.api('getWebhookInfo');if(webhook.url)throw new Deferred('telegram_existing_webhook');
    await this.api('setMyCommands',{commands:[['model','Cambiar agente social: claude o chatgpt'],['ayuda','Cómo dar tareas'],['estado','Estado del sistema'],['tareas','Consultar tareas'],['publicar','Publicar un juego del catálogo'],['buscar','Comprobar un enlace'],['anadir','Añadir juego a la web y a las tres redes'],['reintentar','Reintentar una tarea'],['cancelar','Cancelar una tarea pendiente'],['codex','Hablar con Codex y darle tareas'],['analizar','Analizar cuenta o post público'],['vigilar','Vigilar una cuenta'],['dejar','Dejar de vigilar una cuenta'],['cuentas','Ver cuentas y bloqueos'],['ideas','Ver propuestas editoriales'],['crecimiento','Informe de estrategia social'],['estrategia','Revisar métricas y estrategia'],['seo','Vista previa SEO de un juego'],['respuesta','Borrador de respuesta a comentario']].map(([command,description])=>({command,description}))});
    this.ready=true;this.store.set('telegram-receiver-ready',true);
    if(!this.store.get('telegram-ready-announced-v1')){this.p.event(null,'telegram_ready','Ya estoy listo para recibir órdenes por este chat. Prueba «Estado» o «Publica GTA IV en las tres redes». Solo acepto tareas de tu cuenta. Te avisaré al terminar cada tarea.');this.store.set('telegram-ready-announced-v1',true);}
    await this.p.notify();
    this.timer=setInterval(()=>{void this.tick();},3000);
    while(!this.stopped){try{await this.poll();void this.tick();await this.p.notify();}catch(e){this.store.set('telegram-last-error',{code:e.code || 'telegram_poll_failed',at:this.now()});await new Promise(r=>setTimeout(r,5000));}}
  }
  stop(){this.stopped=true;clearInterval(this.timer);this.ready=false;this.store.set('telegram-receiver-ready',false);}
}
