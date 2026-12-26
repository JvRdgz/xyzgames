import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { assertSubscription } from '../runtime/lib/agents.mjs';

test('Codex refuses saved API-key authentication even if a login exists',async()=>{
  const state=await mkdtemp(resolve(tmpdir(),'xyz-auth-'));
  try{
    await mkdir(resolve(state,'home/.codex'),{recursive:true});
    await writeFile(resolve(state,'home/.codex/auth.json'),JSON.stringify({auth_mode:'apikey',OPENAI_API_KEY:'fake-paid-key'}));
    await assert.rejects(assertSubscription('codex',{state,env:{}}),/subscription_auth_required/);
    await writeFile(resolve(state,'home/.codex/auth.json'),JSON.stringify({auth_mode:'chatgpt',tokens:{access_token:'fake-subscription'}}));
    await assert.doesNotReject(assertSubscription('codex',{state,env:{}}));
  }finally{await rm(state,{recursive:true,force:true});}
});
test('Claude requires OAuth subscription credentials and rejects a saved API helper',async()=>{
  const state=await mkdtemp(resolve(tmpdir(),'xyz-auth-'));
  try{
    await assert.rejects(assertSubscription('claude',{state,env:{}}),/subscription_login_missing/);
    await assert.doesNotReject(assertSubscription('claude',{state,env:{CLAUDE_CODE_OAUTH_TOKEN:'fake-subscription'}}));
    await mkdir(resolve(state,'home/.claude'),{recursive:true});
    await writeFile(resolve(state,'home/.claude/settings.json'),JSON.stringify({apiKeyHelper:'paid-key-command'}));
    await assert.rejects(assertSubscription('claude',{state,env:{CLAUDE_CODE_OAUTH_TOKEN:'fake-subscription'}}),/subscription_auth_required/);
  }finally{await rm(state,{recursive:true,force:true});}
});
