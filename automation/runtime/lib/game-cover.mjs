import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {canonical,Deferred} from './config.mjs';
import {publicRequest,publicJson} from './net.mjs';
const decode=s=>s.replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"');
export function googleCoverCandidates(html,title){
 const found=[];
 for(const m of html.matchAll(/href=["']([^"']*imgres\?[^"']+)["']/g)){
  try{const u=new URL(decode(m[1]),'https://www.google.com'),image=u.searchParams.get('imgurl'),source=u.searchParams.get('imgrefurl');if(!image||!source||!image.startsWith('https://')||!source.startsWith('https://'))continue;const label=decode(html.slice(Math.max(0,m.index-150),m.index+700).replace(/<[^>]+>/g,' '));if(!canonical(label).includes(canonical(title))||!/cover|box\s?art|portada/i.test(label))continue;found.push({image,source,label});}catch{}
 }
 return [...new Map(found.map(x=>[x.image,x])).values()].slice(0,3);
}
export function gameTitleAliases(title){const result=[title],m=title.match(/^(.+?)\s+\(([^()]+)\)$/);if(m&&!/video game|edition|demo|19\d\d|20\d\d/i.test(m[2]))result.push(m[1],m[2]);return [...new Set(result)];}
export function wikiCoverCandidates(pages,title){
 return pages.filter(p=>gameTitleAliases(title).map(canonical).includes(canonical(p.title.replace(/\s*\([^)]*\)\s*$/,'')))&&/\b(video game|shooter|platformer|racing game|fighting game|action game)\b/i.test(p.extract||'')&&p.original?.source&&/\.(?:jpe?g|png|webp)(?:\?|$)/i.test(p.original.source)&&!/logo|screenshot|icon|map|flag/i.test(new URL(p.original.source).pathname)&&p.original.width/p.original.height<=1.1&&p.original.width>=180&&p.original.height>=240)
 .map(p=>({image:p.original.source,source:'https://en.wikipedia.org/wiki/'+encodeURIComponent(p.title.replace(/ /g,'_')),label:p.title,description:p.extract}));
}
export async function discoverGameCover(job,cfg,{request=publicRequest,json=publicJson,choose}={}){
 const r=job.data.research,title=r.title,key=createHash('sha256').update(canonical(title)+'|'+(r.edition||'')).digest('hex').slice(0,24),dir=resolve(cfg.state,'cover-art',key),record=resolve(dir,'source.json');
 await mkdir(dir,{recursive:true});
 try{const cached=JSON.parse(await readFile(record,'utf8'));await readFile(cached.path);return cached;}catch{}
 const queryUrl='https://www.google.com/search?'+new URLSearchParams({tbm:'isch',q:'"'+title+'" video game cover art'});let candidates=[],googleStatus='unavailable';
 try{const response=await request(queryUrl,{maxBytes:6000000});const html=response.body.toString();candidates=googleCoverCandidates(html,title);googleStatus=candidates.length?'results':/enablejs|javascript|sorry\/|captcha/i.test(html)?'javascript_or_access_required':'no_usable_results';}catch{}
 // Verify a Google result against its original page, never a search thumbnail.
 const verified=[];
 for(const c of candidates){try{const page=await request(c.source);const text=page.body.toString().replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<[^>]+>/g,' ');if(page.status===200&&canonical(text).includes(canonical(title))&&/video game|box art|cover art/i.test(text))verified.push(c);}catch{}}
 candidates=verified;
 if(!candidates.length){
  const names=gameTitleAliases(title).flatMap(t=>[t,t===t.toUpperCase()?t.charAt(0)+t.slice(1).toLowerCase():t]);
  const titles=[...new Set(names.flatMap(t=>[t,`${t} (video game)`]))];const years=[...(r.edition||'').matchAll(/\b(19\d{2}|20\d{2})\b/g)].map(m=>m[1]);for(const year of years)titles.push(`${title} (${year} video game)`);
  const params={action:'query',format:'json',redirects:'1',prop:'pageimages|extracts',piprop:'original',pilicense:'any',exintro:'1',explaintext:'1',exchars:'1800'};
  try{const data=await json('https://en.wikipedia.org/w/api.php?'+new URLSearchParams({...params,titles:titles.join('|')}));candidates=wikiCoverCandidates(Object.values(data.query?.pages||{}),title);}catch{}
  if(!candidates.length){try{const data=await json('https://en.wikipedia.org/w/api.php?'+new URLSearchParams({...params,generator:'search',gsrsearch:'"'+title+'" video game',gsrlimit:'8'}));candidates=wikiCoverCandidates(Object.values(data.query?.pages||{}),title);}catch{}}
 }
 if(!candidates.length)throw new Deferred('artwork_missing_cover');
 let index=0;
 if(candidates.length>1 || verified.length){if(!choose)throw new Deferred('artwork_cover_ambiguous');index=await choose(candidates);if(!Number.isInteger(index)||index<0||index>=candidates.length)throw new Deferred('artwork_cover_ambiguous');}
 const selected=candidates[index],response=await request(selected.image,{maxBytes:12*1024*1024});
 const b=response.body,jpeg=b[0]===255&&b[1]===216,png=b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),webp=b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP';
 if(response.status!==200||(!jpeg&&!png&&!webp))throw new Deferred('artwork_cover_invalid_image');
 const path=resolve(dir,'cover.'+(jpeg?'jpg':png?'png':'webp'));await writeFile(path,b);
 const art={kind:'cover',path,source:selected.source,downloadUrl:selected.image,title:selected.label,search:{engine:'Google Images',queryUrl,status:googleStatus,fallback:!verified.length},license:'No open license asserted; see original source',permission:'Editorial identification requested by the XYZ Games owner; not a rights-holder license grant',credit:'',retrievedAt:new Date().toISOString()};
 await writeFile(record,JSON.stringify(art,null,2));return art;
}
