import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
export function nextState(old,healthy,now=Date.now()) {
  const state={failures:0,alerted:false,lastAlert:0,...old};let alert=null;
  if(healthy){if(state.alerted)alert='recovery';state.failures=0;state.alerted=false;}
  else {state.failures++;if(state.failures>=2 && (!state.alerted || now-state.lastAlert>=6*3600000)){alert='down';state.alerted=true;state.lastAlert=now;}}
  return {state,alert};
}
async function main() {
  const cfg=JSON.parse(process.env.XYZ_EXTERNAL_MONITOR_CONFIG || '{}');
  if(!cfg.host || !/^[a-zA-Z0-9.-]+$/.test(cfg.host) || cfg.user!=='xyzmonitor' || !cfg.privateKey || !cfg.knownHosts || !cfg.botToken || !/^\d+$/.test(cfg.chatId))throw Error('monitor_configuration_missing');
  const dir=mkdtempSync(join(tmpdir(),'xyz-monitor-'));let healthy=false;
  try {writeFileSync(join(dir,'key'),cfg.privateKey,{mode:0o600});writeFileSync(join(dir,'known_hosts'),cfg.knownHosts,{mode:0o600});
    const r=spawnSync('ssh',['-i',join(dir,'key'),'-o','IdentitiesOnly=yes','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o',`UserKnownHostsFile=${join(dir,'known_hosts')}`,'-o','ConnectTimeout=15','-o','ConnectionAttempts=1',`${cfg.user}@${cfg.host}`],{timeout:45000,encoding:'utf8'});
    healthy=r.status===0 && r.stdout.trim()==='XYZ_HEALTHY';
  }finally{rmSync(dir,{recursive:true,force:true});}
  const notify=async(kind,test=false)=>{
    const labels={down:'ALERTA: el VPS o el contenedor de XYZ Games no responde correctamente en dos comprobaciones externas consecutivas.',recovery:'RECUPERADO: el VPS y el contenedor de XYZ Games vuelven a responder correctamente.'};
    const r=await fetch(`https://api.telegram.org/bot${cfg.botToken}/sendMessage`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:cfg.chatId,text:`${test?'PRUEBA DEL MONITOR EXTERNO\n':''}${labels[kind]}\nComprobado desde ${process.env.GITHUB_ACTIONS==='true'?'GitHub Actions':'una prueba local externa'}, fuera del VPS.`,disable_web_page_preview:true}),signal:AbortSignal.timeout(20000)});
    if(!r.ok || !(await r.json()).ok)throw Error('monitor_telegram_failed');
  };
  const repo=process.env.GITHUB_REPOSITORY,token=process.env.GITHUB_TOKEN;
  if(!/^[\w.-]+\/[\w.-]+$/.test(repo || '') || !token)throw Error('monitor_repository_missing');
  const api=async(path,method='GET',body)=>{const r=await fetch(`https://api.github.com/repos/${repo}/${path}`,{method,headers:{Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});if(r.status===404 && method==='GET')return null;if(!r.ok)throw Error(`monitor_state_http_${r.status}`);return r.status===204?null:r.json();};
  const branch='xyz-monitor-state';let ref=await api(`git/ref/heads/${branch}`);
  if(!ref){const base=await api(`git/ref/heads/${process.env.MONITOR_DEFAULT_BRANCH || 'main'}`);await api('git/refs','POST',{ref:`refs/heads/${branch}`,sha:base.object.sha});}
  const file=await api(`contents/.xyz-monitor.json?ref=${branch}`),old=file?JSON.parse(Buffer.from(file.content,'base64').toString()):{};
  const {state,alert}=nextState(old,healthy);if(alert)await notify(alert);
  const day=new Date().toISOString().slice(0,10);
  // Retain a daily health record and transition state independently of the VPS.
  const next={...state,lastRecordDay:day};
  if(JSON.stringify(next)!==JSON.stringify(old))await api('contents/.xyz-monitor.json','PUT',{message:`Record XYZ monitor status (${healthy?'healthy':'unavailable'}) [skip ci]`,branch,content:Buffer.from(JSON.stringify(next,null,2)+'\n').toString('base64'),...(file?{sha:file.sha}:{})});
  if(process.env.MONITOR_TEST_ALERT==='true'){if(!healthy)throw Error('test_requires_healthy_vps');await notify('down',true);await notify('recovery',true);}
  console.log(JSON.stringify({healthy,consecutiveFailures:state.failures,notification:alert || null,testAlerts:process.env.MONITOR_TEST_ALERT==='true'}));
}
if(process.argv[1]===fileURLToPath(import.meta.url))main().catch(()=>{console.error('External monitor failed; check configuration, SSH access, state storage or Telegram delivery.');process.exitCode=1;});
