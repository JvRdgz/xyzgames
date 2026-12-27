import test from 'node:test';
import assert from 'node:assert/strict';
import {isRecoverableFailure,retryDelayMs} from '../runtime/lib/retry-policy.mjs';
test('recoverable outages use bounded exponential backoff; invalid games and broken code remain gated',()=>{
 for(const c of ['network_request_failed','buffer_channel_not_ready:instagram','buffer_http_503','buffer_upload_http_429','quota_or_auth:codex','command_timeout:claude','daily_research_budget','deployment_pending'])assert.equal(isRecoverableFailure(c),true,c);
 for(const c of ['not_eligible_one_click','private_destination','owner_cancelled','website_check_failed:test','production_not_confirmed','buffer_post_rejected','social_delivery_failed','unexpected_failure'])assert.equal(isRecoverableFailure(c),false,c);
 assert.equal(retryDelayMs(1),30*60_000);assert.equal(retryDelayMs(2),60*60_000);assert.equal(retryDelayMs(1000),6*60*60_000);
});
