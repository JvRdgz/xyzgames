import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import https from 'node:https';
import { Rejected, Deferred } from './config.mjs';

export function isPublicIp(ip) {
  ip = ip.toLowerCase();
  if (isIP(ip) === 6) {
    // Only global-unicast IPv6. Reject mapped, translation, local and multicast ranges.
    return /^[23][0-9a-f]{0,3}:/.test(ip) && !ip.startsWith('2001:db8:') && !ip.startsWith('2001:0:');
  }
  if (isIP(ip) !== 4) return false;
  const [a,b] = ip.split('.').map(Number);
  return !(a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127)
    || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && [0,168].includes(b))
    || (a === 198 && [18,19,51].includes(b)) || (a === 203 && b === 0));
}
export async function assertPublicUrl(value, resolver = lookup) {
  let url;
  try { url = new URL(value); } catch { throw new Rejected('invalid_url'); }
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) throw new Rejected('unsafe_url');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (/^(localhost|.*\.(localhost|local|internal))$/i.test(host)) throw new Rejected('private_destination');
  const addresses = isIP(host) ? [{ address: host, family: isIP(host) }] : await resolver(host, { all: true });
  if (!addresses.length || addresses.some(a => !isPublicIp(a.address))) throw new Rejected('private_destination');
  return { url, addresses };
}
export async function publicRequest(value, { headers = {}, maxBytes = 3_000_000, timeout = 25_000, redirects = 5 } = {}) {
  const { url, addresses } = await assertPublicUrl(value);
  const address = addresses.find(x => x.family === 4) || addresses[0];
  const result = await new Promise((resolve, reject) => {
    const req = https.request(url, { headers: { 'User-Agent': 'XYZGamesAutomation/1.0 (+https://xyzgamesonline.com)', ...headers },
      lookup: (_host, options, cb) => options?.all ? cb(null, [address]) : cb(null, address.address, address.family) }, res => {
      const chunks = []; let size = 0;
      res.on('data', chunk => { size += chunk.length; if (size > maxBytes) res.destroy(new Error('response_too_large')); else chunks.push(chunk); });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks), url: url.href }));
      res.on('error', () => reject(new Deferred('network_body_failed')));
    });
    req.setTimeout(timeout, () => req.destroy(new Error('timeout')));
    req.on('error', () => reject(new Deferred('network_request_failed')));
    req.end();
  });
  if ([301,302,303,307,308].includes(result.status) && result.headers.location) {
    if (!redirects) throw new Rejected('too_many_redirects');
    return publicRequest(new URL(result.headers.location, value).href, { headers: {}, maxBytes, timeout, redirects: redirects-1 });
  }
  return result;
}
export async function publicJson(url, options) {
  const r = await publicRequest(url, options);
  if (r.status !== 200) throw new Deferred(`remote_http_${r.status}`);
  try { return JSON.parse(r.body.toString()); } catch { throw new Deferred('invalid_remote_json'); }
}
export const pageText = html => String(html).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 24_000);
