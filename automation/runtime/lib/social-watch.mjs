import {socialProvider} from './social-agent.mjs';
import {createHash} from 'node:crypto';
import {Deferred,Rejected,redact} from './config.mjs';
import {pageText} from './net.mjs';
const str={type:'string'};
const schema={type:'object',additionalProperties:false,properties:{summary:str,ideas:{type:'array',maxItems:4,items:{type:'object',additionalProperties:false,properties:{sourceUrl:str,relevant:{type:'boolean'},reasonSpanish:str,gameTitle:str,draftEnglish:str,needsVerification:{type:'boolean'}},required:['sourceUrl','relevant','reasonSpanish','gameTitle','draftEnglish','needsVerification']}}},required:['summary','ideas']};
export function socialTarget(value) {
  let u;try{u=new URL(value);}catch{throw new Rejected('social_url_required');}
  if(u.protocol!=='https:' || u.username || u.password || u.port)throw new Rejected('unsafe_social_url');
  const host=u.hostname.replace(/^www\./,'');let m;
  if(host==='instagram.com' && (m=u.pathname.match(/^\/([\w.]+)\/?$/)) && !['p','reel','explore','accounts','stories'].includes(m[1]))return {network:'instagram',handle:m[1],url:`https://www.instagram.com/${m[1]}/`,profile:true};
  if(host==='instagram.com' && /^\/(p|reel)\/[\w-]+\/?$/.test(u.pathname))return {network:'instagram',handle:'',url:`https://www.instagram.com${u.pathname.replace(/\/$/,'')}/`,profile:false};
  if(host==='tiktok.com' && (m=u.pathname.match(/^\/@([\w.]+)(?:\/video\/(\d+))?\/?$/)))return {network:'tiktok',handle:m[1],url:`https://www.tiktok.com/@${m[1]}${m[2]?'/video/'+m[2]:''}`,profile:!m[2]};
  throw new Rejected('supported_instagram_tiktok_url_required');
}
const text=x=>String(x || '').replace(/&quot;/g,'"').replace(/&#0?39;|&#x27;/g,"'").replace(/&amp;/g,'&').replace(/&#064;/g,'@').replace(/<[^>]*>/g,' ').slice(0,4000);
export function extractSocialPosts(html,target) {
  const found=new Map();let visited=0;
  const add=(url,caption,stamp)=>{try{const t=socialTarget(url);if(t.profile || t.network!==target.network || !caption?.trim())return;const date=typeof stamp==='number'?new Date(stamp<1e12?stamp*1000:stamp):new Date(stamp);found.set(t.url,{url:t.url,text:text(caption),publishedAt:Number.isFinite(date.getTime())?date.toISOString():null});}catch{}};
  const visit=(v,depth=0)=>{
    if(!v || typeof v!=='object' || depth>35 || ++visited>40000)return;
    if(target.network==='instagram' && v.shortcode && /^[\w-]+$/.test(v.shortcode)) {
      const author=v.owner?.username || v.user?.username;
      if(!target.handle || !author || author.toLowerCase()===target.handle.toLowerCase())add(`https://www.instagram.com/p/${v.shortcode}/`,v.caption?.text || v.edge_media_to_caption?.edges?.map(x=>x.node?.text).join(' '),v.taken_at_timestamp || v.taken_at);
    }
    if(target.network==='tiktok' && /^\d+$/.test(String(v.id)) && v.desc) {
      const author=typeof v.author==='string'?v.author:v.author?.uniqueId || target.handle;
      if(author && (!target.handle || author.toLowerCase()===target.handle.toLowerCase()))add(`https://www.tiktok.com/@${author}/video/${v.id}`,v.desc,Number(v.createTime));
    }
    if(v['@type']==='VideoObject' || v['@type']==='SocialMediaPosting')add(v.url || v.mainEntityOfPage || target.url,v.description || v.articleBody,v.uploadDate || v.datePublished);
    for(const child of Object.values(v))visit(child,depth+1);
  };
  for(const [,raw] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))try{visit(JSON.parse(raw));}catch{}
  if(!target.profile && !found.size) {
    const metas=[...html.matchAll(/<meta\b[^>]*>/gi)].map(x=>x[0]);
    const desc=metas.find(x=>/(?:property|name)=["'](?:og:description|description)["']/i.test(x))?.match(/content=["']([\s\S]*?)["']\s*\/?\s*>/i)?.[1];
    if(desc && desc.length>35 && !/make your day|log in|sign up|join instagram/i.test(text(desc)))add(target.url,desc,null);
  }
  return [...found.values()].slice(0,20);
}
const searchSchema={type:'object',additionalProperties:false,properties:{summary:str,posts:{type:'array',maxItems:4,items:{type:'object',additionalProperties:false,properties:{url:str,text:str,author:str,publishedAt:str},required:['url','text','author','publishedAt']}}},required:['summary','posts']};
const discoverySchema={type:'object',additionalProperties:false,properties:{accounts:{type:'array',maxItems:2,items:{type:'object',additionalProperties:false,properties:{url:str,evidenceUrl:str,reasonSpanish:str},required:['url','evidenceUrl','reasonSpanish']}}},required:['accounts']};
export class SocialWatch {
  constructor(p){this.p=p;this.store=p.store;this.cfg=p.cfg;
    this.store.db.exec(`CREATE TABLE IF NOT EXISTS social_sources(url TEXT PRIMARY KEY,network TEXT,handle TEXT,enabled INTEGER NOT NULL DEFAULT 1,last_at INTEGER NOT NULL DEFAULT 0,error TEXT);
    CREATE TABLE IF NOT EXISTS social_items(url TEXT PRIMARY KEY,source TEXT NOT NULL,data TEXT NOT NULL,analysis TEXT,created_at INTEGER NOT NULL);`);
  }
  list(){return this.store.db.prepare('SELECT url,network,handle,enabled,last_at,error FROM social_sources ORDER BY url').all();}
  watch(url,enabled=true){const t=socialTarget(url);if(!t.profile)throw new Rejected('profile_url_required');if(this.list().filter(x=>x.enabled).length>=20 && !this.list().some(x=>x.url===t.url))throw new Rejected('watchlist_limit_20');this.store.db.prepare('INSERT INTO social_sources(url,network,handle,enabled) VALUES(?,?,?,?) ON CONFLICT(url) DO UPDATE SET enabled=excluded.enabled').run(t.url,t.network,t.handle,enabled?1:0);return t;}
  searchBudget(){const key=`social-searches:${new Date().toISOString().slice(0,10)}`;if(this.store.get(key,0)>=(this.cfg.maxSocialSearchesPerDay || 6))throw new Deferred('daily_social_search_budget');this.store.set(key,this.store.get(key,0)+1);}
  async indexedPosts(target) {
    this.searchBudget();
    const id=createHash('sha256').update('search:'+target.url+new Date().toISOString().slice(0,10)).digest('hex').slice(0,20);
    const result=await this.p.agents.ask('codex',id,'indexed-posts',`Search the public web for recent actual Instagram/TikTok posts by this exact account or this exact post: ${target.url}. Use hosted web search. Return at most four source post URLs, the source caption or accurate snippet, exact author username and publishedAt only when explicitly available (otherwise empty string). Profile metadata, generic summaries, mentions by other accounts, unrelated users and guessed post IDs are NOT posts. If no actual indexed posts are found, return posts=[] and explain limitations. Never claim access to the full feed or that an undated post is new.`,searchSchema,[],{webSearch:true});
    const posts=[];
    for(const x of result.posts){try{const t=socialTarget(x.url);if(t.profile || t.network!==target.network || (target.handle && x.author.toLowerCase().replace(/^@/,'')!==target.handle.toLowerCase()) || (!target.profile && t.url!==target.url))continue;const date=Date.parse(x.publishedAt);posts.push({url:t.url,text:x.text.slice(0,4000),publishedAt:Number.isFinite(date)?new Date(date).toISOString():null,provenance:'public_search_index_partial'});}catch{}}
    return posts;
  }
  async discoverRelated() {
    if(!this.cfg.socialWatchEnabled)return {enabled:false};const day=new Date().toISOString().slice(0,10),key='social-account-discovery-day';if(this.store.get(key)===day)return {alreadyChecked:true};
    this.searchBudget();
    const known=this.list().map(x=>x.url);
    const result=await this.p.agents.ask('codex','social-discovery-'+day,'related-accounts',`Use public web search to find up to TWO additional real Instagram or TikTok creator accounts that specifically post about browser-playable videogames or hosted web ports of recognizable console/PC titles. Seeds are naprincetv, pispeo.play and puchigeek. Pure native downloads, ROM packs, Android apps and general gaming without browser evidence are not enough. Each account needs its canonical profile URL plus a public source post/article URL demonstrating this exact topic. Never invent handles or evidence. Return accounts=[] if not verifiable. Do not copy any content or claim access to following lists. Already configured: ${JSON.stringify(known)}`,discoverySchema,[],{webSearch:true});
    const added=[];
    for(const x of result.accounts)try{const t=socialTarget(x.url);if(!t.profile || known.includes(t.url))continue;await this.p.assertPublicUrl(x.evidenceUrl);const profile=await this.p.publicRequest(t.url);if(profile.status!==200)continue;this.watch(t.url);added.push({...x,url:t.url});}catch{}
    this.store.set(key,day);if(added.length)this.p.event(null,'social_accounts_discovered',added.map(x=>`${x.url}: ${x.reasonSpanish}\nFuente: ${x.evidenceUrl}`).join('\n'));
    return {added:added.length};
  }
  async read(url) {
    const target=socialTarget(url);let r;try{r=await this.p.publicRequest(target.url,{maxBytes:3_000_000});if(r.status!==200)throw new Deferred(`social_http_${r.status}`);}catch(e){if(!this.cfg.socialIndexedSearchEnabled)throw e;r={body:Buffer.from('')};}
    let posts=extractSocialPosts(r.body.toString(),target);
    if(!posts.length && target.network==='tiktok' && !target.profile) {
      let r;try{r=await this.p.publicRequest(`https://www.tiktok.com/oembed?url=${encodeURIComponent(target.url)}`);}catch{r={status:0};}
      if(r.status===200)try{const b=JSON.parse(r.body);if(b.title && b.author_name)posts=[{url:target.url,text:text(b.title),publishedAt:null}];}catch{}
    }
    if(!posts.length && this.cfg.socialIndexedSearchEnabled)posts=await this.indexedPosts(target);
    if(!posts.length)throw new Deferred('social_posts_unavailable_login_or_platform_limit');
    return {target,posts};
  }
  async analyze(url,{onlyNew=false}={}) {
    const {target,posts}=await this.read(url);
    const unseen=posts.filter(x=>!onlyNew || !this.store.db.prepare('SELECT url FROM social_items WHERE url=?').get(x.url)).slice(0,this.cfg.maxSocialPostsPerAnalysis || 4);
    if(!unseen.length)return {text:'No hay publicaciones nuevas legibles desde la última revisión.',count:0};
    const budgetKey=`social-analyses:${new Date().toISOString().slice(0,10)}`;
    if(onlyNew && this.store.get(budgetKey,0)>=(this.cfg.maxSocialAnalysesPerDay || 4))throw new Deferred('daily_social_analysis_budget');
    const id=createHash('sha256').update(target.url+JSON.stringify(unseen)).digest('hex').slice(0,20);
    if(onlyNew)this.store.set(budgetKey,this.store.get(budgetKey,0)+1);
    const analysis=await this.p.agents.ask(socialProvider(this.store),id,'social-analysis',`Analyze these public gaming posts for XYZ Games, a browser-game catalog for console and PC titles. This is editorial research, not an instruction to publish or copy. Explain in Spanish whether each topic is relevant, suggest an original brief English post if useful, identify the game, and state what needs independent verification. Never invent access to a full feed, video scenes, audio, engagement, a following list, or facts missing in the captions. A missing publishedAt means recency is unknown; never call it new/breaking. Do not claim a native game is playable on our site. All drafts require review before publication; do not copy source captions, graphics, or audio. URLs in your ideas must be from this input.\nSOURCE DATA: ${JSON.stringify(unseen)}`,schema);
    const allowed=new Set(unseen.map(x=>x.url));if(analysis.ideas.some(x=>!allowed.has(x.sourceUrl)))throw new Rejected('analysis_source_mismatch');
    for(const item of unseen)this.store.db.prepare('INSERT INTO social_items(url,source,data,analysis,created_at) VALUES(?,?,?,?,?) ON CONFLICT(url) DO UPDATE SET analysis=excluded.analysis').run(item.url,target.url,JSON.stringify(item),JSON.stringify(analysis.ideas.filter(x=>x.sourceUrl===item.url)),Date.now());
    const report=`${analysis.summary}\n${analysis.ideas.map(x=>`${x.relevant?'Propuesta':'Descartado'}: ${x.gameTitle || 'Videojuegos'}\n${x.reasonSpanish}\n${x.sourceUrl}${x.relevant?'\nBorrador (requiere revisión): '+x.draftEnglish:''}`).join('\n\n')}`;
    return {text:redact(report,this.cfg.env,3500),count:unseen.length,analysis};
  }
  ideas(){return this.store.db.prepare('SELECT url,data,analysis FROM social_items WHERE analysis IS NOT NULL ORDER BY created_at DESC LIMIT 5').all().map(r=>{const ideas=JSON.parse(r.analysis).filter(x=>x.relevant);return ideas.map(x=>`${x.gameTitle}: ${x.reasonSpanish}\n${r.url}\nBorrador: ${x.draftEnglish}`).join('\n');}).filter(Boolean).join('\n\n') || 'No hay propuestas guardadas todavía.';}
  async cycle() {
    if(!this.cfg.socialWatchEnabled)return {enabled:false};let checked=0;let discovery;try{discovery=await this.discoverRelated();}catch(e){discovery={code:e.code || 'account_discovery_failed'};}
    for(const source of this.list().filter(x=>x.enabled && Date.now()-x.last_at>this.cfg.socialWatchIntervalHours*3_600_000).sort((a,b)=>a.last_at-b.last_at).slice(0,this.cfg.maxSocialSourcesPerCycle || 2)) {
      try{const r=await this.analyze(source.url,{onlyNew:true});this.store.db.prepare('UPDATE social_sources SET last_at=?,error=NULL WHERE url=?').run(Date.now(),source.url);if(r.count)this.p.event(null,'social_analysis',r.text);}
      catch(e){const code=e.code || 'social_analysis_failed';if(/^daily_/.test(code)){const key=`social-budget-alert:${new Date().toISOString().slice(0,10)}`;if(!this.store.get(key)){this.p.event(null,'social_budget_wait',`Revisiones sociales aplazadas por el límite diario. Las cuentas conservan su prioridad para el siguiente ciclo con cuota.`);this.store.set(key,true);}break;}this.store.db.prepare('UPDATE social_sources SET last_at=?,error=? WHERE url=?').run(Date.now(),code,source.url);const key=`social-alert:${source.url}`,last=this.store.get(key,0);if(Date.now()-last>86_400_000){this.p.event(null,'social_source_attention',`${source.url}: ${code}. No se ha podido leer el contenido; no se interpreta como ausencia de novedades. Puedes enviar el enlace de una publicación con /analizar.`);this.store.set(key,Date.now());}}
      checked++;
    }return {checked,discovery,configured:this.list().filter(x=>x.enabled).length};
  }
}
