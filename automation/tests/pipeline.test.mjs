import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { config, STAGES, Deferred } from '../runtime/lib/config.mjs';
import { Store } from '../runtime/lib/store.mjs';
import { Pipeline, parseFeed } from '../runtime/pipeline.mjs';

const research={eligible:true,reason:'Browser port',title:'Example Racing',launchUrl:'https://example.org/play/',sourceUrl:'https://example.org/project/',historicPlatforms:['PC'],platformSource:'https://example.org/project/',variant:'adaptation',edition:'Verified browser adaptation',requiresAccount:false,requiresOwnFiles:false,actions:[{kind:'press',selector:'',value:'Enter'}]};
const implementation={title:research.title,edition:research.edition,genre:'racing',aliases:['Example Racer'],summaryEnglish:'Browser adaptation.',hashtags:['ExampleRacing']};
async function fixture(t,overrides={}) {
  const dir=await mkdtemp(resolve(tmpdir(),'xyz-pipeline-'));
  await mkdir(resolve(dir,'config'));
  await writeFile(resolve(dir,'config/inbox.json'),JSON.stringify([{title:'Example Racing',sourceUrl:research.sourceUrl,url:research.launchUrl}]));
  const cfg={...config({XYZ_STATE_DIR:dir,XYZ_DEPLOY_ENABLED:'true',XYZ_PUBLISH_ENABLED:'true'}),sources:[],
    channels:{instagram:'ig',twitter:'x',tiktok:'tt'},bufferOrganizationId:'org',
    env:{GITHUB_TOKEN:'secret-github-value',BUFFER_API_KEY:'secret-buffer-value',TELEGRAM_BOT_TOKEN:'secret-telegram-value',TELEGRAM_CHAT_ID:'123'},...overrides};
  const store=new Store(resolve(dir,'pipeline.sqlite')), calls={created:[],uploads:[],messages:[],production:0,retried:[]};
  const buffer={
    channels:async()=>Object.entries(cfg.channels).map(([service,id])=>({service,id,isDisconnected:false,isLocked:false,isQueuePaused:false})),
    upload:async file=>{calls.uploads.push(file);return `asset-${calls.uploads.length}`;},
    create:async input=>{calls.created.push(input);return {id:`post-${input.channelId}`,status:'scheduled'};},
    get:async id=>({id,status:'sent',externalLink:`https://example.org/${id}`}),
    reconcile:async()=>[], retry:async id=>{calls.retried.push(id);return{id,status:'scheduled'};},
  };
  const repository={snapshot:async()=>null,validate:async()=>({root:dir,base:'base',sha:'sha',id:'g999',slug:'example-racing',landingUrl:'https://xyzgamesonline.com/en/juego/example-racing/'}),
    deploy:async()=>{if(!cfg.deployEnabled)throw new Deferred('deployment_disabled');return{sha:'sha'};},
    production:async()=>{calls.production++;return{sha:'sha',checkedAt:new Date().toISOString()};},
  };
  const agents={ask:async provider=>provider==='codex'?research:implementation};
  const p=new Pipeline(cfg,store,{buffer,repository,agents,
    browser:async()=>({result:'pass',date:'2026-12-04',checkedAt:new Date().toISOString(),url:research.launchUrl,finalUrl:research.launchUrl,browser:'Chromium',device:'Linux',notes:'Gameplay responds to keyboard.'}),
    media:async()=>({image:'/state/media/test.jpg',video:'/state/media/test.mp4',rights:{artwork:{credit:''},music:null}}),
    assertPublicUrl:async()=>true,publicRequest:async()=>({status:200,body:Buffer.from('Example Racing browser game')}),
    fetch:async(_url,opts)=>{calls.messages.push(JSON.parse(opts.body));return new Response('{"ok":true}');},
  });
  // Research's catalog lookup is tested separately against the real catalog below.
  p.research=async()=>research;
  t.after(async()=>{store.close();await rm(dir,{recursive:true,force:true});});
  return {p,cfg,store,calls,buffer,repository,dir};
}
async function through(p,last) {
  for(const stage of STAGES){await p.stage(stage);if(stage===last)break;}
}

test('complete cycle persists game, uploads two assets, publishes three networks and confirms before reporting completion',async t=>{
  const {p,store,calls}=await fixture(t);
  await through(p,'notify');
  const job=store.jobs(['complete'])[0];
  assert.ok(job);
  assert.equal(calls.created.length,3);
  assert.equal(calls.uploads.length,2);
  assert.equal(calls.production,2,'production is checked after deployment and again before posting');
  assert.equal(store.posts(job.id).every(p=>p.state==='sent'),true);
  assert.equal(calls.created.find(p=>p.channelId==='ig').metadata.instagram.type,'reel');
  assert.deepEqual(calls.created.map(p=>p.channelId).sort(),['ig','tt','x']);
  assert.equal(calls.created.every(p=>p.schedulingType==='automatic' && p.needsApproval===false),true);
  assert.equal(calls.messages.length,2,'only valid game and combined publication milestones');
  assert.ok(calls.messages.some(m=>m.text.includes('Nuevo juego válido')));
  assert.ok(calls.messages.some(m=>m.text.includes('publicado en las tres redes')));
  assert.equal(calls.messages.some(m=>/secret-/.test(m.text)),false);
  await p.stage('publish');await p.stage('monitor');await p.notify();
  assert.equal(calls.created.length,3,'another cycle cannot duplicate completed posts');
});
test('discovery deduplicates persisted sources across cycles',async t=>{
  const {p,store}=await fixture(t);
  await p.discover();await p.discover();
  assert.equal(store.jobs(['discovered'],100).length,1);
  assert.equal(store.pendingEvents(100).filter(x=>x.action==='discovered').length,1);
});
test('a pending delivery yields to another game instead of monopolizing monitoring',async t=>{
  const {p,store,buffer}=await fixture(t);
  await through(p,'publish');
  const first=store.jobs(['publishing'])[0];
  const second=store.insert({title:'Second Game',sourceUrl:'https://example.org/second/'});
  store.update(second.id,'publishing',{...first.data,research:{...research,title:'Second Game'}});
  for(const post of store.posts(first.id))store.savePost(second.id,post.network,'submitted',{...post.data,postId:'second-'+post.data.postId});
  store.db.prepare('UPDATE jobs SET updated_at=? WHERE id=?').run(1,first.id);
  store.db.prepare('UPDATE jobs SET updated_at=? WHERE id=?').run(2,second.id);
  buffer.get=async id=>({id,status:id.startsWith('second-')?'sent':'scheduled'});
  await p.stage('monitor');
  assert.equal(store.job(first.id).state,'publishing');
  await p.stage('monitor');
  assert.equal(store.job(second.id).state,'complete');
});
test('exhausted social delivery moves aside and retries retain the existing provider ID',async t=>{
  const {p,store,buffer,calls}=await fixture(t);
  await through(p,'publish');
  const job=store.jobs(['publishing'])[0], post=store.post(job.id,'instagram');
  store.savePost(job.id,'instagram','submitted',{...post.data,retries:p.cfg.maxAttemptsPerStage});
  buffer.get=async id=>({id,status:id===post.data.postId?'error':'sent'});
  await p.stage('monitor');
  assert.equal(store.job(job.id).state,'needs_review');
  p.retryJob(job.id);
  await p.stage('publish');await p.stage('monitor');
  assert.equal(calls.created.length,3,'no new announcements on retry');
  assert.deepEqual(calls.retried,[post.data.postId]);
  buffer.get=async id=>({id,status:'sent'});
  await p.stage('monitor');
  assert.equal(store.job(job.id).state,'complete');
});
test('legacy YouTube configuration and pending posts cannot publish or block the three active networks',async t=>{
  const {p,cfg,store,calls,buffer}=await fixture(t);
  cfg.channels.youtube='old-youtube';
  await through(p,'publish');
  const job=store.jobs(['publishing'])[0];
  store.savePost(job.id,'youtube','submitted',{postId:'old-youtube-post'});
  const queried=[];
  buffer.get=async id=>{queried.push(id);return{id,status:'sent',externalLink:`https://example.org/${id}`};};
  await p.stage('monitor');
  assert.equal(calls.created.length,3);
  assert.equal(calls.created.some(x=>x.channelId==='old-youtube'),false);
  assert.equal(queried.includes('old-youtube-post'),false);
  assert.equal(store.job(job.id).state,'complete');
});
test('loading old persisted settings drops YouTube while retaining the other channel IDs',async t=>{
  const {dir}=await fixture(t);
  await writeFile(resolve(dir,'config/settings.json'),JSON.stringify({channels:{instagram:'ig',twitter:'x',tiktok:'tt',youtube:'old-youtube'}}));
  assert.deepEqual(config({XYZ_STATE_DIR:dir}).channels,{instagram:'ig',twitter:'x',tiktok:'tt'});
});
test('unconfirmed production never reaches media or publication',async t=>{
  const {p,repository,calls,store}=await fixture(t);
  repository.production=async()=>{throw new Deferred('deployment_pending');};
  await through(p,'publish');
  assert.equal(calls.created.length,0);assert.equal(calls.uploads.length,0);
  assert.equal(store.jobs(['deployed']).length,0,'retry backoff removes the job from currently eligible work');
  assert.equal(store.summary().jobs.find(x=>x.state==='deployed').count,1);
});
test('disabled publishing is a hard gate, with no external asset upload',async t=>{
  const {p,calls,store}=await fixture(t,{publishEnabled:false});
  await through(p,'publish');
  assert.equal(calls.created.length,0);assert.equal(calls.uploads.length,0);
  assert.equal(store.summary().jobs.find(x=>x.state==='creative').count,1);
});
test('ambiguous create timeout is reconciled and is never retried as a fresh post',async t=>{
  const {p,buffer,calls,store}=await fixture(t);
  const original=buffer.create;
  buffer.create=async input=>{if(input.channelId==='ig'){calls.created.push(input);throw new Deferred('buffer_transport_unknown');}return original(input);};
  await through(p,'publish');
  let job=store.jobs(['publishing'])[0];
  assert.equal(store.post(job.id,'instagram').state,'uncertain');
  await p.stage('publish');await p.stage('monitor');
  assert.equal(calls.created.length,3);
  buffer.reconcile=async()=>[{id:'post-ig'}];
  await p.stage('monitor');
  assert.equal(store.post(job.id,'instagram').state,'sent');
  assert.equal(store.job(job.id).state,'complete');
  assert.equal(calls.created.length,3);
});
test('a provider delivery failure retries the existing post ID',async t=>{
  const {p,buffer,calls,store}=await fixture(t);
  await through(p,'publish');
  buffer.get=async id=>({id,status:id==='post-ig'?'error':'sent'});
  await p.stage('monitor');
  assert.deepEqual(calls.retried,['post-ig']);
  assert.equal(calls.created.length,3);
  await p.stage('monitor');assert.equal(calls.retried.length,1,'retry delay is respected');
});
test('a remote announcement found before create is reused after restoring an older ledger',async t=>{
  const {p,buffer,calls,store}=await fixture(t);
  buffer.reconcile=async channel=>channel==='ig'?[{id:'already-on-instagram'}]:[];
  await through(p,'monitor');
  assert.equal(calls.created.length,2);
  const job=store.jobs(['complete'])[0];
  assert.equal(store.post(job.id,'instagram').data.postId,'already-on-instagram');
});
test('a definitely rejected creation can retry without resending the other two networks',async t=>{
  const {p,buffer,calls,store}=await fixture(t);
  const original=buffer.create;
  buffer.create=async input=>{if(input.channelId==='ig'){calls.created.push(input);const e=new Deferred('buffer_post_rejected');e.definitelyRejected=true;throw e;}return original(input);};
  await through(p,'publish');
  const job=store.jobs(['publishing'])[0], post=store.post(job.id,'instagram');
  assert.equal(post.state,'rejected');
  store.savePost(job.id,'instagram','rejected',{...post.data,retryAt:0});
  buffer.create=original;
  await p.stage('publish');await p.stage('monitor');
  assert.equal(calls.created.length,4);
  assert.equal(store.job(job.id).state,'complete');
});
test('restart converts an in-flight create into uncertain rather than enabling a duplicate',async t=>{
  const {store}=await fixture(t);
  const job=store.insert({title:'Example',sourceUrl:research.sourceUrl});
  store.savePost(job.id,'instagram','creating',{channelId:'ig',text:'Example',startedAt:Date.now()});
  const op=store.operationStart('publish');store.recover();
  assert.equal(store.post(job.id,'instagram').state,'uncertain');
  assert.equal(store.operation(op).status,'interrupted');
});
test('Telegram outbox survives provider failure and does not mark events delivered',async t=>{
  const {p,store}=await fixture(t);
  store.event(null,'task_reply','Example');
  p.fetch=async()=>new Response('{"ok":false}',{status:500});
  assert.equal((await p.notify()).delivered,0);
  assert.equal(store.summary().pendingNotifications,1);
});
test('RSS parser supports RSS/Atom and rejects external XML entities',()=>{
  assert.equal(parseFeed('<rss><item><title>A &amp; B</title><link>https://example.org/game</link></item></rss>')[0].title,'A & B');
  assert.equal(parseFeed('<feed><entry><title>A</title><link href="https://example.org/a"/></entry></feed>')[0].sourceUrl,'https://example.org/a');
  assert.throws(()=>parseFeed('<!DOCTYPE a><rss/>'),/unsupported_feed/);
});

test('automatic verification opens only the launch page and never invokes gameplay',async t=>{
 const {p,store}=await fixture(t);await p.discover();await p.stage('research');
 p.browser=async()=>{throw new Error('Gameplay must not be started');};
 await p.stage('verify');const job=store.jobs(['verified'])[0];
 assert.equal(job.data.evidence.result,'page_accessible');assert.equal(job.data.evidence.verification,'http_page_only');
});
test('specific-job stages cannot skip required state or process another candidate',async t=>{
 const {p,store}=await fixture(t);await p.discover();const job=store.jobs(['discovered'])[0];
 await assert.rejects(p.stage('verify',job.id),/job_not_ready_for_stage/);
 await p.stage('research',job.id);assert.equal(store.job(job.id).state,'researched');
});
test('configured project discovery produces a real candidate from GitHub metadata without browser interaction',async t=>{
 const {p,store}=await fixture(t);p.cfg.sources=[{type:'github-project',repository:'example/browser-game'}];
 p.cfg.maxNewCandidatesPerDiscovery=5;
 p.publicJson=async url=>{assert.equal(url,'https://api.github.com/repos/example/browser-game');return {name:'Browser Game',full_name:'example/browser-game',html_url:'https://github.com/example/browser-game',homepage:'https://example.org/play/',description:'Hosted browser edition',pushed_at:'2026-12-05'};};
 await p.discover();assert.ok(store.db.prepare('SELECT id FROM jobs WHERE source_key=?').get('https://github.com/example/browser-game'));
});

test('research reads linked project documentation before judging a hosted demo against local build instructions',async t=>{
 const {p,store,dir}=await fixture(t);const {copyFile}=await import('node:fs/promises');
 await mkdir(resolve(dir,'src/data'),{recursive:true});
 for(const f of ['catalogo-ps2.json','src/data/other-platforms.json','src/data/editorial.json'])await copyFile(resolve(import.meta.dirname,'../..',f),resolve(dir,f));
 p.repository.snapshot=async()=>dir;
 p.publicJson=async url=>url.endsWith('/readme')?{content:Buffer.from('Build locally by installing development tools. Hosted demo: https://example.org/demo/').toString('base64')}:{homepage:'https://example.org/demo/'};
 p.publicRequest=async url=>({status:200,body:Buffer.from(url==='https://example.org/demo/'?'<a href="https://blog.example.org/project">Read more</a>':url==='https://blog.example.org/project'?'Hosted shareware demo of Example Racing for PC; no own game data needed.':'Project page')});
 let prompt='';p.agents.ask=async(_provider,_id,_name,text)=>{prompt=text;return research;};
 const job=store.insert({title:'Example Racing',sourceUrl:'https://github.com/example/game',repository:'example/game'});
 const result=await Pipeline.prototype.research.call(p,job);
 assert.equal(result.eligible,true);assert.match(prompt,/Hosted shareware demo of Example Racing for PC/);assert.match(prompt,/https:\/\/blog.example.org\/project/);
});

test('minimal launch metadata gets one primary-source web research pass without playing or changing the requested URL',async t=>{
 const {p,store,dir}=await fixture(t);const {copyFile}=await import('node:fs/promises');
 await mkdir(resolve(dir,'src/data'),{recursive:true});
 for(const f of ['catalogo-ps2.json','src/data/other-platforms.json','src/data/editorial.json'])await copyFile(resolve(import.meta.dirname,'../..',f),resolve(dir,f));
 p.repository.snapshot=async()=>dir;
 const job=store.insert({title:'example.org',url:research.launchUrl,sourceUrl:research.launchUrl});
 const calls=[];p.agents.ask=async(...args)=>{calls.push(args);return calls.length===1?{...research,eligible:false,reason:'Missing edition/platform documentation',historicPlatforms:[],platformSource:'',edition:'Unverified'}:{...research,actions:[]};};
 const fetched=[];p.publicRequest=async url=>{fetched.push(url);return{status:200,body:Buffer.from('Public project documentation')};};
 const result=await Pipeline.prototype.research.call(p,job);
 assert.equal(result.eligible,true);assert.equal(calls.length,2);
 assert.equal(calls[1][2],'research-web');assert.deepEqual(calls[1][6],{webSearch:true});
 assert.match(calls[1][3],/never start or play/);assert.match(calls[1][3],/primary-source citation/);
 assert.ok(fetched.includes(research.platformSource));assert.equal(result.launchUrl,job.data.url);
});
test('research does not use metadata search to override an explicit account or own-files requirement',async t=>{
 for(const field of ['requiresAccount','requiresOwnFiles']){
  const {p,store}=await fixture(t);let calls=0;
  p.agents.ask=async()=>{calls++;return{...research,eligible:false,historicPlatforms:[],platformSource:'',edition:'Unverified',[field]:true};};
  const job=store.insert({title:'Example',sourceUrl:research.launchUrl});
  await assert.rejects(Pipeline.prototype.research.call(p,job),/not_eligible_one_click/);assert.equal(calls,1);
 }
});
test('fallback research rejects a substituted game URL and stops after one unresolved search',async t=>{
 for(const substitution of [true,false]){
  const {p,store}=await fixture(t);let calls=0;
  p.agents.ask=async()=>{calls++;return{...research,eligible:false,historicPlatforms:[],platformSource:'',edition:'Unverified',launchUrl:calls===2&&substitution?'https://example.net/another-game/':research.launchUrl};};
  const job=store.insert({title:'Example',sourceUrl:research.launchUrl});
  await assert.rejects(Pipeline.prototype.research.call(p,job),substitution?/research_launch_identity_mismatch/:/not_eligible_one_click/);assert.equal(calls,2);
 }
});
