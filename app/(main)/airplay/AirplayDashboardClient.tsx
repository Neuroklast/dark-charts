'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { authFetch } from '@/lib/auth/client-fetch';
import {
  AirplayDashboardView,
  type AirplayDashboardArtist,
} from '@/components/airplay/AirplayDashboardView';

export function AirplayDashboardClient() {
  const [disclaimer, setDisclaimer] = useState(
    'Publicly reachable scene radios we monitor — not a complete census of all internet radio.'
  );
  const [artists, setArtists] = useState<(AirplayDashboardArtist & { artistId?: string })[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [exportError, setExportError] = useState('');

  useEffect(() => {
    void (async () => {
      const res = await authFetch('/api/airplay/dashboard');
      if (res.status === 401) {
        setError('Sign in as a band or label to see detections.');
        return;
      }
      if (res.status === 403) {
        setError('Airplay detections are available for band and label accounts.');
        return;
      }
      if (!res.ok) {
        setError('Could not load airplay detections.');
        return;
      }
      const data = (await res.json()) as {
        disclaimer?: string;
        artists?: (AirplayDashboardArtist & { artistId?: string })[];
      };
      if (data.disclaimer) setDisclaimer(data.disclaimer);
      setArtists(data.artists ?? []);
    })();
  }, []);

  async function download(artistId: string) {
    try {
      const res = await authFetch('/api/airplay/export?artistId=' + encodeURIComponent(artistId) + '&days=30');
      if (!res.ok) throw new Error(res.status === 403 ? 'CSV export requires an eligible membership.' : 'Export failed.');
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement('a'); link.href = url; link.download = 'airplay.csv'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setExportError(e instanceof Error ? e.message : 'Export failed.'); }
  }
  if (error) {
    return <p className="text-sm text-muted-foreground">{error}</p>;
  }

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 space-y-4">
      <h1 className="text-3xl font-semibold">Airplay</h1>
      <AirplayDashboardView disclaimer={disclaimer} artists={artists} />
      <div className="space-y-2"><h2 className="text-lg font-semibold">Airplay CSV reports (30 days)</h2>
      <Link href="/membership">Membership and data access</Link>
      {exportError && <p role="alert">{exportError}</p>}
      {artists.map(artist => artist.artistId && <div key={artist.artistId}><Button variant="outline" onClick={() => void download(artist.artistId!)}>CSV: {artist.artist}</Button></div>)}</div>
    </section>
  );
}
