import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,copyFile,writeFile,rm,readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { applyCatalog,DATA_FILES,Repository,knownGame,publishedPageMatches } from '../runtime/lib/repository.mjs';
import { assertPublicUrl,isPublicIp } from '../runtime/lib/net.mjs';
import { BufferClient,postInput } from '../runtime/lib/buffer.mjs';
import { validateShape,implementationSchema } from '../runtime/lib/agents.mjs';
import { cleanEnv } from '../runtime/lib/process.mjs';

test('catalog adapter adds exactly one game and preserves existing catalog entries',async()=>{
  const dir=await mkdtemp(resolve(tmpdir(),'xyz-catalog-'));
  try{
    const root=resolve(import.meta.dirname,'../..');
    await mkdir(resolve(dir,'src/data'),{recursive:true});
    for(const f of ['catalogo-ps2.json',...DATA_FILES])await copyFile(resolve(root,f),resolve(dir,f));
    const before=JSON.parse(await readFile(resolve(dir,DATA_FILES[0]),'utf8'));
    const patch=applyCatalog(dir,{research:{title:'Automation Test Game',launchUrl:'https://example.org/game/',sourceUrl:'https://example.org/project/',historicPlatforms:['PS1'],platformSource:'https://example.org/project/',variant:'adaptation'},
      implementation:{title:'Automation Test Game',edition:'Browser adaptation',genre:'racing',aliases:['ATG']},
      evidence:{result:'pass',date:'2026-12-04',checkedAt:'2026-12-04T00:00:00Z',browser:'Chromium',device:'Linux',notes:'Responsive gameplay',finalUrl:'https://example.org/game/'}});
    assert.deepEqual(Object.keys(patch.files).sort(),[...DATA_FILES].sort());
    assert.deepEqual(patch.files[DATA_FILES[0]].games.slice(0,-1),before.games);
    assert.equal(patch.files[DATA_FILES[0]].games.at(-1).platforms[0],'Otras','do not invent unsupported platform filters');
    assert.equal(patch.files[DATA_FILES[2]].tests.at(-1).result,'pass');
    assert.equal(patch.files[DATA_FILES[4]].entries[0].gameId,patch.id);
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('private and special addresses are blocked before any game fetch',async()=>{
  for(const ip of ['127.0.0.1','10.1.1.1','169.254.169.254','192.168.1.2','172.16.0.1','::1','::ffff:127.0.0.1','fc00::1'])assert.equal(isPublicIp(ip),false,ip);
  assert.equal(isPublicIp('8.8.8.8'),true);
  await assert.rejects(assertPublicUrl('https://example.org',async()=>[{address:'10.0.0.1',family:4}]),/private_destination/);
  await assert.rejects(assertPublicUrl('https://user:pass@example.org'),/unsafe_url/);
  await assert.rejects(assertPublicUrl('http://example.org'),/unsafe_url/);
});
test('provider and repository credentials are absent from agent subprocess environments',()=>{
  const env=cleanEnv({state:'/state',env:{PATH:'/bin',GITHUB_TOKEN:'secret',BUFFER_API_KEY:'secret',OPENAI_API_KEY:'paid',ANTHROPIC_API_KEY:'paid',CLAUDE_CODE_OAUTH_TOKEN:'subscription'}},'codex');
  assert.equal(Object.keys(env).some(k=>/TOKEN|KEY/.test(k)),false);
  assert.equal(cleanEnv({state:'/state',env:{CLAUDE_CODE_OAUTH_TOKEN:'subscription',ANTHROPIC_API_KEY:'paid'}},'claude').CLAUDE_CODE_OAUTH_TOKEN,'subscription');
});
test('agent JSON is structurally checked rather than trusting its prose',()=>{
  assert.throws(()=>validateShape({title:'Game'},implementationSchema),/missing_agent_field/);
  assert.throws(()=>validateShape({title:'Game',edition:'Web',genre:'invented',aliases:[],summaryEnglish:'',hashtags:[]},implementationSchema),/invalid_agent_value/);
});
test('Buffer uploads bytes directly and attaches asset IDs instead of public URLs',async()=>{
  const dir=await mkdtemp(resolve(tmpdir(),'xyz-upload-'));
  try{
    const file=resolve(dir,'cover.jpg');await writeFile(file,Buffer.from([1,2,3]));
    let captured;
    const api=new BufferClient({bufferOrganizationId:'org',env:{BUFFER_API_KEY:'private-token'}},async(url,opts)=>{
      captured={url,opts};return new Response('{"id":"asset-123","status":"ready"}',{status:201});
    });
    assert.equal(await api.upload(file),'asset-123');
    assert.equal(captured.url,'https://uploads.buffer.com/uploads');
    assert.equal(captured.opts.headers['Upload-Length'],'3');
    assert.equal(captured.opts.headers['Tus-Resumable'],'1.0.0');
    assert.deepEqual(postInput('twitter','x','Text','asset-123','Game').assets,[{image:{id:'asset-123'}}]);
    assert.throws(()=>postInput('youtube','yt','Text','asset-123','Game'),/unsupported_network/);
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('deploy detects an already pushed commit after a lost response and never force-pushes',async()=>{
  const dir=await mkdtemp(resolve(tmpdir(),'xyz-push-'));
  try{
    await mkdir(resolve(dir,'.git'));
    const repo=new Repository({deployEnabled:true,branch:'main',env:{GITHUB_TOKEN:'secret'}});
    const calls=[];repo.git=async args=>{calls.push(args);return 'sha\trefs/heads/main';};
    const result=await repo.deploy({data:{validated:{root:dir,sha:'sha',base:'base'}}});
    assert.equal(result.sha,'sha');assert.equal(calls.some(args=>args[0]==='push'),false);
    repo.git=async()=> 'different\trefs/heads/main';
    await assert.rejects(repo.deploy({data:{validated:{root:dir,sha:'sha',base:'base'}}}),/repository_advanced_revalidate/);
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('page-only catalog entries never claim a played game in playtests, news or link evidence',async()=>{
 const dir=await mkdtemp(resolve(tmpdir(),'xyz-page-catalog-'));
 try {
  const root=resolve(import.meta.dirname,'../..');await mkdir(resolve(dir,'src/data'),{recursive:true});
  for(const f of ['catalogo-ps2.json',...DATA_FILES])await copyFile(resolve(root,f),resolve(dir,f));
  const before=JSON.parse(await readFile(resolve(dir,DATA_FILES[2]),'utf8'));
  const patch=applyCatalog(dir,{research:{title:'Page Only Game',launchUrl:'https://example.org/game/',sourceUrl:'https://example.org/project/',historicPlatforms:['PC'],platformSource:'https://example.org/project/',variant:'demo'},implementation:{title:'Page Only Game',edition:'Shareware browser demo',genre:'shooter',aliases:[]},evidence:{result:'page_accessible',checkedAt:'2026-12-05T00:00:00Z',finalUrl:'https://example.org/game/'}});
  assert.deepEqual(patch.files[DATA_FILES[2]],before);assert.match(patch.files[DATA_FILES[5]].results['https://example.org/game/'].detail,/Partida no probada/);assert.match(patch.files[DATA_FILES[4]].entries[0].note,/sin prueba de partida/);
 } finally {await rm(dir,{recursive:true,force:true});}
});

test('catalog identity includes existing aliases rather than creating duplicate games with a different spelling',()=>{
 const root=resolve(import.meta.dirname,'../..');assert.equal(knownGame(root,{title:'GTA IV',launchUrl:'https://example.org/unrelated/'}),true);assert.equal(knownGame(root,{title:'A new unrelated game',launchUrl:'https://example.org/new/'}),false);
});

test('production confirmation accepts an equivalent normalized root URL and still requires the correct game link',()=>{
 assert.equal(publishedPageMatches('<h1>Doom</h1><a href="https://silentspacemarine.com/">Play</a>','Doom','https://silentspacemarine.com','https://xyzgamesonline.com/en/juego/doom/'),true);
 assert.equal(publishedPageMatches('<h1>Doom</h1><a href="https://example.org/play?level=1&amp;mode=solo">Play</a>','Doom','https://example.org/play?level=1&mode=solo','https://xyzgamesonline.com/'),true);
 assert.equal(publishedPageMatches('<h1>Doom</h1><a href="https://example.org/play?level=2">Play</a>','Doom','https://example.org/play?level=1','https://xyzgamesonline.com/'),false);
 assert.equal(publishedPageMatches('<h1>Another game</h1><a href="https://silentspacemarine.com/">Play</a>','Doom','https://silentspacemarine.com','https://xyzgamesonline.com/'),false);
});
