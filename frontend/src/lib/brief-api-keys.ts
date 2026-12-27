import 'server-only';
import { randomBytes } from 'node:crypto';
import { RequestError } from '@/lib/analysis.mjs';
import { briefAdmin, digest, readStore } from './brief-service';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

const publicColumns = 'id,label,suffix,created_at,revoked_at';

export async function authenticateBriefKey(request: Request) {
  const token = /^Bearer (br_[A-Za-z0-9_-]{43})$/i.exec(request.headers.get('authorization') || '')?.[1];
  if (!token) throw new RequestError(401, 'Send a valid BriefResolve API key as a Bearer token.');
  const rate = await checkRateLimit({ id: 'brief-key', limit: 120, windowSeconds: 60 }, getClientIp(request));
  if (!rate.allowed) throw new RequestError(429, 'Too many API requests. Please wait and retry.', rate.retryAfterSeconds);
  const db = briefAdmin();
  const key = await readStore(db.from('brief_api_keys').select('owner_id').eq('token_hash', digest(token)).is('revoked_at', null).maybeSingle<{ owner_id: string }>());
  if (!key) throw new RequestError(401, 'The API key is invalid or revoked.');
  const owner = await readStore(db.from('profiles').select('user_id').eq('user_id', key.owner_id)
    .eq('role', 'client').eq('account_status', 'active').maybeSingle<{ user_id: string }>());
  if (!owner) throw new RequestError(401, 'The API key account is unavailable.');
  return owner.user_id;
}

export async function listBriefKeys(owner: string) {
  return await readStore(briefAdmin().from('brief_api_keys').select(publicColumns).eq('owner_id', owner)
    .order('created_at', { ascending: false }).limit(50)) || [];
}

export async function issueBriefKey(owner: string, label: string) {
  const token = `br_${randomBytes(32).toString('base64url')}`;
  const key = await readStore(briefAdmin().from('brief_api_keys')
    .insert({ owner_id: owner, label, token_hash: digest(token), suffix: token.slice(-4) }).select(publicColumns).single());
  return { key, token };
}

export async function revokeBriefKey(owner: string, id: string) {
  const db = briefAdmin();
  const changed = await readStore(db.from('brief_api_keys').update({ revoked_at: new Date().toISOString() })
    .eq('owner_id', owner).eq('id', id).is('revoked_at', null).select('id').maybeSingle());
  if (changed) return;
  const existing = await readStore(db.from('brief_api_keys').select('id').eq('owner_id', owner).eq('id', id).maybeSingle());
  if (!existing) throw new RequestError(404, 'API key not found.');
}
