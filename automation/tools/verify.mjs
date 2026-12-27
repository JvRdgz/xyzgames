import { readdirSync,readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const root=resolve(import.meta.dirname,'..');
const walk=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(resolve(dir,e.name)):[resolve(dir,e.name)]);
for (const file of [...walk(resolve(root,'runtime')),...walk(resolve(root,'tools')),...walk(resolve(root,'tests'))].filter(f=>f.endsWith('.mjs'))) {
  const result=spawnSync(process.execPath,['--check',file],{stdio:'inherit'});
  if(result.status!==0)process.exit(1);
}
const stages=JSON.parse(readFileSync(resolve(root,'workflows/pipeline.json')));
if(stages.active!==false || !stages.settings.errorWorkflow)throw new Error('workflow_defaults');
const names=new Set(stages.nodes.map(n=>n.name));
for(const edges of Object.values(stages.connections))for(const branch of edges.main || [])for(const edge of branch)if(!names.has(edge.node))throw new Error('broken_workflow_edge');
const secrets=/Bearer\s+(?!YOUR_|\$\{)[a-zA-Z0-9_-]{20,}|sk-ant-|sk-proj-|ghp_[A-Za-z0-9]{20,}/;
for(const dir of ['workflows','config'])for(const file of walk(resolve(root,dir)))if(secrets.test(readFileSync(file,'utf8')))throw new Error('possible_embedded_credential');
const lock=JSON.parse(readFileSync(resolve(root,'package-lock.json')));
const pkg=JSON.parse(readFileSync(resolve(root,'package.json')));
for(const [name,version]of Object.entries(pkg.dependencies))if(lock.packages[`node_modules/${name}`]?.version!==version)throw new Error('lock_mismatch');
console.log(`Syntax, ${stages.nodes.length} workflow nodes/connections, credential scan and dependency versions: OK.`);
