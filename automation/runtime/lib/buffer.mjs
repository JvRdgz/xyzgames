import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { Deferred, NETWORKS } from './config.mjs';

const POST_FIELDS = 'id text status externalLink channelId createdAt';
export class BufferClient {
  constructor(cfg, fetchImpl = fetch) { this.cfg = cfg; this.fetch = fetchImpl; }
  async query(query, variables = {}) {
    if (!this.cfg.env.BUFFER_API_KEY) throw new Deferred('buffer_not_configured');
    let response;
    try { response = await this.fetch('https://api.buffer.com', { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${this.cfg.env.BUFFER_API_KEY}` }, body:JSON.stringify({query,variables}), signal:AbortSignal.timeout(30_000) }); }
    catch { throw new Deferred('buffer_transport_unknown'); }
    if (!response.ok) throw new Deferred(`buffer_http_${response.status}`);
    const result = await response.json();
    if (result.errors?.length || !result.data) throw new Deferred('buffer_graphql_error');
    return result.data;
  }
  async aggregateMetrics(channelIds,startDateTime,endDateTime) {
    return (await this.query('query($input:AggregatedPostMetricsInput!){aggregatedPostMetrics(input:$input){metrics{name value type unit} metricsUpdatedAt}}',{input:{organizationId:this.cfg.bufferOrganizationId,channelIds,startDateTime,endDateTime}})).aggregatedPostMetrics;
  }
  async accounts() { return (await this.query('query { account { organizations { id } } }')).account.organizations; }
  async channels() {
    return (await this.query('query($input:ChannelsInput!){ channels(input:$input){ id service name externalLink isDisconnected isLocked isQueuePaused linkShortening{isEnabled} } }', {input:{organizationId:this.cfg.bufferOrganizationId}})).channels;
  }
  async upload(file) {
    const body = await readFile(file);
    if (body.length > 95*1024*1024) throw new Deferred('asset_too_large');
    const metadata = `filename ${Buffer.from(basename(file)).toString('base64')},organizationId ${Buffer.from(this.cfg.bufferOrganizationId).toString('base64')}`;
    const response = await this.fetch('https://uploads.buffer.com/uploads', {
      method:'POST', headers:{ Authorization:`Bearer ${this.cfg.env.BUFFER_API_KEY}`, 'Tus-Resumable':'1.0.0', 'Content-Type':'application/offset+octet-stream', 'Upload-Length':String(body.length), 'Upload-Metadata':metadata },
      body, signal:AbortSignal.timeout(120_000), redirect:'error',
    });
    if (!response.ok) throw new Deferred(`buffer_upload_http_${response.status}`);
    const asset = await response.json();
    if (!asset.id || asset.status !== 'ready') throw new Deferred('buffer_asset_not_ready');
    return asset.id;
  }
  async create(input) {
    const result = (await this.query(`mutation($input:CreatePostInput!){ createPost(input:$input){ __typename ... on PostActionSuccess { post { ${POST_FIELDS} } } ... on MutationError { message } } }`, {input})).createPost;
    if (!result?.post?.id) {
      const error = new Deferred('buffer_post_rejected'); error.definitelyRejected = true; throw error;
    }
    return result.post;
  }
  async get(id) { return (await this.query(`query($input:PostInput!){post(input:$input){${POST_FIELDS}}}`, {input:{id}})).post; }
  async retry(id) {
    const payload=(await this.query(`mutation($input:PublishPostNowInput!){publishPostNow(input:$input){... on PostActionSuccess{post{${POST_FIELDS}}}... on MutationError{message}}}`,{input:{id}})).publishPostNow;
    if (!payload?.post?.id) throw new Deferred('buffer_retry_not_accepted');
    return payload.post;
  }
  async reconcile(channelId, text, since, landingUrl='') {
    let after = null, matches = [];
    for (let page=0; page<10; page++) {
      const result = (await this.query(`query($input:PostsInput!,$after:String){posts(input:$input,first:100,after:$after){edges{node{${POST_FIELDS}}}pageInfo{hasNextPage endCursor}}}`, {
        input:{organizationId:this.cfg.bufferOrganizationId,filter:{channelIds:[channelId],startDate:new Date(since-60_000).toISOString()}}, after,
      })).posts;
      matches.push(...(result.edges || []).map(x=>x.node).filter(p=>(p.text === text || (landingUrl && p.text.includes(landingUrl))) && p.channelId === channelId));
      if (!result.pageInfo.hasNextPage) return matches;
      after = result.pageInfo.endCursor;
    }
    throw new Deferred('buffer_reconciliation_incomplete');
  }
}
export function postInput(network, channelId, text, assetId, title, altText = '') {
  if (!NETWORKS.includes(network)) throw new Deferred('unsupported_network');
  const input = { channelId, text, needsApproval:false, schedulingType:'automatic', mode:'shareNow', aiAssisted:true,
    assets: network === 'twitter' ? [{image:{id:assetId,...(altText?{metadata:{altText}}:{})}}] : [{video:{id:assetId}}] };
  if (network === 'instagram') input.metadata={instagram:{type:'reel',shouldShareToFeed:true}};
  return input;
}
