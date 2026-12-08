import { NextResponse } from 'next/server';
import { withErrorHandler } from '@/lib/errors';
import { createServiceRoleSupabaseClient } from '@/lib/supabase/server';
export const dynamic = 'force-dynamic';
export const GET = withErrorHandler(async () => {
  if (process.env.SPONSORSHIP_ENABLED !== 'true') return NextResponse.json({ campaigns:[] });
  const now = new Date().toISOString();
  const { data,error } = await createServiceRoleSupabaseClient().from('sponsor_campaigns')
    .select('id,name,category,url,description').eq('enabled',true)
    .lte('starts_at',now).gt('ends_at',now).order('name').limit(50);
  if (error) throw new Error(error.message);
  return NextResponse.json({campaigns:data ?? []}, {headers:{'Cache-Control':'public, max-age=60'}});
});
