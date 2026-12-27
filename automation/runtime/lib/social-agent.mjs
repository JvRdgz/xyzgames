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
 const result=await p.agents.ask(socialProvider(p.store),job.id,'social-copy',`${instagramInstructions()}\nXYZ ADAPTER: The owner explicitly authorized automatic Buffer delivery of static game-cover Reels and X image posts. Write a coherent English caption core for each network (one or two sentences) and choose ONE ask (play or follow). Include the exact game title ONCE in each core. Include the verified browser variant naturally: browser demo for demos, browser adaptation for adaptations, otherwise browser edition. Mention the genre only if supplied and natural; integrate browser-game search terms as normal language, never a keyword list. Do not repeat the title, edition label or the same meaning in another sentence. The adapter will append ONE CTA, the date for daily picks, attribution and targeted hashtags; it will NOT append another title or subtitle. No URLs, hashtags, CTA or dates in the core. Keep Instagram/TikTok cores under 230 characters and X under 150. Do not invent plot, mechanics, visuals, performance, compatibility, full/free-game availability, popularity or urgency. For daily picks never call the game new/latest/just launched. No filesystem/tools needed: local cleanup/lint runs in the adapter. Do not request examples or change the Reel-only format, schedule or engagement policy. Return JSON only.\nVERIFIED INPUT: ${JSON.stringify({title:r.title,variant:r.variant,genre:job.data.implementation?.genre,daily:job.data.socialCampaign?.kind==='daily',copyStyle:p.store.get('active-social-strategy')?.copyStyle || 'title-first'})}`,schema);
 validateSocialDraft(result,r.title,job.data.socialCampaign?.kind==='daily',r.variant);
 return {version:2,model,provider:model==='claude'?'claude':'codex',skill:SKILL_COMMIT,at:Date.now(),...result};
}
export function countTitleMentions(text,title){
 const escaped=title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 return [...String(text).matchAll(new RegExp('(?<![\\p{L}\\p{N}])'+escaped+'(?![\\p{L}\\p{N}])','giu'))].length;
}
export function validateSocialDraft(result,title,daily=false,variant=''){
 for(const n of ['instagram','tiktok','twitter']){const h=result[n];if(typeof h!=='string'||h.length>Math.max(n==='twitter'?170:260,title.length+60)||countTitleMentions(h,title)!==1||/[\n\r#@]|https?:|www\./i.test(h))throw new Deferred('social_copy_invalid');const rest=h.replace(title,'');if(/\b(free|full game|guarantee\w*|emulat\w*|best|viral|millions?|download|tested|flawless|comment|save|share|follow|link|buy|click|tap)\b|\d/i.test(rest)||daily&&/\b(new|latest|launched|now available|just released)\b/i.test(rest))throw new Deferred('social_copy_unsupported_claim');
 if(variant){const label=variant==='demo'?'browser demo':variant==='adaptation'?'browser adaptation':'browser edition';if(!h.toLowerCase().includes(label))throw new Deferred('social_copy_edition_missing');}}
 if(!['play','follow'].includes(result.ask))throw new Deferred('social_copy_invalid');
}
