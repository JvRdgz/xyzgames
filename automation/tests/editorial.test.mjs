import test from 'node:test';
import assert from 'node:assert/strict';
import {localDay,chooseDailyGame,dailyCatalog} from '../runtime/lib/editorial.mjs';
import {socialTarget,extractSocialPosts,SocialWatch} from '../runtime/lib/social-watch.mjs';
import {caption} from '../runtime/lib/media.mjs';
import {Store} from '../runtime/lib/store.mjs';
import {nextState} from '../../.github/scripts/external-monitor.mjs';
test('Madrid calendar follows DST and uses local daily identity',()=>{assert.deepEqual(localDay(new Date('2026-07-01T22:30:00Z')),{day:'2026-07-02',hour:0});assert.deepEqual(localDay(new Date('2026-12-01T23:30:00Z')),{day:'2026-12-02',hour:0});});
test('daily selection avoids recently promoted titles and rotates oldest first',()=>{const games=['A','B','C'].map(title=>({title,url:'https://example.org'})),e=Object.fromEntries(games.map(g=>[g.title,{slug:g.title}])),now=100*86400000;assert.equal(chooseDailyGame(games,e,[{title:'A',at:now-1000},{title:'B',at:now-10*86400000}],now).title,'C');});
test('daily completed slot is idempotent and skips other work',async t=>{const store=new Store();t.after(()=>store.close());store.set('daily-catalog:2026-12-06',{complete:true,jobId:'one'});const p={store,cfg:{dailyCatalogEnabled:true,publishEnabled:true,editorialTimezone:'Europe/Madrid',dailyCatalogHour:12}};assert.equal((await dailyCatalog(p,{now:new Date('2026-12-06T15:00:00Z')})).jobId,'one');});
test('public social targets reject private destinations and malformed account paths',()=>{assert.equal(socialTarget('https://www.tiktok.com/@abc/video/123').profile,false);assert.equal(socialTarget('https://instagram.com/abc/').profile,true);for(const u of ['http://instagram.com/abc','https://127.0.0.1/','https://instagram.com/accounts/login/','https://evil.com/@abc','https://www.tiktok.com/@a?x=y#z']) {if(u.includes('?'))assert.equal(socialTarget(u).url,'https://www.tiktok.com/@a');else assert.throws(()=>socialTarget(u));}});
test('hydration extracts source captions but login pages are unavailable, not empty feeds',async t=>{const target=socialTarget('https://www.tiktok.com/@abc');const html='<script type="application/json">'+JSON.stringify({items:[{id:'123',desc:'Browser edition released',author:{uniqueId:'abc'},createTime:1700000000},{id:'456',desc:'Unrelated',author:{uniqueId:'other'},createTime:1700000000}]})+'</script>';assert.equal(extractSocialPosts(html,target).length,1);const store=new Store();t.after(()=>store.close());const w=new SocialWatch({store,cfg:{},publicRequest:async()=>({status:200,body:Buffer.from('<title>TikTok</title>Log in')})});await assert.rejects(w.read(target.url),/social_posts_unavailable/);});
test('watch list persists and can be disabled without deleting history',t=>{const store=new Store();t.after(()=>store.close());const w=new SocialWatch({store,cfg:{}});w.watch('https://instagram.com/abc');w.watch('https://instagram.com/abc',false);assert.equal(w.list().length,1);assert.equal(w.list()[0].enabled,0);});
test('daily captions distinguish existing catalog and daily date from new releases',()=>{const j={data:{socialCampaign:{kind:'daily',day:'2026-12-06'},research:{title:'Doom',variant:'demo'},implementation:{hashtags:[]},validated:{landingUrl:'https://example.org/game'},creative:{rights:{artwork:{credit:''}}}}};const s=caption(j,{socialHashtags:[]},'twitter');assert.match(s,/Today's pick/);assert.doesNotMatch(s,/is now/);assert.match(s,/2026-12-06/);});
test('external monitor confirms failures, deduplicates alerts, reports recovery',()=>{const a=nextState({},false,1000);assert.equal(a.alert,null);const b=nextState(a.state,false,2000);assert.equal(b.alert,'down');const c=nextState(b.state,false,3000);assert.equal(c.alert,null);const d=nextState(c.state,true,4000);assert.equal(d.alert,'recovery');assert.equal(nextState(d.state,true).alert,null);});
test('new-game and catalog campaigns have independent daily admission budgets',async t=>{
 const {Pipeline}=await import('../runtime/pipeline.mjs');const store=new Store();t.after(()=>store.close());
 const cfg={publishEnabled:true,env:{TELEGRAM_BOT_TOKEN:'t',TELEGRAM_CHAT_ID:'1'},maxPublicationsPerDay:3};
 const p=new Pipeline(cfg,store,{repository:{production:async()=>({sha:'s'})}});p.checkChannels=async()=>[];
 const make=(key,campaign)=>{let j=store.insert({title:key,sourceUrl:'https://example.org/'+key});return store.update(j.id,'creative',{socialCampaign:campaign,production:{sha:'s'},deployed:{sha:'s'},evidence:{checkedAt:new Date().toISOString()}});};
 for(const name of ['a','b','c'])await p.publish(make(name));
 await p.publish(make('daily',{kind:'daily',day:'2026-12-06'}));
 await assert.rejects(p.publish(make('d')),/daily_publication_budget/);
 await assert.rejects(p.publish(make('daily2',{kind:'daily',day:'2026-12-06'})),/daily_publication_budget/);
});
test('social analysis deduplicates items and rejects invented source URLs',async t=>{
 const store=new Store();t.after(()=>store.close());let calls=0;
 const html='<script>'+JSON.stringify({id:'123',desc:'Doom browser edition',author:{uniqueId:'abc'},createTime:1700000000})+'</script>';
 const p={store,cfg:{env:{},maxSocialPostsPerAnalysis:4,maxSocialAnalysesPerDay:4},publicRequest:async()=>({status:200,body:Buffer.from(html)}),agents:{ask:async()=>{calls++;return {summary:'Demo apta para investigar',ideas:[{sourceUrl:'https://www.tiktok.com/@abc/video/123',relevant:true,reasonSpanish:'Verificar edición',gameTitle:'Doom',draftEnglish:'Discover browser games',needsVerification:true}]};}}};
 const w=new SocialWatch(p);assert.equal((await w.analyze('https://www.tiktok.com/@abc',{onlyNew:true})).count,1);assert.equal((await w.analyze('https://www.tiktok.com/@abc',{onlyNew:true})).count,0);assert.equal(calls,1);
 p.agents.ask=async()=>({summary:'bad',ideas:[{sourceUrl:'https://evil.org',relevant:true}]});await assert.rejects(w.analyze('https://www.tiktok.com/@abc'),/analysis_source_mismatch/);
});
test('index fallback is explicit partial evidence and rejects other authors',async t=>{
 const store=new Store();t.after(()=>store.close());let options;
 const w=new SocialWatch({store,cfg:{socialIndexedSearchEnabled:true},publicRequest:async()=>({status:403}),agents:{ask:async(...a)=>{options=a[6];return {summary:'Partial index',posts:[{url:'https://www.tiktok.com/@abc/video/123',text:'Browser game',author:'abc',publishedAt:''},{url:'https://www.tiktok.com/@other/video/456',text:'Other author',author:'other',publishedAt:''}]};}}});
 const r=await w.read('https://www.tiktok.com/@abc');assert.equal(r.posts.length,1);assert.equal(r.posts[0].publishedAt,null);assert.equal(r.posts[0].provenance,'public_search_index_partial');assert.equal(options.webSearch,true);
});
test('budget deferral preserves source priority instead of starving the last account',async t=>{
 const store=new Store();t.after(()=>store.close());const w=new SocialWatch({store,cfg:{socialWatchEnabled:true,socialWatchIntervalHours:6,maxSocialSourcesPerCycle:2},event:()=>{}});w.watch('https://instagram.com/abc');w.discoverRelated=async()=>({added:0});w.analyze=async()=>{const {Deferred}=await import('../runtime/lib/config.mjs');throw new Deferred('daily_agent_budget');};await w.cycle();assert.equal(w.list()[0].last_at,0);
});

test('daily selection skips unavailable links without abandoning the date or repeating games',async t=>{
 const store=new Store();t.after(()=>store.close());const job=store.insert({sourceUrl:'https://example.org/daily'});store.update(job.id,'manual_preparing',{research:{title:'Unavailable',launchUrl:'https://example.org/missing'}});
 store.set('daily-catalog:2026-12-08',{day:'2026-12-08',title:'Unavailable',jobId:job.id,complete:false});
 const p={store,cfg:{dailyCatalogEnabled:true,publishEnabled:true,dailyCatalogHour:12,editorialTimezone:'Europe/Madrid'},repository:{production:async()=>({sha:'s'})},assertPublicUrl:async()=>{},publicRequest:async()=>({status:404}),event:()=>{}};
 const result=await dailyCatalog(p,{now:new Date('2026-12-08T18:00:00Z'),attempt:2});assert.equal(result.complete,false);assert.equal(store.job(job.id).state,'needs_review');assert.equal(store.get('daily-catalog:2026-12-08').jobId,undefined);assert.equal(store.get('daily-catalog:2026-12-08').skipped[0].title,'Unavailable');assert.equal(store.summary().posts.length,0);
});
test('daily selection cannot replace a candidate with a partially created social post',async t=>{
 const store=new Store();t.after(()=>store.close());const job=store.insert({sourceUrl:'https://example.org/partial'});store.update(job.id,'manual_preparing',{research:{title:'Partial',launchUrl:'https://example.org/missing'}});store.savePost(job.id,'instagram','submitted',{postId:'existing'});store.set('daily-catalog:2026-12-08',{day:'2026-12-08',title:'Partial',jobId:job.id,complete:false});
 const p={store,cfg:{dailyCatalogEnabled:true,publishEnabled:true,dailyCatalogHour:12,editorialTimezone:'Europe/Madrid'},repository:{production:async()=>({sha:'s'})},assertPublicUrl:async()=>{},publicRequest:async()=>({status:404}),event:()=>{}};await assert.rejects(dailyCatalog(p,{now:new Date('2026-12-08T18:00:00Z')}),/launch_page_unavailable/);assert.equal(store.get('daily-catalog:2026-12-08').jobId,job.id);assert.equal(store.post(job.id,'instagram').data.postId,'existing');
});
