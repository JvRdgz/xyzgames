import {readJson,canonical,Deferred,Rejected} from './config.mjs';
import {catalogEntries} from './repository.mjs';
import {resolve} from 'node:path';
import {checkLaunchPage} from './page-availability.mjs';

export function resolveCatalogUrl(root,value,productionUrl) {
  const url=new URL(value),site=new URL(productionUrl),editorial=readJson(resolve(root,'src/data/editorial.json')).games;
  const normalized=value=>{const u=new URL(value);for(const key of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/.test(key))u.searchParams.delete(key);return u.href;};
  const matches=catalogEntries(root).filter(g=>{
    const meta=editorial[g.title];
    if(url.origin===site.origin && meta?.slug && [`/en/juego/${meta.slug}/`,`/juego/${meta.slug}/`].includes(url.pathname.replace(/\/?$/,'/')))return true;
    return [g.url,...(g.destinations||[]).map(d=>d.url)].filter(Boolean).some(value=>normalized(value)===normalized(url.href));
  });
  const unique=[...new Map(matches.map(g=>[g.title,g])).values()];
  if(unique.length>1)throw new Rejected('catalog_game_ambiguous');
  return unique.length?resolveCatalogGame(root,unique[0].title):null;
}
export function resolveCatalogGame(root,query) {
  const editorial=readJson(resolve(root,'src/data/editorial.json')).games;
  const key=canonical(query);
  const matches=catalogEntries(root).filter(g=>[g.title,...(editorial[g.title]?.aliases || [])].some(x=>canonical(x)===key));
  const unique=[...new Map(matches.map(g=>[g.title,g])).values()];
  if(unique.length!==1)throw new Rejected(unique.length?'catalog_game_ambiguous':'catalog_game_not_found');
  const game=unique[0],entry=editorial[game.title];
  if(!entry?.slug || !/^[a-z0-9-]+$/.test(entry.slug))throw new Rejected('catalog_metadata_missing');
  const destination=game.destinations?.find(d=>d.variant!=='download') || (game.url?{url:game.url,source:game.url,variant:'unspecified',edition:'Browser edition'}:null);
  if(!destination?.url)throw new Rejected('catalog_launch_missing');
  return {game,entry,destination};
}
export async function prepareCatalogAnnouncement(pipeline,query,{campaign=null,deferProduction=false}={}) {
  const {repository,cfg,store}=pipeline;
  const root=await repository.snapshot();
  const {game,entry,destination:d}=resolveCatalogGame(root,query);
  const landingUrl=`${cfg.productionUrl.replace(/\/$/,'')}/en/juego/${entry.slug}/`;
  // An automatic discovery uses its source URL as identity. Reuse that ledger
  // when the owner later asks about the same published catalog page.
  const previous=store.db.prepare("SELECT id FROM jobs WHERE json_extract(data,'$.validated.landingUrl')=? AND json_extract(data,'$.production.sha') IS NOT NULL ORDER BY created_at LIMIT 1").get(landingUrl);
  if(previous && !campaign) {
    const existing=store.job(previous.id);
    return existing.data.manualCatalog?existing:store.update(existing.id,existing.state,{manualCatalog:true});
  }
  const sourceUrl=campaign?`${landingUrl}?xyz_campaign=${encodeURIComponent(campaign.kind+'-'+campaign.day)}`:landingUrl;
  let job=store.insert({title:game.title,sourceUrl,manualCatalog:true,...(campaign?{socialCampaign:campaign}:{})});
  if(job.data.research && job.data.manualCatalog)return job;
  const sha=(await repository.git(['rev-parse','HEAD'],root)).trim();
  const research={title:game.title,launchUrl:d.url,sourceUrl:d.source || d.url,historicPlatforms:game.platforms || (game.platform?[game.platform]:[]),
    variant:d.variant || 'unspecified',edition:d.edition || 'Browser edition',requiresAccount:false,requiresOwnFiles:false,
    actions:[{kind:'wait',selector:'',value:'10000'}]};
  const data={manualCatalog:true,research,implementation:{title:game.title,edition:research.edition,genre:entry.genre,hashtags:[entry.slug.replace(/-/g,'')]},
    validated:{sha,id:entry.id,slug:entry.slug,landingUrl},deployed:{sha}};
  job=store.update(job.id,'manual_preparing',data);
  if(deferProduction)return job;
  const production=await repository.production(job);
  return store.update(job.id,'manual_preparing',{production});
}
export async function advanceAnnouncement(pipeline,job) {
  const {store}=pipeline;
  if(!job.data.production) {
    const production=await pipeline.repository.production(job);
    job=store.update(job.id,job.state,{production});
  }
  if(job.data.evidence?.verification!=='http_page_only' || Date.now()-Date.parse(job.data.evidence.checkedAt)>86_400_000) {
    pipeline.event(job,'telegram_verifying',`${job.data.research.title}: comprobando que el enlace responde antes de anunciarlo.`);
    const evidence=await checkLaunchPage(pipeline,job);
    job=store.update(job.id,'manual_preparing',{evidence});
  }
  if(!job.data.creative) {
    const creative=await pipeline.creative(job);
    job=store.update(job.id,'manual_ready',{creative});
    pipeline.event(job,'telegram_creative',`${job.data.research.title}: imagen y vídeo preparados.`);
  }
  if(job.state!=='complete') {
    await pipeline.publish(job,{manual:true});
    job=store.job(job.id);
    await pipeline.monitor(job);
  }
  return store.job(job.id);
}
