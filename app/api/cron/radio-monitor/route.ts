import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { mergeFeatureFlags } from '@/config/featureFlags';
import { GLOBAL_SETTINGS_ID } from '@/lib/api/systemSettings';
import { requireCronAuth } from '@/lib/cronAuth';
import { withErrorHandler } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { createServiceRoleSupabaseClient } from '@/lib/supabase/server';
import { parseRadioMonitorSettings } from '@/lib/radio/constants';
import { probeStation } from '@/lib/radio/probeStation';
import { createTrustedRadioFetch, isTrustedRadioUrl, trustedRadioOrigins } from '@/lib/radio/trustedRadioFetch';
import { insertAirplayEvent, listWorkerStations, loadCatalogIndex, markStationProbed, touchHeartbeat } from '@/lib/radio/stationRepository';
import { acquireMonitorLease, releaseMonitorLease } from '@/lib/radio/monitorLease';
import { runServerlessMonitor } from '@/lib/radio/serverlessMonitor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const BATCH_START_BUDGET_MS = 30_000;
const PROBE_TIMEOUT_MS = 3_000;

export const GET = withErrorHandler(async (req: NextRequest) => {
  requireCronAuth(req);
  if (process.env.RADIO_MONITOR_RUNTIME !== 'vercel') {
    return NextResponse.json({ skipped: 'serverless monitoring disabled' });
  }
  const allowed = trustedRadioOrigins(process.env.RADIO_MONITOR_TRUSTED_ORIGINS ?? '');
  if (!allowed.size) return NextResponse.json({ skipped: 'no trusted origins configured' });
  const db = createServiceRoleSupabaseClient();
  const token = randomUUID();
  const started = Date.now();
  if (!(await acquireMonitorLease(db, token, new Date(started)))) {
    return NextResponse.json({ skipped: 'lease held' });
  }
  try {
    const { data, error } = await db.from('system_settings').select('featureFlags, radioMonitor')
      .eq('id', GLOBAL_SETTINGS_ID).maybeSingle();
    if (error) throw new Error(error.message);
    const flags = mergeFeatureFlags(data?.featureFlags && typeof data.featureFlags === 'object' && !Array.isArray(data.featureFlags)
      ? data.featureFlags as Record<string, unknown> : {});
    const settings = parseRadioMonitorSettings(data?.radioMonitor);
    if (!settings.enabled || !flags.radioMonitorEnabled) return NextResponse.json({ skipped: 'feature disabled' });
    const [catalog, stations] = await Promise.all([loadCatalogIndex(db), listWorkerStations(db)]);
    const eligible = stations.filter(station =>
      isTrustedRadioUrl(station.streamUrl, allowed) || isTrustedRadioUrl(station.nowPlayingUrl, allowed));
    const fetchImpl = createTrustedRadioFetch(allowed);
    const totals = await runServerlessMonitor({
      settings, featureEnabled: true, now: new Date(), stations: eligible, catalog,
      probe: station => probeStation(station, { userAgent: settings.userAgent, timeoutMs: PROBE_TIMEOUT_MS, fetchImpl }),
      insertEvent: event => insertAirplayEvent(db, event),
      markProbed: (id, patch) => markStationProbed(db, id, patch),
      heartbeat: payload => touchHeartbeat(db, { ...payload, workerVersion: 'radio-monitor-vercel-1' }),
    }, Date.now, started + BATCH_START_BUDGET_MS);
    return NextResponse.json({ success: true, ...totals, eligibleStations: eligible.length });
  } finally {
    try { await releaseMonitorLease(db, token); }
    catch (error) { logger.error('Radio lease release failed', { error: String(error) }); }
  }
});
