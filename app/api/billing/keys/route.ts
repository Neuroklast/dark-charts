import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-auth';
import { ApiError, withErrorHandler } from '@/lib/errors';
import { createServiceRoleSupabaseClient } from '@/lib/supabase/server';
import { requireEntitlement } from '@/lib/billing/service';
import { newApiKey, hashApiKey } from '@/lib/billing/apiKeys';
async function account(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.isDemo) throw new ApiError(403, 'Demo account');
  return { db: createServiceRoleSupabaseClient(), userId: auth.userId };
}
export const GET = withErrorHandler(async req => {
  const { db, userId } = await account(req);
  const { data, error } = await db.from('commercial_api_keys').select('id,label,created_at,revoked_at').eq('user_id', userId);
  if (error) throw new Error(error.message);
  return NextResponse.json({ keys: data }, { headers: { 'Cache-Control': 'private, no-store' } });
});
export const POST = withErrorHandler(async req => {
  const { db, userId } = await account(req);
  await requireEntitlement(db, userId, 'data_api');
  const { label } = z.object({ label: z.string().trim().min(1).max(80) }).parse(await req.json());
  const key = newApiKey();
  const { error } = await db.from('commercial_api_keys').insert({ user_id: userId, label, key_hash: hashApiKey(key) });
  if (error) throw new Error(error.message);
  return NextResponse.json({ key }, { headers: { 'Cache-Control': 'private, no-store' } });
});
export const DELETE = withErrorHandler(async req => {
  const { db, userId } = await account(req);
  const id = z.string().uuid().parse(req.nextUrl.searchParams.get('id'));
  const { error } = await db.from('commercial_api_keys').update({ revoked_at: new Date().toISOString() })
    .eq('user_id', userId).eq('id', id).is('revoked_at', null);
  if (error) throw new Error(error.message);
  return NextResponse.json({ success: true });
});
