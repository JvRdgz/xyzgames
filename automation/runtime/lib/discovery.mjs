import {createHash} from 'node:crypto';

const ownFiles=/requires? (?:your |the |original |gog |game |own )*(?:files|assets|data)|bring your own|upload (?:your|game|original)|🔑/i;
const link=cell=>[...cell.matchAll(/\[([^\]]*)\]\((https:\/\/[^\s)]+)\)/g)].map(([,label,url])=>({label,url}));
const clean=s=>s.replace(/<[^>]*>/g,' ').replace(/[*_`⭐▶📦]/gu,'').replace(/\s+/g,' ').trim();

// Listing a build is a discovery hint, never evidence of eligibility.
export function browserPortCandidates(markdown,repository) {
  const found=new Map(),discoverySourceUrl=`https://github.com/${repository}`;
  const add=(title,play,source,description)=>{
    title=clean(title);if(!title || title.length>140 || ownFiles.test(description))return;
    let url;try{url=new URL(play);if(url.protocol!=='https:' || url.username || url.password || url.port)return;}catch{return;}
    const repo=source?.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)(?:\/|$)/)?.[1];
    const candidate={title,sourceUrl:url.href,url:url.href,description:clean(description).slice(0,1200),discoverySourceUrl,
      sourceVersion:createHash('sha256').update(title+'\n'+url.href+'\n'+(repo||'')+'\n'+clean(description)).digest('hex'),...(repo?{repository:repo}:{})};
    if(!found.has(url.href))found.set(url.href,candidate);
  };
  for(const row of String(markdown).split(/\r?\n/)) {
    if(row.startsWith('- **')) {
      const title=row.match(/^- \*\*(.+?)\*\*/)?.[1],links=link(row),play=links.find(x=>/^play$/i.test(x.label));
      if(title && play)add(title,play.url,links.find(x=>/^source$/i.test(x.label))?.url,row);
    } else if(row.trim().startsWith('|')) {
      const cells=row.split('|').slice(1,-1);if(cells.length<3)continue;
      for(const play of link(cells[1]))add(cells[0],play.url,link(cells[2])[0]?.url,row);
    }
  }
  return [...found.values()];
}

export function isBrowserGameRepository(repo) {
  if(repo.archived || repo.fork || !repo.homepage?.startsWith('https://'))return false;
  const evidence=`${repo.description||''} ${(repo.topics||[]).join(' ')}`;
  if(obviousNonGameRepository(repo))return false;
  return /\b(?:browser|webassembly|wasm|webgl|html5|web.port|web.game|emscripten)\b/i.test(evidence)
    && /\b(?:game|games|port|remake|reimplementation|demo|playable)\b/i.test(evidence);
}
export function obviousNonGameRepository(repo) {
  return /\b(?:framework|sdk|toolchain|bindings|renderer|middleware|game development library|emulator frontend|collection of|curated list|awesome list)\b/i.test(`${repo.description||''} ${(repo.topics||[]).join(' ')}`);
}
