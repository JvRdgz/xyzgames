import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {archiveName,restrictedDriveConfig,uploadBackup,DRIVE_REMOTE} from '../runtime/offsite-backup.mjs';

const name='xyz-state-20261205T000000Z.tar.gz';
test('offsite backup accepts generated archive names and confines Google access to app-created files',()=>{
  assert.equal(archiveName(name),name);
  for(const value of ['../'+name,name+'.age','xyz-state-$(whoami).tar.gz','other.tar.gz'])assert.throws(()=>archiveName(value));
  assert.doesNotThrow(()=>restrictedDriveConfig('[xyzdrive]\ntype = drive\nscope = drive.file\ntoken = hidden\n'));
  for(const value of ['[xyzdrive]\ntype = drive\nscope = drive\n','[another]\ntype=drive\nscope=drive.file\n','[xyzdrive]\ntype=local\nscope=drive.file\n'])assert.throws(()=>restrictedDriveConfig(value));
});
async function fixture(t,mismatch=false) {
  const root=await mkdtemp(join(tmpdir(),'xyz-offsite-')),inputDir=join(root,'input'),privateDir=join(root,'private');
  await mkdir(inputDir);await mkdir(privateDir);
  await writeFile(join(inputDir,name),'PRIVATE_TELEGRAM_AND_AGENT_CREDENTIALS');
  await writeFile(join(privateDir,'rclone.conf'),'[xyzdrive]\ntype=drive\nscope=drive.file\ntoken=mock-secret\n');
  await writeFile(join(privateDir,'recipient.txt'),'age1test-public-recipient\n');
  const calls=[];
  const runner=async(command,args)=>{
    calls.push({command,args});
    if(command==='age') {await writeFile(args[args.indexOf('--output')+1],'age-encryption.org/v1\nMOCK_AUTHENTICATED_CIPHERTEXT');return '';}
    if(args[0]==='lsjson') {
      const bytes=await readFile(join(privateDir,'outbox',name+'.age'));
      return JSON.stringify({Size:bytes.length,Hashes:{md5:mismatch?'wrong':createHash('md5').update(bytes).digest('hex')}});
    }
    return '';
  };
  t.after(()=>rm(root,{recursive:true,force:true}));
  return {inputDir,privateDir,calls,runner};
}
test('only the encrypted archive is uploaded and verified before retention and local cleanup',async t=>{
  const f=await fixture(t);const result=await uploadBackup(name,f);
  assert.equal(result.verified,true);
  const copy=f.calls.find(c=>c.command==='rclone' && c.args[0]==='copyto');
  assert.equal(copy.args[1],join(f.privateDir,'outbox',name+'.age'));
  assert.equal(copy.args[2],DRIVE_REMOTE+'/'+name+'.age');
  assert.equal(f.calls.filter(c=>c.command==='rclone').some(c=>c.args.includes(join(f.inputDir,name))),false);
  const deletion=f.calls.find(c=>c.args[0]==='delete');
  assert.deepEqual(deletion.args.slice(0,7),['delete',DRIVE_REMOTE,'--include','xyz-state-*.tar.gz.age','--min-age','14d','--drive-use-trash=true']);
  await assert.rejects(access(join(f.privateDir,'outbox',name+'.age')));
  assert.equal(await readFile(join(f.inputDir,name),'utf8'),'PRIVATE_TELEGRAM_AND_AGENT_CREDENTIALS');
});
test('a mismatched cloud checksum preserves the local encrypted copy and never rotates cloud backups',async t=>{
  const f=await fixture(t,true);
  await assert.rejects(uploadBackup(name,f),/cloud_backup_not_verified/);
  assert.equal(f.calls.some(c=>c.args[0]==='delete'),false);
  await access(join(f.privateDir,'outbox',name+'.age'));
});
test('unrestricted Google scope stops the backup before encryption or upload',async t=>{
  const f=await fixture(t);await writeFile(join(f.privateDir,'rclone.conf'),'[xyzdrive]\ntype=drive\nscope=drive\n');
  await assert.rejects(uploadBackup(name,f),/restricted_drive_scope_required/);
  assert.equal(f.calls.length,0);
});
