import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {resolve} from 'node:path';
import {findArtwork} from '../runtime/lib/media.mjs';
test('an unavailable artwork search can use original title artwork without inventing image rights',async t=>{
 const dir=await mkdtemp(resolve(tmpdir(),'xyz-art-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const job={id:'test',data:{research:{title:'Example Game'}}},cfg={state:dir,configDir:dir,allowTypographicFallback:true};
 const result=await findArtwork(job,cfg,{json:async()=>{throw new Error('offline');}});
 assert.equal(result.artwork.kind,'typographic');assert.equal(result.artwork.path,undefined);assert.equal(result.music,null);
 await assert.rejects(findArtwork(job,{...cfg,allowTypographicFallback:false},{json:async()=>{throw new Error('offline');}}),/offline/);
});
