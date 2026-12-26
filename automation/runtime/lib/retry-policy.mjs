// Retry external outages and unavailable credentials without retrying rejected
// game eligibility, invalid content, failing website checks or unknown errors.
export function isRecoverableFailure(code='') {
  return /^(?:network_|command_timeout:|quota_or_auth:|daily_|buffer_channel_not_ready:)/.test(code)
    || /^(?:buffer_(?:upload_)?http_|remote_http_)(?:408|425|429|5\d\d)$/.test(code)
    || /^(?:buffer_(?:upload_)?http_40[13]|command_failed:(?:codex|claude)|claude_response_error|buffer_transport_unknown|buffer_asset_not_ready|buffer_reconciliation_incomplete|source_unavailable|launch_unavailable|launch_page_unavailable|evidence_source_unavailable|github_deployment_query_failed|production_content_not_confirmed|deployment_pending|operation_busy)$/.test(code);
}
export function retryDelayMs(attempt,baseMinutes=30) {
  const base=Math.min(6*60*60_000,Math.max(60_000,(baseMinutes || 30)*60_000));
  return Math.min(6*60*60_000,base*2**Math.min(10,Math.max(0,attempt-1)));
}
