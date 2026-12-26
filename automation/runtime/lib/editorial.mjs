import {readJson,Deferred,canonical,NETWORKS} from './config.mjs';
import {resolve} from 'node:path';
import {catalogEntries} from './repository.mjs';
import {prepareCatalogAnnouncement,advanceAnnouncement} from './catalog-announcement.mjs';
import {SocialGrowth} from './social-growth.mjs';
import {SocialWatch} from './social-watch.mjs';

export function localDay(now=new Date(),timeZone='Europe/Madrid') {
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(now).map(x=>[x.type,x.value]));
  return {day:`${parts.year}-${parts.month}-${parts.day}`,hour:Number(parts.hour)};
}
export function chooseDailyGame(games,editorial,history,now=Date.now()) {
  const titles=new Map(games.map(g=>[canonical(g.title),g]));
  return [...titles.values()].filter(g=>editorial[g.title]?.slug && (g.url || g.destinations?.some(d=>d.variant!=='download' && d.url)))
    .filter(g=>!history.some(h=>canonical(h.title)===canonical(g.title) && now-h.at<7*86_400_000))
    .sort((a,b)=>(Math.max(0,...history.filter(h=>canonical(h.title)===canonical(a.title)).map(h=>h.at))-
      Math.max(0,...history.filter(h=>canonical(h.title)===canonical(b.title)).map(h=>h.at))) || a.title.localeCompare(b.title))[0];
}
export function catalogPromotionQueue(store,games,editorial,now=Date.now()) {
  const jobs=store.db.prepare("SELECT id FROM jobs WHERE json_extract(data,'$.research.title') IS NOT NULL").all().map(r=>{
    const job=store.job(r.id);return {...job,posts:store.posts(r.id)};
  });
  const entries=[...new Map(games.map(g=>[canonical(g.title),g])).values()].filter(g=>editorial[g.title]?.slug && (g.url || g.destinations?.some(d=>d.variant!=='download' && d.url))).map(game=>{
    const meta=editorial[game.title],aliases=new Set([game.title,...(meta.aliases||[])].map(canonical));
    const matches=jobs.filter(j=>aliases.has(canonical(j.data.research.title)) || (meta.id && j.data.validated?.id===meta.id) || (meta.slug && j.data.validated?.slug===meta.slug));
    const sent=new Map();for(const j of matches)for(const post of j.posts)if(post.state==='sent' && NETWORKS.includes(post.network))sent.set(post.network,{...post,jobId:j.id});
    const complete=NETWORKS.every(n=>sent.has(n));
    const active=matches.filter(j=>!['complete','rejected','needs_review'].includes(j.state));
    const reusable=active.filter(j=>j.data.production && (j.posts.length || j.data.manualCatalog)).sort((a,b)=>Number(b.posts.length>0)-Number(a.posts.length>0)||a.created_at-b.created_at)[0];
    const blocked=matches.some(j=>j.data.lastError?.code==='owner_cancelled' || (j.state==='needs_review' && j.posts.length))
      || active.some(j=>!j.data.manualCatalog)
      || (!reusable && matches.some(j=>j.data.manualCatalog && !j.posts.length && ['needs_review','rejected'].includes(j.state) && now-j.updated_at<7*86_400_000));
    return {game,complete,blocked,jobId:reusable?.id || null,sent:[...sent.values()]};
  });
  return {total:entries.length,published:entries.filter(e=>e.complete).length,pending:entries.filter(e=>!e.complete).length,
    blocked:entries.filter(e=>!e.complete && e.blocked).length,
    queue:entries.filter(e=>!e.complete && !e.blocked).sort((a,b)=>Number(!!b.jobId)-Number(!!a.jobId)||a.game.title.localeCompare(b.game.title))};
}
export async function dailyCatalog(p,{now=new Date(),force=false,attempt=0}={}) {
  const {cfg,store}=p;if(!cfg.dailyCatalogEnabled || !cfg.publishEnabled)return {enabled:false};
  const {day,hour}=localDay(now,cfg.editorialTimezone),key=`daily-catalog:${day}`;
  if(!force && hour<cfg.dailyCatalogHour)return {waitingUntilHour:cfg.dailyCatalogHour};
  let record=store.get(key);
  if(record?.complete)return record;
  if(!record?.jobId) {
    if(cfg.dailyCatalogUnannouncedOnly) {
      const root=await p.repository.snapshot(),progress=catalogPromotionQueue(store,catalogEntries(root),readJson(resolve(root,'src/data/editorial.json')).games,now.getTime());
      store.set('catalog-promotion-progress',{at:now.getTime(),total:progress.total,published:progress.published,pending:progress.pending,blocked:progress.blocked});
      const next=progress.queue[0];
      if(!next)return {day,complete:progress.pending===0,backlogComplete:progress.pending===0,pending:progress.pending,blocked:progress.blocked};
      let job=next.jobId?store.job(next.jobId):await prepareCatalogAnnouncement(p,next.game.title,{campaign:{kind:'daily',day}});
      // Reuse a partial campaign, its media and provider IDs, even across dates.
      job=store.update(job.id,job.state,{dailyCatalogSlotDay:day});
      for(const post of next.sent)if(!store.post(job.id,post.network))store.savePost(job.id,post.network,'sent',{...post.data,reusedFromJobId:post.jobId});
      record={day,title:next.game.title,jobId:job.id,complete:false,...(record?.skipped?{skipped:record.skipped}:{})};store.set(key,record);
      p.event(job,'daily_catalog_selected',`Pendiente del catálogo: ${next.game.title}. Campaña diaria independiente de juegos nuevos.`);
    } else {
    const root=await p.repository.snapshot(),history=store.db.prepare("SELECT data,created_at FROM jobs WHERE json_extract(data,'$.socialCampaign.kind')='daily'").all().map(r=>({title:JSON.parse(r.data).research?.title,at:r.created_at}));
    // Avoid promoting a game that has just been announced by the new-game flow.
    for(const r of store.db.prepare("SELECT data,created_at FROM jobs WHERE state='complete' AND created_at>?").all(now.getTime()-7*86_400_000))history.push({title:JSON.parse(r.data).research?.title,at:r.created_at});
    const game=chooseDailyGame(catalogEntries(root),readJson(resolve(root,'src/data/editorial.json')).games,history,now.getTime());
    if(!game)throw new Deferred('daily_catalog_no_eligible_game');
    const job=await prepareCatalogAnnouncement(p,game.title,{campaign:{kind:'daily',day}});
    record={day,title:game.title,jobId:job.id,complete:false,...(record?.skipped?{skipped:record.skipped}:{})};store.set(key,record);
    p.event(job,'daily_catalog_selected',`Selección diaria del catálogo: ${game.title}. No es un anuncio de juego nuevo.`);
    }
  }
  let job=store.job(record.jobId);
  if(job.state==='needs_review' || job.state==='rejected')return {...record,needsReview:true};
  try {job=await advanceAnnouncement(p,job);}
  catch(e){
    const skippable=/^launch_page_(unavailable|interstitial)$|^artwork_(missing_cover|cover_ambiguous|cover_invalid_image)$/.test(e.code||'');
    if(!skippable || store.posts(job.id).length)throw e;
    store.update(job.id,'needs_review',{lastError:{stage:'daily-catalog',code:e.code,at:now.getTime()}});
    const skipped=[...(record.skipped||[]),{title:record.title,jobId:job.id,code:e.code}];
    store.set(key,{day,complete:false,skipped});
    p.event(job,'daily_candidate_skipped',`${record.title}: selección diaria omitida (${e.code}); no se ha creado ninguna publicación.`);
    if(attempt<2)return dailyCatalog(p,{now,force,attempt:attempt+1});
    return {day,complete:false,candidatesSkipped:skipped.length};
  }
  record={...record,complete:job.state==='complete'};store.set(key,record);
  return record;
}
export async function editorialCycle(p,options={}) {
  const result={};
  for(const [name,fn] of [['daily',()=>dailyCatalog(p,options)],['growth',()=>new SocialGrowth(p).cycle()],['watch',()=>new SocialWatch(p).cycle()]]) {
    try{result[name]=await fn();}catch(e){const code=e.code || 'editorial_failed';result[name]={code};const k=`editorial-error:${name}`,prior=p.store.get(k);if(!prior || prior.code!==code || Date.now()-prior.at>86_400_000){p.event(null,'editorial_attention',`${name}: ${code}. El flujo de juegos nuevos continúa.`);p.store.set(k,{code,at:Date.now()});}}
  }
  return result;
}
