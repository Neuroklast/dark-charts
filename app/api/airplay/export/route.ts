import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-auth';
import { ApiError, withErrorHandler } from '@/lib/errors';
import { createServiceRoleSupabaseClient } from '@/lib/supabase/server';
import { requireEntitlement } from '@/lib/billing/service';
import { listOwnedAirplayArtists } from '@/lib/radio/ownedCatalog';
import { listRadioAirplayViews } from '@/lib/radio/stationRepository';
import { getRadioMonitorSettings } from '@/lib/radio/settings';
import type { AirplayEventView } from '@/lib/radio/airplayQuery';
import { airplayCsv } from '@/lib/radio/csv';

export const maxDuration = 60;
const DAY = 86_400_000;
const PAGE = 500;
const MAX_ROWS = 10_000;
export const GET = withErrorHandler(async (req: NextRequest) => {
  const auth = await requireAuth(req);
  if (auth.isDemo || (auth.role !== 'BAND' && auth.role !== 'LABEL')) throw new ApiError(403, 'Band or label account required');
  const db = createServiceRoleSupabaseClient();
  await requireEntitlement(db, auth.userId, auth.role === 'BAND' ? 'artist_airplay' : 'label_airplay');
  const id = z.string().uuid().parse(req.nextUrl.searchParams.get('artistId'));
  const days = z.coerce.number().int().min(1).max(90).parse(req.nextUrl.searchParams.get('days') ?? 30);
  const artists = await listOwnedAirplayArtists(db, auth.userId, auth.role);
  if (!artists.some(a => a.id === id)) throw new ApiError(404, 'Artist not found in your catalog');
  const now = Date.now();
  const settings = await getRadioMonitorSettings(db);
  const events: AirplayEventView[] = [];
  while (events.length <= MAX_ROWS) {
    const page = await listRadioAirplayViews(db, { artistId: id, limit: PAGE, offset: events.length,
      from: new Date(now - days * DAY).toISOString(), to: new Date(now).toISOString(), minConfidence: settings.minMatchConfidence });
    events.push(...page);
    if (page.length < PAGE) break;
  }
  if (events.length > MAX_ROWS) throw new ApiError(422, 'Too many observations; choose a shorter period');
  return new NextResponse(airplayCsv(events), { headers: {
    'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="airplay.csv"',
    'Cache-Control': 'private, no-store',
  } });
});
