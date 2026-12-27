import {readFile,mkdir,stat,realpath,rm,chmod} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {run} from './lib/process.mjs';

export const DRIVE_REMOTE='xyzdrive:XYZ Games Backups';
export function archiveName(value) {
  if(!/^xyz-state-\d{8}T\d{6}Z\.tar\.gz$/.test(value || ''))throw new Error('invalid_backup_name');
  return value;
}
export function restrictedDriveConfig(text) {
  const section=String(text).match(/^\[xyzdrive\]\s*\n([\s\S]*?)(?=^\[|$(?![\s\S]))/m)?.[1] || '';
  if(!/^type\s*=\s*drive\s*$/m.test(section) || !/^scope\s*=\s*drive\.file\s*$/m.test(section))throw new Error('restricted_drive_scope_required');
}
export async function uploadBackup(name,{inputDir='/backup-input',privateDir='/run/xyz-offsite',runner=run}={}) {
  name=archiveName(name);
  const input=resolve(await realpath(inputDir),name);
  if(await realpath(input)!==input || !(await stat(input)).isFile())throw new Error('invalid_backup_file');
  const config=join(privateDir,'rclone.conf'), recipients=join(privateDir,'recipient.txt');
  restrictedDriveConfig(await readFile(config,'utf8'));
  if(!(await readFile(recipients,'utf8')).trim())throw new Error('backup_recipient_missing');
  const outDir=join(privateDir,'outbox');await mkdir(outDir,{recursive:true,mode:0o700});
  const encrypted=join(outDir,name+'.age'), remote=DRIVE_REMOTE+'/'+name+'.age';
  const env={PATH:process.env.PATH,HOME:'/tmp',LANG:'C.UTF-8'};
  const options={env,timeout:600_000};
  await runner('age',['--encrypt','--recipients-file',recipients,'--output',encrypted,input],options);
  await chmod(encrypted,0o600);
  const header=await new Promise((ok,fail)=>{const s=createReadStream(encrypted,{start:0,end:21});let b='';s.on('data',x=>b+=x);s.on('end',()=>ok(b));s.on('error',fail);});
  if(!header.startsWith('age-encryption.org/v1\n'))throw new Error('encrypted_backup_required');
  const common=['--config',config,'--contimeout','20s','--timeout','1m','--retries','3','--low-level-retries','3','--stats','0','--log-level','ERROR'];
  await runner('rclone',['copyto',encrypted,remote,'--checksum',...common],options);
  const metadata=JSON.parse(await runner('rclone',['lsjson',remote,'--stat','--hash',...common],options));
  const hash=createHash('md5');for await(const chunk of createReadStream(encrypted))hash.update(chunk);
  if(metadata.Size!==(await stat(encrypted)).size || metadata.Hashes?.md5!==hash.digest('hex'))throw new Error('cloud_backup_not_verified');
  // Only expired encrypted archives in the dedicated folder; Drive trash remains recoverable.
  await runner('rclone',['delete',DRIVE_REMOTE,'--include','xyz-state-*.tar.gz.age','--min-age','14d','--drive-use-trash=true',...common],options);
  await rm(encrypted);
  return {uploaded:true,encrypted:true,verified:true,name:name+'.age',bytes:metadata.Size};
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  process.umask(0o077);
  try {console.log(JSON.stringify(await uploadBackup(process.argv[2])));}
  catch(e){console.error(JSON.stringify({uploaded:false,code:e.code || (/^[a-z_]+$/.test(e.message)?e.message:'offsite_backup_failed')}));process.exitCode=1;}
}
