#!/usr/bin/env node
let input = '';
for await (const chunk of process.stdin) input += chunk;
const fields = Object.fromEntries(input.trim().split('\n').map(line => { const at=line.indexOf('='); return [line.slice(0,at),line.slice(at+1)]; }));
if (process.argv[2] === 'get' && fields.protocol === 'https' && fields.host === 'github.com' && process.env.XYZ_GITHUB_TOKEN) {
  process.stdout.write(`username=x-access-token\npassword=${process.env.XYZ_GITHUB_TOKEN}\n\n`);
}
