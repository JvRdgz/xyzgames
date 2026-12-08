import {Deferred,NETWORKS} from './config.mjs';
import {isRecoverableFailure,retryDelayMs} from './retry-policy.mjs';
import {GAME_STAGE_FOR_STATE} from '../pipeline.mjs';
import {prepareCatalogAnnouncement,resolveCatalogUrl,advanceAnnouncement} from './catalog-announcement.mjs';

// The task owns no separate copy of pipeline progress. Every tick resumes the
// persisted job, including work completed by the normal n8n cycle meanwhile.
export async function incorporateFromTelegram(p,task,command) {
  const {cfg,store}=p;
  if(!cfg.telegramPublishEnabled)throw new Deferred('telegram_publishing_disabled');
  if(!cfg.deployEnabled || !cfg.publishEnabled)throw new Deferred('game_incorporation_disabled');
  if(new Set(command.networks).size!==3 || !NETWORKS.every(n=>command.networks.includes(n)))throw new Deferred('all_three_networks_required');
  await p.assertPublicUrl(command.url);
  let job=task.job_id?store.job(task.job_id):null;
  if(!job) {
    const root=await p.repository.snapshot();
    const existing=resolveCatalogUrl(root,command.url,cfg.productionUrl);
    job=existing?await prepareCatalogAnnouncement(p,existing.game.title,{deferProduction:true}):store.insert({title:command.title || new URL(command.url).hostname,sourceUrl:command.url,url:command.url,telegramRequested:true});
    if(job.data.lastError?.code==='owner_cancelled') {
      const state=job.data.manualCatalog?'manual_preparing':[['creative','creative'],['production','production'],['deployed','deployed'],['validated','validated'],['implementation','implemented'],['evidence','verified'],['research','researched']].find(([field])=>job.data[field])?.[1] || 'discovered';
      job=store.update(job.id,state,{lastError:null});
    }
    store.db.prepare('UPDATE telegram_tasks SET job_id=? WHERE id=?').run(job.id,task.id);
  }
  if(job.state==='needs_review' && isRecoverableFailure(job.data.lastError?.code)) {
    p.retryJob(job.id);job=store.job(job.id);
  }
  const alreadyComplete=job.state==='complete';
  if(['rejected','needs_review'].includes(job.state))throw new Deferred(job.data.lastError?.code || 'incorporation_needs_review');
  if(job.next_at>Date.now())return {done:false,reply:false,jobId:job.id,stage:job.state,nextAt:job.next_at};
  if(job.data.manualCatalog && !alreadyComplete) {
    try {job=await advanceAnnouncement(p,job);}
    catch(e){
      if(!e.deferred || !isRecoverableFailure(e.code))throw e;
      return {done:false,reply:false,jobId:job.id,stage:store.job(job.id).state,nextAt:Date.now()+(e.code==='deployment_pending'?60_000:retryDelayMs(task.attempts+1,cfg.retryMinutes)),code:e.code};
    }
  } else if(!alreadyComplete) {
    const stage=GAME_STAGE_FOR_STATE[job.state];
    if(!stage)throw new Deferred('incorporation_state_not_supported');
    await p.stage(stage,job.id);
    job=store.job(job.id);
    if(stage==='publish' && job.state==='publishing' && job.next_at<=Date.now()) {await p.stage('monitor',job.id);job=store.job(job.id);}
  }
  if(['rejected','needs_review'].includes(job.state))throw new Deferred(job.data.lastError?.code || 'incorporation_needs_review');
  const posts=store.posts(job.id).filter(x=>NETWORKS.includes(x.network)).map(x=>({network:x.network,state:x.state,url:x.data.url || null}));
  const complete=job.state==='complete' && NETWORKS.every(n=>posts.some(x=>x.network===n && x.state==='sent'));
  return {done:complete,reply:complete?alreadyComplete:false,jobId:job.id,stage:job.state,nextAt:job.next_at || undefined,
    text:complete?`${job.data.research.title}: disponible en la web y publicado en las tres redes.\nWeb: ${job.data.validated.landingUrl}\n${posts.map(x=>`${x.network}: ${x.url || x.state}`).join('\n')}`:'Incorporación en curso; se conserva el progreso hasta confirmar la web y las tres redes.',posts};
}
