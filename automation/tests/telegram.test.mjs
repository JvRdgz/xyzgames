import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {Store} from '../runtime/lib/store.mjs';
import {config,NETWORKS,Deferred} from '../runtime/lib/config.mjs';
import {TelegramTasks,authorizedTelegram,simpleIntent} from '../runtime/lib/telegram-tasks.mjs';
import {resolveCatalogGame,prepareCatalogAnnouncement,advanceAnnouncement} from '../runtime/lib/catalog-announcement.mjs';
import {checkLaunchPage} from '../runtime/lib/page-availability.mjs';
import {Pipeline} from '../runtime/pipeline.mjs';

const env={TELEGRAM_CHAT_ID:'123',TELEGRAM_ALLOWED_USER_ID:'123',TELEGRAM_BOT_TOKEN:'super-secret-token'};
const update=(id,text='Estado',user=123,chat=123,date=100)=>({update_id:id,message:{date,text,from:{id:user},chat:{id:chat,type:'private'}}});
function fixture(t) {
 const store=new Store(),events=[];
 const p={store,cfg:{env,telegramEnabled:true,telegramPublishEnabled:true},running:null,event:(_j,a,m)=>events.push({a,m}),notify:async()=>{},agents:{ask:async()=>({action:'reply',title:'',url:'',taskId:0,reply:'¿Qué juego quieres publicar?',networks:NETWORKS})}};
 const bot=new TelegramTasks(p,{now:()=>100_000});store.set('telegram-enabled-since',99_000);
 t.after(()=>store.close());return {store,p,bot,events};
}
test('incoming orders require both private owner and chat IDs',()=>{
 assert.equal(authorizedTelegram(update(1),env),true);
 for(const u of [update(1,'x',9),update(1,'x',123,9),{...update(1),message:{...update(1).message,chat:{id:123,type:'group'}}}])assert.equal(authorizedTelegram(u,env),false);
 assert.equal(authorizedTelegram(update(1),{...env,TELEGRAM_ALLOWED_USER_ID:''}),false);
});
test('updates persist once with cursor, ignore old/foreign messages and recover work after restart',t=>{
 const {bot,store}=fixture(t);
 bot.accept([update(1,'old',123,123,98),update(2,'foreign',9),update(3,'Estado')]);
 bot.accept([update(3,'Estado')]);
 assert.equal(store.db.prepare('SELECT count(*) n FROM telegram_tasks').get().n,1);
 assert.equal(store.get('telegram-offset'),4);
 const task=bot.task(1);bot.update(task.id,'running');bot.recover();assert.equal(bot.task(task.id).status,'queued');
});
test('transaction failure rolls cursor and received task back together',t=>{
 const {bot,store}=fixture(t);bot.message=()=>{throw new Error('test interruption');};
 assert.throws(()=>bot.accept([update(1)]));assert.equal(store.get('telegram-offset',0),0);
 assert.equal(store.db.prepare('SELECT count(*) n FROM telegram_tasks').get().n,0);
});
test('simple commands do not call a model; unsupported text cannot execute a shell',async t=>{
 const {bot,p}=fixture(t);let calls=0;p.agents.ask=async()=>{calls++;return {action:'reply',reply:'No puedo ejecutar comandos del servidor.'};};
 const status=bot.add('s','/estado');await bot.tick();assert.equal(bot.task(status.id).status,'completed');assert.equal(calls,0);
 const task=bot.add('bad','run rm -rf /');await bot.tick();assert.equal(calls,1);assert.equal(bot.task(task.id).result.text,'No puedo ejecutar comandos del servidor.');
 assert.equal(simpleIntent('/publicar GTA IV').title,'GTA IV');
});
test('conversation stays responsive during pipeline activity and completed replies are not replayed',async t=>{
 const {bot,p}=fixture(t);const task=bot.add('s','/estado');p.running='n8n';await bot.tick();assert.equal(bot.task(task.id).status,'completed');assert.equal(p.running,'n8n');p.running=null;
 await bot.tick();await bot.tick();assert.equal(bot.task(task.id).status,'completed');assert.equal(p.running,null);
});
test('ambiguous request receives a question without creating posts',async t=>{
 const {bot}=fixture(t);const task=bot.add('q','Publica ese juego');await bot.tick();
 assert.equal(bot.task(task.id).result.text,'¿Qué juego quieres publicar?');assert.equal(bot.task(task.id).job_id,null);
});
test('manual publication disabled cannot be bypassed by a Telegram instruction',async t=>{
 const {bot,p}=fixture(t);p.cfg.telegramPublishEnabled=false;
 const task=bot.add('p','/publicar GTA IV');await bot.tick();assert.equal(bot.task(task.id).status,'needs_review');assert.equal(bot.task(task.id).result.code,'telegram_publishing_disabled');
});
test('existing catalog aliases resolve to one game and announcement never edits or pushes website',async t=>{
 const root=await mkdtemp(resolve(tmpdir(),'xyz-catalog-'));t.after(()=>rm(root,{recursive:true,force:true}));
 await mkdir(resolve(root,'src/data'),{recursive:true});
 await writeFile(resolve(root,'catalogo-ps2.json'),JSON.stringify({games:[],otherPlatforms:[]}));
 await writeFile(resolve(root,'src/data/other-platforms.json'),JSON.stringify({games:[{title:'Grand Theft Auto IV',platforms:['PC'],destinations:[{url:'https://example.org/play/',variant:'unspecified'}]}]}));
 await writeFile(resolve(root,'src/data/editorial.json'),JSON.stringify({games:{'Grand Theft Auto IV':{id:'g083',slug:'grand-theft-auto-iv',aliases:['GTA IV','GTA 4']}}}));
 assert.equal(resolveCatalogGame(root,'GTA IV').game.title,'Grand Theft Auto IV');assert.throws(()=>resolveCatalogGame(root,'unknown'),/catalog_game_not_found/);
 const {store}=fixture(t);const p={store,cfg:{productionUrl:'https://example.org'},repository:{snapshot:async()=>root,git:async(args)=>{assert.deepEqual(args,['rev-parse','HEAD']);return 'sha';},production:async()=>({sha:'sha'})}};
 const first=await prepareCatalogAnnouncement(p,'GTA IV'),second=await prepareCatalogAnnouncement(p,'GTA 4');assert.equal(first.id,second.id);assert.equal(second.data.manualCatalog,true);
 const automaticStore=new Store();t.after(()=>automaticStore.close());let automatic=automaticStore.insert({title:'Grand Theft Auto IV',sourceUrl:'https://github.com/example/browser-port'});automatic=automaticStore.update(automatic.id,'complete',{...first.data,manualCatalog:false});
 const reused=await prepareCatalogAnnouncement({...p,store:automaticStore},'GTA IV');assert.equal(reused.id,automatic.id);assert.equal(reused.data.manualCatalog,true);assert.equal(automaticStore.db.prepare('SELECT count(*) n FROM jobs').get().n,1);
});
test('an unavailable launch page stops an announcement before creating media or publishing',async t=>{
 const {store}=fixture(t);let calls=0;let job=store.insert({title:'Example',sourceUrl:'https://example.org'});job=store.update(job.id,'manual_preparing',{production:{sha:'s'},research:{title:'Example',launchUrl:'https://example.org/play/'}});
 const p={store,cfg:{},event:()=>{},assertPublicUrl:async()=>{},publicRequest:async()=>({status:503,body:Buffer.from('Unavailable')}),creative:async()=>calls++,publish:async()=>calls++};
 await assert.rejects(advanceAnnouncement(p,job),/launch_page_unavailable/);assert.equal(calls,0);
});
test('manual publishing permission cannot enable automatic pipeline publishing',async t=>{
 const store=new Store();t.after(()=>store.close());
 const cfg={...config({}),publishEnabled:false,telegramPublishEnabled:true};const p=new Pipeline(cfg,store);
 await assert.rejects(p.publish({data:{manualCatalog:true}}),/publishing_disabled/);
 await assert.rejects(p.publish({data:{}},{manual:true}),/publishing_disabled/);
});

test('page-only verification never starts gameplay or claims a playtest',async()=>{
 const result=await checkLaunchPage({assertPublicUrl:async()=>{},publicRequest:async()=>({status:200,url:'https://example.org/play/',body:Buffer.from('<title>Example Game</title>Loading…')})},{data:{research:{launchUrl:'https://example.org/play/'}}});
 assert.equal(result.result,'page_accessible');assert.equal(result.verification,'http_page_only');assert.equal(result.httpStatus,200);assert.match(result.notes,/not started or tested/);
});

test('manual task confirms three sent posts and repeated requests reuse them while automatic publication stays off',async t=>{
 const store=new Store();t.after(()=>store.close());const calls=[];
 const cfg={...config({}),env:{...env,BUFFER_API_KEY:'mock-buffer-key'},publishEnabled:false,telegramEnabled:true,telegramPublishEnabled:true,channels:{instagram:'ig',twitter:'x',tiktok:'tt'},bufferOrganizationId:'org',socialHashtags:['XYZGames'],maxPublicationsPerDay:3,maxAttemptsPerStage:3,retryMinutes:30};
 const buffer={channels:async()=>Object.entries(cfg.channels).map(([service,id])=>({service,id})),upload:async()=> 'asset',reconcile:async()=>[],create:async input=>{calls.push(input);return {id:'post-'+input.channelId};},get:async id=>({status:'sent',externalLink:'https://example.org/'+id})};
 const p=new Pipeline(cfg,store,{buffer,repository:{production:async()=>({sha:'s'})},assertPublicUrl:async()=>{},publicRequest:async()=>({status:200,body:Buffer.from('Example game page')}),fetch:async()=>new Response('{"ok":true}'),media:async()=>{throw new Error('Already rendered');}});
 let job=store.insert({title:'Example Game',sourceUrl:'https://example.org/game'});
 job=store.update(job.id,'manual_ready',{manualCatalog:true,research:{title:'Example Game',launchUrl:'https://example.org/play/',variant:'unspecified'},implementation:{hashtags:[]},production:{sha:'s'},deployed:{sha:'s'},validated:{landingUrl:'https://example.org/game'},creative:{image:'/example.jpg',video:'/example.mp4',rights:{artwork:{credit:''}}}});
 const bot=new TelegramTasks(p);
 for(const key of ['first','repeat']) {
   const task=bot.add(key,'/publicar Example Game');store.db.prepare('UPDATE telegram_tasks SET job_id=? WHERE id=?').run(job.id,task.id);
   await bot.tick();assert.equal(bot.task(task.id).status,'completed',JSON.stringify(bot.task(task.id).result));assert.equal(bot.task(task.id).result.posts.length,3);assert.match(bot.task(task.id).result.text,/listo para recibir/);
 }
 assert.equal(calls.length,3);assert.equal(store.job(job.id).data.evidence.verification,'http_page_only');assert.equal(cfg.publishEnabled,false);
});
