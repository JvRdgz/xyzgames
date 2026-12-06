import {readJson,Deferred,canonical} from './config.mjs';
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
export async function dailyCatalog(p,{now=new Date(),force=false}={}) {
  const {cfg,store}=p;if(!cfg.dailyCatalogEnabled || !cfg.publishEnabled)return {enabled:false};
  const {day,hour}=localDay(now,cfg.editorialTimezone),key=`daily-catalog:${day}`;
  if(!force && hour<cfg.dailyCatalogHour)return {waitingUntilHour:cfg.dailyCatalogHour};
  let record=store.get(key);
  if(record?.complete)return record;
  if(!record) {
    const root=await p.repository.snapshot(),history=store.db.prepare("SELECT data,created_at FROM jobs WHERE json_extract(data,'$.socialCampaign.kind')='daily'").all().map(r=>({title:JSON.parse(r.data).research?.title,at:r.created_at}));
    // Avoid promoting a game that has just been announced by the new-game flow.
    for(const r of store.db.prepare("SELECT data,created_at FROM jobs WHERE state='complete' AND created_at>?").all(now.getTime()-7*86_400_000))history.push({title:JSON.parse(r.data).research?.title,at:r.created_at});
    const game=chooseDailyGame(catalogEntries(root),readJson(resolve(root,'src/data/editorial.json')).games,history,now.getTime());
    if(!game)throw new Deferred('daily_catalog_no_eligible_game');
    const job=await prepareCatalogAnnouncement(p,game.title,{campaign:{kind:'daily',day}});
    record={day,title:game.title,jobId:job.id,complete:false};store.set(key,record);
    p.event(job,'daily_catalog_selected',`Selección diaria del catálogo: ${game.title}. No es un anuncio de juego nuevo.`);
  }
  let job=store.job(record.jobId);
  if(job.state==='needs_review' || job.state==='rejected')return {...record,needsReview:true};
  job=await advanceAnnouncement(p,job);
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
