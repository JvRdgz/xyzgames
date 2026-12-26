import { mkdir, writeFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { readJson, canonical, slugify, Deferred, Rejected } from './config.mjs';
import { run, cleanEnv } from './process.mjs';
import { publicRequest } from './net.mjs';

export const DATA_FILES = ['src/data/other-platforms.json','src/data/editorial.json','src/data/playtests.json','src/data/images.json','src/data/changelog.json','src/data/link-status.json'];
export function catalogEntries(root) {
  const c=readJson(resolve(root,'catalogo-ps2.json')), e=readJson(resolve(root,'src/data/other-platforms.json'));
  return [...c.games, ...c.otherPlatforms, ...e.games];
}
export function knownGame(root, research) {
  const editorial=readJson(resolve(root,'src/data/editorial.json')).games;
  return catalogEntries(root).some(g => [g.title,...(editorial[g.title]?.aliases || [])].some(title=>canonical(title) === canonical(research.title))
    || [g.url,...(g.destinations || []).map(x=>x.url)].filter(Boolean).some(u=>new URL(u).href === new URL(research.launchUrl).href));
}
export function publishedPageMatches(body,title,launchUrl,landingUrl) {
  const html=String(body).replace(/&amp;/g,'&').replace(/&#(?:39|x27);/gi,"'").replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
  if(!html.includes(title))return false;
  const expected=new URL(launchUrl).href;
  return [...html.matchAll(/href=["']([^"']+)["']/g)].some(([,href])=>{try{return new URL(href,landingUrl).href===expected;}catch{return false;}});
}
export function applyCatalog(root, data) {
  const {research:r, implementation:i, evidence:e} = data;
  if (!['pass','page_accessible'].includes(e?.result) || !r?.title || canonical(i.title) !== canonical(r.title)) throw new Rejected('invalid_catalog_evidence');
  if (knownGame(root,r)) throw new Rejected('already_in_catalog');
  const extra=readJson(resolve(root,DATA_FILES[0])), editorial=readJson(resolve(root,DATA_FILES[1]));
  const images=readJson(resolve(root,DATA_FILES[3])), news=readJson(resolve(root,DATA_FILES[4]));
  const tests=readJson(resolve(root,DATA_FILES[2])), links=readJson(resolve(root,DATA_FILES[5]));
  const entries=Object.values(editorial.games);
  const id=`g${String(Math.max(0,...entries.map(x=>Number(x.id.replace(/^g/,''))||0))+1).padStart(3,'0')}`;
  const slug=slugify(r.title);
  if (!slug || entries.some(x=>x.slug === slug)) throw new Rejected('catalog_slug_collision');
  const platforms=[...new Set(r.historicPlatforms.map(p=>['PS2','PS3','PC'].includes(p)?p:'Otras'))];
  const date=new Date().toISOString().slice(0,10);
  extra.games.push({title:r.title,platforms:platforms.length?platforms:['Otras'],platformSource:r.platformSource,
    editorialRank:Math.max(...catalogEntries(root).map(g=>g.editorialRank||0))+1,
    rankReason:'Incorporación automática verificada; añadida al final del catálogo existente.', reviewDate:date,
    destinations:[{url:r.launchUrl,source:r.sourceUrl,edition:i.edition,variant:r.variant,browserPlatform:'Web'}]});
  editorial.games[r.title]={id,slug,genre:i.genre,aliases:i.aliases};
  if(e.result==='pass')tests.tests.push({url:r.launchUrl,date:e.date,browser:e.browser,device:e.device,result:'pass',notes:e.notes});
  images.images[id]={status:'pending',title:r.title,reason:'no-specific-pd-logo',detail:'La automatización social investiga el material gráfico con procedencia registrada.'};
  news.entries.unshift({date,type:'added',gameId:id,note:e.result==='pass'?'Nueva edición web incorporada después de una prueba de interacción.':'Nueva edición web incorporada tras comprobar el acceso a la página de lanzamiento; sin prueba de partida.'});
  links.results[r.launchUrl]={url:r.launchUrl,checkedAt:e.checkedAt,httpStatus:200,finalUrl:e.finalUrl,title:r.title,outcome:'ok',detail:e.result==='pass'?'Prueba automatizada de interacción y auditoría visual.':'Página accesible por HTTPS. Partida no probada.'};
  return {id,slug,files:{[DATA_FILES[0]]:extra,[DATA_FILES[1]]:editorial,[DATA_FILES[2]]:tests,[DATA_FILES[3]]:images,[DATA_FILES[4]]:news,[DATA_FILES[5]]:links}};
}
export class Repository {
  constructor(cfg, runner=run) { this.cfg=cfg; this.run=runner; }
  env(auth=false) { return {...cleanEnv(this.cfg),...(auth && this.cfg.env.GITHUB_TOKEN ? {XYZ_GITHUB_TOKEN:this.cfg.env.GITHUB_TOKEN}: {})}; }
  async git(args, cwd, auth=false) {
    return this.run('git',['-c','core.hooksPath=/dev/null','-c','credential.helper=!node /opt/xyz/runtime/git-credential.mjs',...args],{cwd,env:this.env(auth),timeout:120_000});
  }
  async checkout(id) {
    const root=resolve(this.cfg.state,'workspaces',id);
    await mkdir(root,{recursive:true});
    if (!existsSync(resolve(root,'.git'))) {
      await this.git(['clone','--depth','1','--branch',this.cfg.branch,`https://github.com/${this.cfg.repository}.git`,'.'],root,true);
    }
    return root;
  }
  async snapshot(id='_catalog') {
    const root=await this.checkout(id);
    await this.git(['fetch','--depth','1','origin',this.cfg.branch],root,true);
    await this.git(['reset','--hard','FETCH_HEAD'],root);
    return root;
  }
  async validate(job) {
    const root=await this.checkout(job.id);
    await this.git(['fetch','--depth','1','origin',this.cfg.branch],root,true);
    await this.git(['reset','--hard','FETCH_HEAD'],root);
    const base=(await this.git(['rev-parse','HEAD'],root)).trim();
    const patch=applyCatalog(root,job.data);
    for (const [file,value] of Object.entries(patch.files)) await writeFile(resolve(root,file),JSON.stringify(value,null,2)+'\n');
    const env=cleanEnv(this.cfg);
    const report=[];
    const checksFile=resolve(this.cfg.state,'jobs',job.id,'checks.json');
    await mkdir(resolve(this.cfg.state,'jobs',job.id),{recursive:true});
    await this.run('npm',['ci','--ignore-scripts','--no-audit','--no-fund'],{cwd:root,env,timeout:600_000,maxBytes:8_000_000});
    for (const args of [['test'],['run','build'],['run','check:dist'],['run','test:e2e']]) {
      try {
        const output=await this.run('npm',args,{cwd:root,env,timeout:600_000,maxBytes:8_000_000});
        report.push({command:['npm',...args],ok:true,summary:output.slice(-3000)});
      }catch(e){
        report.push({command:['npm',...args],ok:false,code:e.code || 'check_failed'});
        await writeFile(checksFile,JSON.stringify(report,null,2));
        throw new Deferred(`website_check_failed:${args.join(':')}`);
      }
      await writeFile(checksFile,JSON.stringify(report,null,2));
    }
    const files=(await this.git(['diff','--name-only'],root)).trim().split('\n').filter(Boolean);
    if (files.some(f=>!DATA_FILES.includes(f))) throw new Rejected('unexpected_repository_change');
    await this.git(['add','--',...DATA_FILES],root);
    await this.git(['-c','user.name=XYZ Games Automation','-c','user.email=xyz-automation@users.noreply.github.com','commit','-m',`Add verified browser edition: ${job.data.research.title.replace(/[\r\n]/g,' ')}`],root);
    const sha=(await this.git(['rev-parse','HEAD'],root)).trim();
    const landingUrl=`${this.cfg.productionUrl.replace(/\/$/,'')}/en/juego/${patch.slug}/`;
    return {root,base,sha,id:patch.id,slug:patch.slug,landingUrl,validatedAt:new Date().toISOString()};
  }
  async deploy(job) {
    if (!this.cfg.deployEnabled) throw new Deferred('deployment_disabled');
    if (!this.cfg.env.GITHUB_TOKEN) throw new Deferred('github_token_missing');
    const v=job.data.validated;
    await access(resolve(v.root,'.git'));
    const remote=(await this.git(['ls-remote','origin',`refs/heads/${this.cfg.branch}`],v.root,true)).trim().split(/\s/)[0];
    if (remote === v.sha) return {sha:v.sha,pushedAt:new Date().toISOString()};
    if (remote !== v.base) throw new Deferred('repository_advanced_revalidate');
    await this.git(['push','origin',`${v.sha}:refs/heads/${this.cfg.branch}`],v.root,true);
    return {sha:v.sha,pushedAt:new Date().toISOString()};
  }
  async production(job) {
    const headers=this.cfg.env.GITHUB_TOKEN ? {Authorization:`Bearer ${this.cfg.env.GITHUB_TOKEN}`} : {};
    const url=`https://api.github.com/repos/${this.cfg.repository}/actions/workflows/${this.cfg.deployWorkflow}/runs?head_sha=${job.data.deployed.sha}&per_page=10`;
    const response=await publicRequest(url,{headers});
    if (response.status !== 200) throw new Deferred('github_deployment_query_failed');
    const runs=JSON.parse(response.body).workflow_runs || [];
    const run=runs.find(x=>x.head_sha === job.data.deployed.sha && x.head_branch === this.cfg.branch);
    if (!run || run.status !== 'completed') throw new Deferred('deployment_pending');
    if (run.conclusion !== 'success') throw new Deferred('deployment_failed');
    const page=await publicRequest(job.data.validated.landingUrl);
    if (page.status !== 200 || !publishedPageMatches(page.body.toString(),job.data.research.title,job.data.research.launchUrl,job.data.validated.landingUrl)) throw new Deferred('production_content_not_confirmed');
    return {checkedAt:new Date().toISOString(),workflowUrl:run.html_url,url:job.data.validated.landingUrl,sha:run.head_sha};
  }
}
