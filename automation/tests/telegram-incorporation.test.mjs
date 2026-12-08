import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {Pipeline} from '../runtime/pipeline.mjs';
import {Store} from '../runtime/lib/store.mjs';
import {config,NETWORKS,Deferred,Rejected} from '../runtime/lib/config.mjs';
import {TelegramTasks,simpleIntent} from '../runtime/lib/telegram-tasks.mjs';
import {resolveCatalogUrl} from '../runtime/lib/catalog-announcement.mjs';

async function fixture(t) {
 const root=await mkdtemp(resolve(tmpdir(),'xyz-telegram-add-')),store=new Store();
 t.after(async()=>{store.close();await rm(root,{recursive:true,force:true});});
 await mkdir(resolve(root,'src/data'),{recursive:true});
 await writeFile(resolve(root,'catalogo-ps2.json'),'{"games":[],"otherPlatforms":[]}');
 await writeFile(resolve(root,'src/data/other-platforms.json'),'{"games":[]}');
 await writeFile(resolve(root,'src/data/editorial.json'),'{"games":{}}');
 const cfg={...config({}),deployEnabled:true,publishEnabled:true,telegramEnabled:true,telegramPublishEnabled:true,
  env:{TELEGRAM_CHAT_ID:'123',TELEGRAM_ALLOWED_USER_ID:'123',TELEGRAM_BOT_TOKEN:'test-token',BUFFER_API_KEY:'fake-buffer'},
  channels:{instagram:'ig',tiktok:'tt',twitter:'x'},bufferOrganizationId:'org',productionUrl:'https://site.example'};
 const calls={created:[],stages:[],messages:[],deploy:0,production:0},remote={sent:false,pendingDeploy:true};
 const research={eligible:true,reason:'Hosted adaptation',title:'Example Game',launchUrl:'https://game.example/play/',sourceUrl:'https://game.example/',historicPlatforms:['PC'],platformSource:'https://game.example/',variant:'adaptation',edition:'Browser adaptation',requiresAccount:false,requiresOwnFiles:false,actions:[]};
 const repository={snapshot:async()=>root,git:async()=> 'sha',validate:async()=>({sha:'sha',base:'base',id:'g999',slug:'example-game',landingUrl:'https://site.example/en/juego/example-game/'}),
  deploy:async()=>{calls.deploy++;return {sha:'sha'};},production:async()=>{calls.production++;if(remote.pendingDeploy)throw new Deferred('deployment_pending');return {sha:'sha'};}};
 const buffer={channels:async()=>Object.entries(cfg.channels).map(([service,id])=>({service,id})),upload:async()=> 'asset',reconcile:async()=>[],create:async x=>{calls.created.push(x);return{id:'post-'+x.channelId};},get:async id=>({status:remote.sent?'sent':'scheduled',externalLink:'https://social.example/'+id})};
 const p=new Pipeline(cfg,store,{repository,buffer,agents:{ask:async(_provider,_id,name)=>name==='research'?research:{title:research.title,edition:research.edition,genre:'action',aliases:[],summaryEnglish:'Browser adaptation.',hashtags:['ExampleGame']}},
  assertPublicUrl:async()=>{},publicRequest:async()=>({status:200,body:Buffer.from('<title>Example Game browser adaptation</title>Play in the browser')}),browser:async()=>{throw Error('Must never play the game');},media:async()=>({image:'/image.jpg',video:'/video.mp4',rights:{artwork:{credit:''}}}),fetch:async(_u,o)=>{calls.messages.push(JSON.parse(o.body).text);return new Response('{"ok":true}');}});
 const original=p.stage.bind(p);p.stage=async(stage,id)=>{calls.stages.push(stage);return original(stage,id);};
 let clock=Date.now();t.mock.method(Date,'now',()=>clock);
 const bot=new TelegramTasks(p,{now:()=>clock});
 return {root,store,cfg,p,bot,calls,remote,advance:(ms=31_000)=>{clock+=ms;}};
}

test('add commands and a bare game URL route deterministically, while social URLs and negative instructions do not',()=>{
 for(const value of ['/anadir https://game.example/','/añadir https://game.example/','/add@XYZGamesBot https://game.example/','https://game.example/'])assert.equal(simpleIntent(value).action,'add_game');
 for(const value of ['https://www.instagram.com/a/','https://www.tiktok.com/@a','No añadas https://game.example/','Analiza https://game.example/'])assert.equal(simpleIntent(value),null);
 assert.equal(simpleIntent('/buscar https://game.example/').action,'discover');
});
test('owner task follows research through deployed website and three confirmed posts, surviving deployment wait and restart',async t=>{
 const {bot,p,store,calls,remote,advance}=await fixture(t);store.set('telegram-enabled-since',Date.now()-10_000);
 bot.accept([{update_id:1,message:{text:'/anadir https://game.example/play/',date:Math.floor(Date.now()/1000),from:{id:123},chat:{id:123,type:'private'}}}]);
 for(let i=0;i<6;i++){await bot.tick();advance();}
 let task=bot.task(1);assert.equal(task.status,'waiting');assert.equal(store.job(task.job_id).state,'deployed');assert.equal(calls.created.length,0);assert.ok(task.next_at>=store.job(task.job_id).next_at);
 remote.pendingDeploy=false;advance(61_000);
 for(let i=0;i<4;i++){await bot.tick();advance();}
 task=bot.task(1);assert.equal(task.status,'waiting');assert.equal(calls.created.length,3);assert.equal(store.job(task.job_id).state,'publishing');
 advance(25*60_000);await bot.tick();assert.equal(bot.task(1).status,'waiting');
 bot.update(1,'running',bot.task(1).result);bot.recover();remote.sent=true;advance();await bot.tick();
 task=bot.task(1);assert.equal(task.status,'completed');assert.equal(store.job(task.job_id).state,'complete');assert.equal(calls.deploy,1);assert.equal(calls.created.length,3);assert.equal(task.result.posts.length,3);
 assert.equal(store.job(task.job_id).data.evidence.verification,'http_page_only');assert.deepEqual(calls.stages.slice(0,6),['research','verify','implement','validate','deploy','production']);
 assert.equal(calls.messages.length,2);assert.match(calls.messages[0],/Nuevo juego válido/);assert.match(calls.messages[1],/publicado en las tres redes/);
 const repeat=bot.add('same-url','https://game.example/play/');advance();await bot.tick();assert.equal(bot.task(repeat.id).status,'completed');assert.equal(bot.task(repeat.id).job_id,task.job_id);assert.equal(calls.created.length,3);assert.equal(calls.deploy,1);
 assert.equal(p.running,null);
});
test('existing launch or local catalog URL reuses the website and completed social campaign',async t=>{
 const {root,store,bot,calls,remote}=await fixture(t);remote.pendingDeploy=false;
 await writeFile(resolve(root,'catalogo-ps2.json'),JSON.stringify({games:[{title:'Example Game',url:'https://game.example/play/'}],otherPlatforms:[]}));
 await writeFile(resolve(root,'src/data/editorial.json'),'{"games":{"Example Game":{"id":"g1","slug":"example-game","aliases":[]}}}');
 assert.equal(resolveCatalogUrl(root,'https://game.example/play/?utm_source=test','https://site.example').game.title,'Example Game');
 assert.equal(resolveCatalogUrl(root,'https://site.example/juego/example-game','https://site.example').game.title,'Example Game');
 let j=store.insert({sourceUrl:'https://original-source.example/'});j=store.update(j.id,'complete',{research:{title:'Example Game'},production:{sha:'sha'},validated:{landingUrl:'https://site.example/en/juego/example-game/'}});for(const n of NETWORKS)store.savePost(j.id,n,'sent',{postId:n,url:'https://social.example/'+n});
 const task=bot.add('known','/anadir https://site.example/en/juego/example-game/');await bot.tick();assert.equal(bot.task(task.id).status,'completed');assert.equal(bot.task(task.id).job_id,j.id);assert.equal(calls.deploy,0);assert.equal(calls.created.length,0);assert.equal(calls.stages.length,0);
});
test('incorporation respects deploy and publish gates before creating any game job',async t=>{
 const {cfg,store,bot}=await fixture(t);
 for(const key of ['deployEnabled','publishEnabled','telegramPublishEnabled']){cfg[key]=false;const task=bot.add(key,'/anadir https://game.example/play/');await bot.tick();assert.equal(bot.task(task.id).status,'needs_review');assert.equal(store.db.prepare('select count(*) n from jobs').get().n,0);cfg[key]=true;}
});
test('untrusted destinations cannot create a game job or publish anything',async t=>{
 const {p,bot,store,calls}=await fixture(t);p.assertPublicUrl=async()=>{throw new Rejected('private_destination');};
 const task=bot.add('private','/anadir https://127.0.0.1/');await bot.tick();assert.equal(bot.task(task.id).status,'needs_review');assert.equal(store.db.prepare('select count(*) n from jobs').get().n,0);assert.equal(calls.created.length,0);
});
test('exhausted game quota keeps the incorporation waiting and does not complete it early',async t=>{
 const {p,bot,store,calls,advance}=await fixture(t);p.research=async()=>{throw new Deferred('daily_research_budget');};
 const task=bot.add('quota','/anadir https://game.example/play/');await bot.tick();const waiting=bot.task(task.id);assert.equal(waiting.status,'waiting');assert.equal(store.job(waiting.job_id).state,'discovered');assert.equal(waiting.result.stage,'discovered');assert.ok(waiting.next_at>Date.now());advance(25*60_000);await bot.tick();assert.equal(bot.task(task.id).status,'waiting');assert.equal(calls.deploy,0);assert.equal(calls.created.length,0);
});
test('an existing unpublished catalog game retains its task link while website deployment is pending',async t=>{
 const {root,store,bot,calls,remote,advance}=await fixture(t);
 await writeFile(resolve(root,'catalogo-ps2.json'),JSON.stringify({games:[{title:'Example Game',url:'https://game.example/play/'}],otherPlatforms:[]}));
 await writeFile(resolve(root,'src/data/editorial.json'),'{"games":{"Example Game":{"id":"g1","slug":"example-game","genre":"action","aliases":[]}}}');
 const task=bot.add('existing-pending','/anadir https://game.example/play/');await bot.tick();assert.equal(bot.task(task.id).status,'waiting');assert.ok(bot.task(task.id).job_id);assert.equal(calls.deploy,0);assert.equal(calls.created.length,0);
 remote.pendingDeploy=false;remote.sent=true;advance(61_000);await bot.tick();assert.equal(bot.task(task.id).status,'completed');assert.equal(calls.created.length,3);assert.equal(calls.deploy,0);
});
test('cancelling an unposted incorporation stops the underlying pipeline and only a fresh owner request resumes it',async t=>{
 const {bot,store,p,advance}=await fixture(t);const original=bot.add('start','/anadir https://game.example/play/');await bot.tick();const jobId=bot.task(original.id).job_id;
 const cancel=bot.add('stop','/cancelar '+original.id);await bot.tick();assert.equal(bot.task(original.id).status,'cancelled');assert.equal(store.job(jobId).data.lastError.code,'owner_cancelled');await assert.rejects(p.stage('verify',jobId),/job_not_ready_for_stage/);assert.equal(bot.task(cancel.id).status,'completed');
 const fresh=bot.add('resume','https://game.example/play/');advance();await bot.tick();assert.equal(bot.task(fresh.id).job_id,jobId);assert.equal(store.job(jobId).state,'verified');
});
test('cancellation never claims to withdraw already-submitted social publications',async t=>{
 const {bot,store,calls,remote,advance}=await fixture(t);remote.pendingDeploy=false;const task=bot.add('submit','/anadir https://game.example/play/');
 for(let i=0;i<8;i++){await bot.tick();advance();}
 assert.equal(calls.created.length,3);const cancel=bot.add('cancel-submitted','/cancelar '+task.id);await bot.tick();assert.equal(bot.task(task.id).status,'waiting');assert.match(bot.task(cancel.id).result.text,/No se ha cancelado/);assert.equal(store.posts(bot.task(task.id).job_id).length,3);
});

test('temporary research outages beyond three attempts resume and finish without owner retry, even after restart',async t=>{
 const {bot,p,store,calls,remote,advance}=await fixture(t);remote.pendingDeploy=false;remote.sent=true;
 const research=p.research.bind(p);let failures=0;p.research=async job=>{if(failures++<4)throw new Deferred('network_request_failed');return research(job);};
 const task=bot.add('long-outage','https://game.example/play/');
 for(let i=0;i<4;i++){await bot.tick();const current=bot.task(task.id);assert.equal(current.status,'waiting');assert.equal(store.job(current.job_id).state,'discovered');advance(Math.max(31_000,(bot.task(task.id).next_at||0)-Date.now()+1000));}
 bot.recover();for(let i=0;i<10;i++){await bot.tick();advance(Math.max(31_000,(bot.task(task.id).next_at||0)-Date.now()+1000));}
 assert.equal(bot.task(task.id).status,'completed');assert.equal(calls.deploy,1);assert.equal(calls.created.length,3);assert.equal(calls.messages.length,2);
});
test('outages before job creation preserve the Telegram request beyond three failures',async t=>{
 const {bot,p,calls,remote,advance}=await fixture(t);remote.pendingDeploy=false;remote.sent=true;
 const snapshot=p.repository.snapshot;let failures=0;p.repository.snapshot=async(...args)=>{if(failures++<4)throw new Deferred('network_request_failed');return snapshot(...args);};
 const task=bot.add('snapshot-outage','/anadir https://game.example/play/');
 for(let i=0;i<4;i++){await bot.tick();assert.equal(bot.task(task.id).status,'waiting');assert.equal(bot.task(task.id).job_id,null);advance(Math.max(31_000,(bot.task(task.id).next_at||0)-Date.now()+1000));}
 for(let i=0;i<10;i++){await bot.tick();advance(Math.max(31_000,(bot.task(task.id).next_at||0)-Date.now()+1000));}
 assert.equal(bot.task(task.id).status,'completed');assert.equal(calls.created.length,3);
});
test('disconnected channel waits past three attempts and resumes all networks when restored',async t=>{
 const {bot,p,store,calls,remote,advance}=await fixture(t);remote.pendingDeploy=false;remote.sent=true;
 let connected=false;const channels=p.buffer.channels;p.buffer.channels=async()=> (await channels()).map(c=>({...c,isDisconnected:c.service==='instagram'&&!connected}));
 const task=bot.add('channel-outage','https://game.example/play/');
 for(let i=0;i<12;i++){await bot.tick();advance(Math.max(31_000,(bot.task(task.id).next_at||0)-Date.now()+1000));}
 const id=bot.task(task.id).job_id;assert.equal(bot.task(task.id).status,'waiting');assert.equal(store.job(id).state,'creative');assert.ok(store.job(id).attempts.publish>3);assert.equal(calls.created.length,0);
 connected=true;await bot.tick();assert.equal(bot.task(task.id).status,'completed');assert.equal(calls.created.length,3);assert.equal(calls.messages.length,2);
});
test('permanent website validation failures retain the safety gate instead of deploying unchecked data',async t=>{
 const {bot,p,store,calls,advance}=await fixture(t);p.repository.validate=async()=>{throw new Deferred('website_check_failed:test');};
 const task=bot.add('invalid-site','https://game.example/play/');
 for(let i=0;i<8;i++){await bot.tick();advance(Math.max(31_000,(bot.task(task.id).next_at||0)-Date.now()+1000));}
 assert.equal(bot.task(task.id).status,'needs_review');assert.equal(store.job(bot.task(task.id).job_id).state,'needs_review');assert.equal(calls.deploy,0);assert.equal(calls.created.length,0);
});

test('a linked recoverable job moved aside by an older worker resumes automatically with existing progress',async t=>{
 const {bot,store,calls,remote,advance}=await fixture(t);remote.pendingDeploy=false;remote.sent=true;
 const task=bot.add('legacy-outage','https://game.example/play/');await bot.tick();
 const id=bot.task(task.id).job_id;store.update(id,'needs_review',{lastError:{stage:'verify',code:'network_request_failed',at:Date.now()}});
 for(let i=0;i<9;i++){advance();await bot.tick();}
 assert.equal(bot.task(task.id).status,'completed');assert.equal(calls.deploy,1);assert.equal(calls.created.length,3);
});
test('ineligible games remain rejected and never enter automatic publication retries',async t=>{
 const {bot,p,store,calls,advance}=await fixture(t);p.research=async()=>{throw new Rejected('not_eligible_one_click');};
 const task=bot.add('ineligible','https://game.example/play/');await bot.tick();
 for(let i=0;i<5;i++){advance(86_400_000);await bot.tick();}
 assert.equal(store.job(bot.task(task.id).job_id).state,'rejected');assert.equal(calls.created.length,0);assert.equal(calls.deploy,0);assert.equal(calls.messages.length,0);
});
