import { NextResponse } from 'next/server';
import { z } from 'zod';
import { withAdminAuth } from '@/lib/adminAuth';
import { createServiceRoleSupabaseClient } from '@/lib/supabase/server';
import { sponsorInput } from '@/lib/billing/sponsors';

export const GET = withAdminAuth(async () => {
  const { data, error } = await createServiceRoleSupabaseClient().from('sponsor_campaigns').select('*').order('created_at',{ascending:false}).limit(100);
  if (error) throw new Error(error.message);
  return NextResponse.json({ campaigns:data }, {headers:{'Cache-Control':'private, no-store'}});
});
export const POST = withAdminAuth(async (req, adminId) => {
  const payload = sponsorInput.parse(await req.json());
  const db = createServiceRoleSupabaseClient();
  const { data, error } = await db.from('sponsor_campaigns').insert({...payload, created_by:adminId, enabled:false}).select('id').single();
  if (error) throw new Error(error.message);
  return NextResponse.json({ id:data.id }, {status:201});
});
export const PATCH = withAdminAuth(async (req, adminId) => {
  const { id, enabled } = z.object({ id:z.string().uuid(), enabled:z.boolean() }).parse(await req.json());
  const db = createServiceRoleSupabaseClient();
  const { data, error } = await db.from('sponsor_campaigns').update({ enabled }).eq('id',id).select('id').single();
  if (error) throw new Error(error.message);
  const audit = await db.from('audit_logs').insert({ adminId, action:'SPONSOR_PUBLICATION', details:{id,enabled} });
  if (audit.error) throw new Error(audit.error.message);
  return NextResponse.json({ id:data.id, enabled });
});
