import type { AppSupabaseClient } from '@/types/supabase-client';

const LEASE_ID = 'vercel-radio-lease';
const LEASE_MS = 90_000;

/** Atomic compare-and-set on the existing heartbeat table; no new schema. */
export async function acquireMonitorLease(db: AppSupabaseClient, token: string, now: Date): Promise<boolean> {
  const { error: seedError } = await db.from('radio_monitor_heartbeat')
    .upsert({ id: LEASE_ID, seenAt: new Date(0).toISOString() }, { onConflict: 'id', ignoreDuplicates: true });
  if (seedError) throw new Error(seedError.message);
  const { data, error } = await db.from('radio_monitor_heartbeat')
    .update({ seenAt: new Date(now.getTime() + LEASE_MS).toISOString(), workerVersion: token })
    .eq('id', LEASE_ID).lt('seenAt', now.toISOString()).select('id').maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function releaseMonitorLease(db: AppSupabaseClient, token: string): Promise<void> {
  const { error } = await db.from('radio_monitor_heartbeat')
    .update({ seenAt: new Date(0).toISOString() })
    .eq('id', LEASE_ID).eq('workerVersion', token);
  if (error) throw new Error(error.message);
}
