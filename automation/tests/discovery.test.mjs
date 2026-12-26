import test from 'node:test';
import assert from 'node:assert/strict';
import {browserPortCandidates,isBrowserGameRepository} from '../runtime/lib/discovery.mjs';
import {Pipeline} from '../runtime/pipeline.mjs';
import {Store} from '../runtime/lib/store.mjs';
const rows='| Game | Play | Source |\n| --- | --- | --- |\n| ⭐ Quake | [▶ Play](https://game.example/quake/) | [📦 owner/quake](https://github.com/owner/quake) |\n| Engine only | | [Source](https://github.com/owner/engine) |\n| Requires your own game files | [Play](https://game.example/files) | |\n| Unsafe | [Play](https://user:pass@example.org/) | |';
test('curated discovery extracts distinct playable links and rejects source-only and own-files entries',()=>{
 const r=browserPortCandidates('- **Quake** · [Play](https://game.example/quake/) · [Source](https://github.com/owner/quake)\n'+rows,'owner/list');
 assert.equal(r.length,1);assert.equal(r[0].title,'Quake');assert.equal(r[0].repository,'owner/quake');assert.equal(r[0].sourceUrl,'https://game.example/quake/');assert.equal(r[0].discoverySourceUrl,'https://github.com/owner/list');
 assert.equal(browserPortCandidates(rows+'\nUnrelated changes','owner/list')[0].sourceVersion,browserPortCandidates(rows,'owner/list')[0].sourceVersion);
});
test('repository filtering requires a hosted browser game and excludes frameworks and generic lists',()=>{
 const good={homepage:'https://game.example/',description:'Browser remake of a PC game'};assert.equal(isBrowserGameRepository(good),true);
 for(const change of [{homepage:''},{archived:true},{fork:true},{description:'WebAssembly game development framework'},{description:'A curated list of browser game ports'},{description:'Native PC game download'}])assert.equal(isBrowserGameRepository({...good,...change}),false);
});
test('curated source rotates beyond known entries and an unsafe URL cannot poison the cursor',async t=>{
 const s=new Store();t.after(()=>s.close());const cfg={sources:[{type:'github-catalog',repository:'owner/list'}],configDir:'/path/not-present',maxNewCandidatesPerDiscovery:1,discoveryIntervalHours:0};
 const markdown='| Game | Play | Source |\n'+['Unsafe','First','Second'].map((name,i)=>`| ${name} | [Play](https://${i?'game.example/'+name:'127.0.0.1/'}) | |`).join('\n');
 const p=new Pipeline(cfg,s,{repository:{snapshot:async()=>null},publicJson:async()=>({content:Buffer.from(markdown).toString('base64')}),assertPublicUrl:async url=>{if(url.includes('127.0.0.1'))throw Error('unsafe');}});
 assert.equal((await p.discover()).added.length,1);assert.equal((await p.discover()).added.length,1);assert.equal(s.jobs(['discovered'],10).length,2);
});
test('obvious developer tooling in the existing queue is rejected before calling a model',async t=>{
 const s=new Store();t.after(()=>s.close());const j=s.insert({title:'Graphics',sourceUrl:'https://github.com/owner/tool',repository:'owner/tool'});let calls=0;
 const p=new Pipeline({env:{}},s,{publicJson:async()=>({description:'A graphics middleware SDK for WebAssembly games'}),agents:{ask:async()=>{calls++;}}});
 await assert.rejects(p.research(j),/source_not_specific_game/);assert.equal(calls,0);
});
test('changing discovery sources takes effect immediately without resetting the normal search interval',async t=>{
 const s=new Store();t.after(()=>s.close());s.set('last-discovery',Date.now());s.set('discovery-sources-signature','old sources');let fetched=0;
 const cfg={sources:[{type:'github-project',repository:'owner/new-game'}],configDir:'/path/not-present',maxNewCandidatesPerDiscovery:5,discoveryIntervalHours:6};
 const p=new Pipeline(cfg,s,{repository:{snapshot:async()=>null},publicJson:async()=>{fetched++;return {name:'New game',html_url:'https://github.com/owner/new-game',homepage:'https://example.org/play/',full_name:'owner/new-game'};}});
 assert.equal((await p.discover()).added.length,1);assert.ok((await p.discover()).searchDeferredUntil);assert.equal(fetched,1);
});
test('a source update cannot silently resume a game cancelled by the owner',async t=>{
 const s=new Store();t.after(()=>s.close());const job=s.insert({title:'Game',sourceUrl:'https://github.com/owner/game',sourceVersion:'v1'});s.update(job.id,'rejected',{lastError:{code:'owner_cancelled'}});
 const cfg={sources:[{type:'github-project',repository:'owner/game'}],configDir:'/path/not-present',maxNewCandidatesPerDiscovery:5,discoveryIntervalHours:0};
 const p=new Pipeline(cfg,s,{repository:{snapshot:async()=>null},publicJson:async()=>({name:'Game',full_name:'owner/game',html_url:'https://github.com/owner/game',homepage:'https://game.example/',pushed_at:'v2'})});
 await p.discover();assert.equal(s.job(job.id).state,'rejected');assert.equal(s.job(job.id).data.lastError.code,'owner_cancelled');
});
