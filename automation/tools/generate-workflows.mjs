import { writeFileSync } from 'node:fs';
import { STAGES } from '../runtime/lib/config.mjs';
const root=new URL('../workflows/',import.meta.url);
const nodes=[], connections={};
const link=(from,to,index=0)=>{
  connections[from]??={main:[]}; connections[from].main[index]??=[];
  connections[from].main[index].push({node:to,type:'main',index:0});
};
const manual='Ejecutar ciclo',schedule='Cada 30 minutos';
nodes.push({id:'manual',name:manual,type:'n8n-nodes-base.manualTrigger',typeVersion:1,position:[0,0],parameters:{}});
nodes.push({id:'schedule',name:schedule,type:'n8n-nodes-base.scheduleTrigger',typeVersion:1.2,position:[0,180],parameters:{rule:{interval:[{field:'minutes',minutesInterval:30}]}}});
const labels={editorial:'Catálogo diario y cuentas vigiladas',discover:'Buscar juegos',research:'Investigar con Codex',verify:'Comprobar página del juego',implement:'Preparar datos con Claude',validate:'Validar catálogo y web',deploy:'Desplegar en GitHub Pages',production:'Verificar producción',creative:'Crear portada y vídeo',publish:'Publicar con Buffer',monitor:'Confirmar publicaciones',notify:'Enviar avisos Telegram'};
let previous=null;
for (const [index,stage] of STAGES.entries()) {
  const x=300+index*850, name=labels[stage], wait=`Esperar ${stage}`, poll=`Consultar ${stage}`, running=`Sigue ${stage}`;
  nodes.push({id:`start-${stage}`,name,retryOnFail:true,maxTries:3,waitBetweenTries:5000,type:'n8n-nodes-base.httpRequest',typeVersion:4.2,position:[x,0],parameters:{method:'POST',url:'http://127.0.0.1:8765/operations',sendBody:true,specifyBody:'json',jsonBody:JSON.stringify({stage}),options:{timeout:15000}}});
  nodes.push({id:`wait-${stage}`,name:wait,type:'n8n-nodes-base.wait',typeVersion:1.1,position:[x+200,0],parameters:{resume:'timeInterval',amount:10,unit:'seconds'},webhookId:`xyz-wait-${stage}`});
  nodes.push({id:`poll-${stage}`,name:poll,type:'n8n-nodes-base.httpRequest',typeVersion:4.2,position:[x+400,0],parameters:{url:`={{ 'http://127.0.0.1:8765/operations/' + $('${name}').first().json.id }}`,options:{timeout:15000}}});
  nodes.push({id:`if-${stage}`,name:running,type:'n8n-nodes-base.if',typeVersion:2.2,position:[x+600,0],parameters:{conditions:{options:{caseSensitive:true,leftValue:'',typeValidation:'strict',version:2},conditions:[{id:`condition-${stage}`,leftValue:'={{ $json.status }}',rightValue:'running',operator:{type:'string',operation:'equals'}}],combinator:'and'}}});
  if (previous) link(previous,name,1); else {link(manual,name);link(schedule,name);}
  link(name,wait);link(wait,poll);link(poll,running);link(running,wait,0);previous=running;
}
nodes.push({id:'status',name:'Resumen del ciclo',type:'n8n-nodes-base.httpRequest',typeVersion:4.2,position:[300+STAGES.length*850,0],parameters:{url:'http://127.0.0.1:8765/status',options:{timeout:15000}}});
link(previous,'Resumen del ciclo',1);
const workflow={id:'xyzGamesPipeline',name:'XYZ Games — descubrimiento, web y redes',active:false,nodes,connections,settings:{executionOrder:'v1',timezone:'Europe/Madrid',executionTimeout:14400,errorWorkflow:'xyzGamesErrors01'},pinData:{}};
writeFileSync(new URL('pipeline.json',root),JSON.stringify(workflow,null,2)+'\n');
const errors={id:'xyzGamesErrors01',name:'XYZ Games — avisos de error de n8n',active:false,nodes:[
  {id:'error',name:'Error de n8n',type:'n8n-nodes-base.errorTrigger',typeVersion:1,position:[0,0],parameters:{}},
  {id:'notify',name:'Registrar y avisar',type:'n8n-nodes-base.httpRequest',typeVersion:4.2,position:[300,0],parameters:{method:'POST',url:'http://127.0.0.1:8765/workflow-error',options:{timeout:15000}}}
],connections:{'Error de n8n':{main:[[{node:'Registrar y avisar',type:'main',index:0}]]}},settings:{executionOrder:'v1'},pinData:{}};
writeFileSync(new URL('errors.json',root),JSON.stringify(errors,null,2)+'\n');
