import type { AppSupabaseClient } from '@/types/supabase-client';
import { listLabelRoster } from '@/lib/api/label-roster';
import { ApiError } from '@/lib/errors';

export async function listOwnedAirplayArtists(db: AppSupabaseClient, userId: string, role: string | undefined) {
  if (role === 'LABEL') return listLabelRoster(db, userId);
  if (role !== 'BAND') throw new ApiError(403, 'Band or label account required');
  const { data: band, error } = await db.from('band_profiles').select('artistId').eq('userId', userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!band?.artistId) return [];
  const { data: artist, error: artistError } = await db.from('artists').select('id,name')
    .eq('id', band.artistId).eq('isVisible', true).maybeSingle();
  if (artistError) throw new Error(artistError.message);
  return artist ? [{ id: artist.id as string, name: artist.name as string }] : [];
}
