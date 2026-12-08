import {Deferred} from './config.mjs';
import {pageText} from './net.mjs';

// The owner requested page accessibility for catalog discovery and announcements.
// This is explicitly separate from evidence of actual gameplay.
export async function checkLaunchPage(pipeline,job) {
  const url=job.data.research.launchUrl;
  await pipeline.assertPublicUrl(url);
  const response=await pipeline.publicRequest(url);
  if(response.status!==200)throw new Deferred('launch_page_unavailable');
  const text=pageText(response.body.toString());
  if(!text.trim() || /access denied|verify (?:you are|you.re) human|just a moment|page not found/i.test(text))throw new Deferred('launch_page_interstitial');
  return {result:'page_accessible',verification:'http_page_only',url,finalUrl:response.url || url,
    checkedAt:new Date().toISOString(),httpStatus:response.status,notes:'Launch page responds successfully. Gameplay was not started or tested, as requested by the owner.'};
}
