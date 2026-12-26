import {canonical} from './config.mjs';
const genres={action:['action','ActionGames'],adventure:['adventure','AdventureGames'],fighting:['fighting','FightingGames'],platformer:['platform','PlatformGames'],puzzle:['puzzle','PuzzleGames'],racing:['racing','RacingGames'],rpg:['role-playing','RPGGames'],sandbox:['sandbox','SandboxGames'],shooter:['shooter','ShooterGames'],sports:['sports','SportsGames'],stealth:['stealth','StealthGames']};
const platforms=new Set(['PS1','PS2','PS3','PS4','Xbox','PC','Nintendo']);
const safeTag=s=>String(s).replace(/[^a-zA-Z0-9]/g,'').slice(0,34);
export function socialSeo(job,cfg={}) {
  const d=job.data,r=d.research,title=String(r.title).slice(0,140),genre=Object.hasOwn(genres,d.implementation?.genre)?genres[d.implementation.genre]:null;
  const historic=[...new Set(r.historicPlatforms || [])].filter(p=>platforms.has(p));
  const retro=historic.some(x=>['PS1','PS2'].includes(x));
  const variant={demo:'browser demo',adaptation:'browser adaptation',multiplayer:'multiplayer browser edition'}[r.variant] || 'browser edition';
  const keyword=genre?`${genre[0]} browser games`:'browser games';
  const date=d.socialCampaign?.kind==='daily'?d.socialCampaign.day:null;
  const defaultLead=date?`Today's browser-game pick (${date}): ${title}.`:`${title} — ${variant}, now on XYZ Games.`;
  const lead=cfg.copyStyle==='play-first'?`Play ${title} in your browser — ${variant}.${date?'\nDaily pick · '+date: '\nNow on XYZ Games.'}`:defaultLead;
  const detail=`Discover ${keyword}${retro?' and retro gaming':''}. ${r.variant==='demo'?'Try the demo in your browser.':'Play this '+variant+' in your browser.'}`;
  const tags=[safeTag(title),'BrowserGames',genre?.[1],historic.find(x=>x!=='PC')?`${historic.find(x=>x!=='PC')}Games`:null,'XYZGames'].filter(Boolean).filter((x,i,a)=>a.findIndex(v=>canonical(v)===canonical(x))===i).slice(0,5);
  const credit=[d.creative?.rights?.artwork?.credit,d.creative?.rights?.music?.credit].filter(Boolean).join(' | ');
  const url=d.validated.landingUrl,cta='Follow XYZ Games for browser-game discoveries and daily picks.';
  const captions={};
  for(const network of ['instagram','tiktok','twitter']) {
    const editorial=d.socialEditorial;
    const hashtags=tags.slice(0,network==='twitter'?2:network==='tiktok'?3:5).map(x=>'#'+x).join(' ');
    let body=`${lead}\n${detail}\n${url}\n${network==='tiktok'?'Follow for daily browser-game discoveries.':cta}\n${hashtags}${credit?'\n'+credit:''}`;
    if(editorial){
      const hook=editorial[network];
      const edition=hook.toLowerCase().includes(variant)?'':`${variant.charAt(0).toUpperCase()+variant.slice(1)} on XYZ Games.`;
      const daily=date?'Daily pick · '+date:'';
      const ask=network==='twitter'?`Play: ${url}`:editorial.ask==='follow'?'Follow for browser-game discoveries.':'Play via the link in bio.';
      body=[hook,edition,daily,ask,credit,hashtags].filter(Boolean).join('\n\n');
    }
    if(network==='twitter' && body.length>280)body=`${date?`Today's browser pick (${date}): `:''}${title.slice(0,75)} — ${variant}.\nPlay in your browser: ${url}\n${hashtags}${credit?'\n'+credit:''}`;
    if(network==='twitter' && body.length>280)body=`${date?`Daily pick ${date}: `:''}${title.slice(0,50)} — ${variant}.\n${url}${credit?'\n'+credit:''}`;
    if(network==='twitter' && body.length>280)throw Error('seo_caption_credit_exceeds_limit');
    captions[network]=body;
  }
  return {version:2,keywords:[title,'browser games',...(genre?[genre[0]+' games']:[]),...(retro?['retro gaming']:[])],hashtags:tags,captions,
    overlay:{headline:date?'TODAY’S BROWSER GAME':'PLAY IN YOUR BROWSER',subtitle:(genre?genre[0].toUpperCase()+' · ':'')+'BROWSER EDITION'},
    altText:`XYZ Games graphic showing the title ${title}, promoting its ${variant}, with XYZ Games branding.`,
    restrictions:['No unsupported full-game, native-console emulation or gameplay-tested claims.','No invented popularity, followers or reach guarantees.','No irrelevant trending hashtags or automated engagement farming.']};
}
