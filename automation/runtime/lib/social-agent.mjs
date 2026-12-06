import {readFileSync} from 'node:fs';
import {Deferred} from './config.mjs';
export const SKILL_COMMIT='d03c56bb598be770c60b201f94237e5d1a4268a6';
export function socialModel(store){return store.get('social-model')==='chatgpt'?'chatgpt':'claude';}
export function socialProvider(store){return socialModel(store)==='claude'?'claude':'codex';}
export function selectSocialModel(store,value){if(!['claude','chatgpt'].includes(value))throw new Deferred('invalid_social_model');store.set('social-model',value);return value;}
export function instagramInstructions(){return ['ig-caption','ig-human'].map(s=>readFileSync(new URL(`../../config/instagram-agent-skill/skills/${s}/SKILL.md`,import.meta.url),'utf8')).join('\n\n');}
const text={type:'string'};
const schema={type:'object',additionalProperties:false,properties:{instagram:text,tiktok:text,twitter:text,ask:{type:'string',enum:['play','follow']}},required:['instagram','tiktok','twitter','ask']};
export async function socialDraft(p,job){
 const model=socialModel(p.store),r=job.data.research;
 const result=await p.agents.ask(socialProvider(p.store),job.id,'social-copy',`${instagramInstructions()}\nXYZ ADAPTER: The owner explicitly authorized automatic Buffer delivery of static game-cover Reels and X image posts. Produce ONLY a brief English first-line hook for each of the three networks and choose ONE ask (play or follow). The adapter supplies the verified edition/demo label, browser-games keywords, daily date, attribution, hashtags and network-specific CTA. No filesystem/tools needed: local skill cleanup/lint runs in the adapter after you return. Do not request examples or change the format, schedule or engagement policy. The caption carries the hook (Job B). Keep each hook at most 110 characters, one line, include the exact game title. If the title exceeds 80 characters, repeat the title alone. Use a simple factual statement about discovering this browser edition; no new game facts. Do not include URLs, hashtags, platforms, numbers except the game title, comparisons, popularity, urgency, gameplay quality, compatibility, free/full-game claims, prices or unverifiable outcomes. Do not include a second ask in hooks. For a daily pick never say new/just launched/now available. Follow the stored copy-style experiment when possible. Return JSON only.\nVERIFIED INPUT: ${JSON.stringify({title:r.title,variant:r.variant,genre:job.data.implementation?.genre,daily:job.data.socialCampaign?.kind==='daily',copyStyle:p.store.get('active-social-strategy')?.copyStyle || 'title-first'})}`,schema);
 validateSocialDraft(result,r.title,job.data.socialCampaign?.kind==='daily');
 return {version:1,model,provider:model==='claude'?'claude':'codex',skill:SKILL_COMMIT,at:Date.now(),...result};
}
export function validateSocialDraft(result,title,daily=false){
 for(const n of ['instagram','tiktok','twitter']){const h=result[n];if(typeof h!=='string'||h.length>Math.max(125,title.length)||!h.includes(title)||/[\n\r#@]|https?:|www\./i.test(h))throw new Deferred('social_copy_invalid');const rest=h.replace(title,'');if(/\b(free|full game|guarantee\w*|emulat\w*|best|viral|millions?|download|tested|flawless|comment|save|share|follow|link|buy|click|tap)\b|\d/i.test(rest)||daily&&/\b(new|launched|now available|just released)\b/i.test(rest))throw new Deferred('social_copy_unsupported_claim');}
 if(!['play','follow'].includes(result.ask))throw new Deferred('social_copy_invalid');
}
