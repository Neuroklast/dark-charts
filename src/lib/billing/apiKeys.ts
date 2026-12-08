import { createHash, randomBytes } from 'node:crypto';
import type { AppSupabaseClient } from '@/types/supabase-client';
import { requireEntitlement } from './service';
import { ApiError } from '@/lib/errors';

export const API_KEY_PREFIX = 'dc_live_';
export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}
export function newApiKey(): string {
  return API_KEY_PREFIX + randomBytes(32).toString('hex');
}
export async function verifyCommercialKey(db: AppSupabaseClient, token: string): Promise<string> {
  if (!/^dc_live_[0-9a-f]{64}$/.test(token)) throw new ApiError(401, 'Invalid API key');
  const { data, error } = await db.from('commercial_api_keys').select('user_id').eq('key_hash', hashApiKey(token)).is('revoked_at', null).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new ApiError(401, 'Invalid API key');
  const { data: user, error: userError } = await db.from('users').select('isSuspended').eq('id', data.user_id).maybeSingle();
  if (userError) throw new Error(userError.message);
  if (!user || user.isSuspended) throw new ApiError(403, 'Account unavailable');
  const quota = await db.rpc('consume_commercial_api_quota', { p_user_id: data.user_id });
  if (quota.error) throw new Error(quota.error.message);
  if (quota.data !== true) throw new ApiError(429, 'Commercial API quota exceeded');
  await requireEntitlement(db, data.user_id, 'data_api');
  return data.user_id;
}
