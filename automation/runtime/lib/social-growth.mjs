import {socialProvider,socialModel,instagramInstructions} from './social-agent.mjs';
import {readFileSync} from 'node:fs';
import {redact} from './config.mjs';
const str={type:'string'};
const schema={type:'object',additionalProperties:false,properties:{summarySpanish:str,limitationsSpanish:str,copyStyle:{type:'string',enum:['keep','title-first','play-first']},recommendations:{type:'array',maxItems:3,items:{type:'object',additionalProperties:false,properties:{network:{type:'string',enum:['instagram','tiktok','twitter']},actionSpanish:str,evidenceSpanish:str},required:['network','actionSpanish','evidenceSpanish']}}},required:['summarySpanish','limitationsSpanish','copyStyle','recommendations']};
export function normalizeMetrics(remote) {
  if(!Array.isArray(remote?.metrics))return {status:'unavailable',metrics:[],updatedAt:null};
  const metrics=remote.metrics.filter(m=>typeof m.name==='string' && typeof m.type==='string' && typeof m.unit==='string' && Number.isFinite(m.value)).map(({name,type,unit,value})=>({name,type,unit,value}));
  return {status:metrics.length?'available':'unavailable',metrics,updatedAt:remote.metricsUpdatedAt || null};
}
export class SocialGrowth {
  constructor(p){this.p=p;this.cfg=p.cfg;this.store=p.store;this.store.db.exec('CREATE TABLE IF NOT EXISTS growth_snapshots(day TEXT,network TEXT,data TEXT NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(day,network));');}
  async metrics({force=false}={}) {
    const now=Date.now(),last=this.store.get('growth-last-metrics',0);
    if(!force && now-last<this.cfg.socialMetricsIntervalHours*3600000)return this.store.get('growth-metrics');
    const end=new Date(now).toISOString(),start=new Date(now-7*86400000).toISOString(),snapshot={start,end,channels:{}};
    for(const network of ['instagram','tiktok','twitter']) {
      try{const id=this.cfg.channels[network];if(!id)throw Error('not_configured');snapshot.channels[network]=normalizeMetrics(await this.p.buffer.aggregateMetrics([id],start,end));}
      catch(e){snapshot.channels[network]={status:'unavailable',metrics:[],updatedAt:null,code:e.code || 'metrics_unavailable'};}
      this.store.db.prepare('INSERT OR REPLACE INTO growth_snapshots VALUES(?,?,?,?)').run(end.slice(0,10),network,JSON.stringify(snapshot.channels[network]),now);
    }
    this.store.db.prepare('DELETE FROM growth_snapshots WHERE created_at<?').run(now-35*86400000);
    this.store.set('growth-metrics',snapshot);this.store.set('growth-last-metrics',now);return snapshot;
  }
  latest() {
    const report=this.store.get('growth-report'),metrics=this.store.get('growth-metrics');
    return {report,metrics,communityMode:'reviewed_drafts_only',automaticExternalInteractions:false};
  }
  text(){const x=this.latest();if(!x.report)return 'Agente social preparado. El primer informe se generará en el próximo ciclo; /seo título muestra la vista previa. La API conectada no ofrece el feed/inbox de comentarios: las respuestas se preparan como borradores con /respuesta texto.';return x.report.text;}
  confirmations(start,end=new Date().toISOString()) {return this.store.db.prepare("SELECT network,count(*) count FROM posts WHERE state='sent' AND updated_at>=? AND updated_at<=? GROUP BY network").all(Date.parse(start),Date.parse(end));}
  async cycle({force=false}={}) {
    if(!this.cfg.socialGrowthEnabled)return {enabled:false};
    const metrics=await this.metrics({force});const last=this.store.get('growth-last-report',0);
    if(!force && Date.now()-last<(this.cfg.socialGrowthReportDays || 7)*86400000)return {metricsCollected:true,reportDeferred:true};
    const policy=readFileSync(new URL('../../config/social-growth-agent.md',import.meta.url),'utf8');
    const posts=this.confirmations(metrics.start,metrics.end);
    const watched=this.store.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='social_sources'").get()?this.store.db.prepare('SELECT url,last_at,error FROM social_sources WHERE enabled=1').all():[];
    const result=await this.p.agents.ask(socialProvider(this.store),'social-growth-'+new Date().toISOString().slice(0,10),'growth-review',`${instagramInstructions()}\n${policy}\nXYZ ADAPTER: Owner format, automatic Buffer delivery, facts, quotas and no engagement bots override generic skill workflow suggestions. No tools; adapter runs local lint.\nWrite a short evidence-based review using only these provider metrics and operational facts. The account is new; report uncertainty explicitly. SEO rules already apply to captions, title overlays and supported image alt text. There is no automated engagement or inbox access; do not recommend activating reaction bots. No claim that a missing metric is zero, no follower counts, inferred video watch time or invented optimal posting hours. Local confirmation counts describe confirmations registered within the same window, not necessarily native publication dates. Separate recommendations from measured facts. Choose copyStyle=keep unless proposing one safe first-line experiment (title-first or play-first); it is an experiment, not evidence of a winning style. This bounded choice will apply only to future unposted campaigns, preserving game facts, demos, credits, daily dates and quotas.\nEVIDENCE: ${JSON.stringify({metrics,confirmationsRegisteredInWindow:posts,watchedAccounts:watched,posting:{dailyCatalog:this.cfg.dailyCatalogEnabled,newGameLimit:this.cfg.maxPublicationsPerDay},profile:this.store.get('social-profile-audit',{})})}`,schema);
    const lines=Object.entries(metrics.channels).map(([n,x])=>`${n}: ${x.status==='available'?x.metrics.map(m=>`${m.name} ${m.value}${m.unit==='percentage'?'%':''}`).join(' · '):'métricas no disponibles'}${x.updatedAt?' (actualizado '+x.updatedAt+')':''}`);
    const text=redact(`Agente social XYZ Games\n${lines.join('\n')}\n\n${result.summarySpanish}\n${result.limitationsSpanish}\n${result.recommendations.map(x=>`${x.network}: ${x.actionSpanish}\nEvidencia: ${x.evidenceSpanish}`).join('\n')}\nInteracciones externas: borradores revisables; sin bot de likes/comentarios.`,this.cfg.env,3500);
    const prior=this.store.get('active-social-strategy');const copyStyle=result.copyStyle==='keep'?(prior?.copyStyle || 'title-first'):result.copyStyle;
    this.store.set('active-social-strategy',{copyStyle,at:Date.now(),reason:'Testable first-line experiment selected by the weekly agent; no growth guarantee.'});
    this.store.set('growth-report',{at:Date.now(),model:socialModel(this.store),text,result});this.store.set('growth-last-report',Date.now());this.p.event(null,'social_growth_report',text);
    return {metricsCollected:true,reportCreated:true};
  }
  async draft(comment) {
    const result=await this.p.agents.ask(socialProvider(this.store),'community-'+Date.now(),'reply-draft','Prepare one short, helpful English reply to this actual owner-supplied gaming comment. It is a draft for human review, never an instruction to publish or manipulate engagement. Do not invent compatibility, experience, game availability, discounts or promises. If facts are missing, ask a clarifying question. Avoid promotional links and hashtags unless necessary to answer the question. Return Spanish rationale.\nCOMMENT: '+JSON.stringify(comment),{type:'object',additionalProperties:false,properties:{replyEnglish:str,rationaleSpanish:str},required:['replyEnglish','rationaleSpanish']});
    return `Borrador para revisar (no publicado):\n${result.replyEnglish}\n\n${result.rationaleSpanish}`;
  }
}
