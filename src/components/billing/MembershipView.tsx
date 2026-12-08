'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { authFetch } from '@/lib/auth/client-fetch';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import type { BillingProduct } from '@/lib/billing/products';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

type Product = { product: BillingProduct; amount: number; currency: string; interval: string; intervalCount: number };
type Billing = { enabled: boolean; products: Product[]; active: BillingProduct[]; hasCustomer: boolean };
type Key = { id: string; label: string; created_at: string; revoked_at: string | null };
const names: Record<BillingProduct, string> = { supporter: 'Supporter', artist_airplay: 'Artist Airplay', label_airplay: 'Label Airplay', data_api: 'Data API' };
export function MembershipView() {
  const { user, isLoading } = useAuth();
  const { language } = useLanguage();
  const de = language === 'de';
  const [billing, setBilling] = useState<Billing | null>(null);
  const [keys, setKeys] = useState<Key[]>([]);
  const [secret, setSecret] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await authFetch('/api/billing');
    if (!r.ok) throw new Error('Billing unavailable');
    const data: Billing = await r.json();
    setBilling(data);
    if (data.active.includes('data_api')) {
      const k = await authFetch('/api/billing/keys');
      if (!k.ok) throw new Error('API keys unavailable');
      setKeys((await k.json()).keys ?? []);
    } else { setKeys([]); setSecret(''); }
  }, []);
  useEffect(() => {
    if (user?.isAuthenticated) void load().catch(e => setError(String(e)));
  }, [user?.isAuthenticated, load]);
  async function action(path: string, payload?: object, method = 'POST') {
    setBusy(true); setError(''); setSecret('');
    try {
      const r = await authFetch(path, { method, headers: { 'Content-Type': 'application/json' },
        body: payload ? JSON.stringify(payload) : undefined });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? 'Request failed');
      if (data.checkoutUrl || data.portalUrl) { window.location.assign(data.checkoutUrl ?? data.portalUrl); return; }
      await load();
      if (data.key) setSecret(data.key);
    } catch (e) { setError(e instanceof Error ? e.message : 'Request failed'); }
    finally { setBusy(false); }
  }
  const descriptions: Record<BillingProduct, string> = {
    supporter: de ? 'Freiwillige Unterstützung unabhängiger Charts. Keine Vorteile bei Abstimmungen.' : 'Voluntary support for independent charts. No voting benefits.',
    artist_airplay: de ? 'CSV-Berichte für den eigenen Künstlerkatalog.' : 'CSV reports for your own artist catalog.',
    label_airplay: de ? 'CSV-Berichte für Künstler deines Label-Rosters.' : 'CSV reports for artists in your label roster.',
    data_api: de ? 'Eigene widerrufbare Zugangsschlüssel zur bestehenden Daten-API.' : 'Dedicated revocable credentials for the existing data API.',
  };
  return <section className="mx-auto max-w-4xl px-4 py-8 space-y-6">
    <h1 className="text-3xl font-semibold">{de ? 'Mitgliedschaft und Datenzugang' : 'Membership and data access'}</h1>
    <p>{de ? 'Chartteilnahme, Stimmen und Gewichtung bleiben kostenlos und unabhängig von Zahlungen.' : 'Chart participation, votes and weighting stay free and independent of payments.'}</p>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {isLoading ? <p>{de ? 'Lädt…' : 'Loading…'}</p> : !user?.isAuthenticated ? <Link href="/login?returnTo=%2Fmembership">{de ? 'Anmelden' : 'Sign in'}</Link> : !billing ? null : !billing.enabled ? <p>{de ? 'Mitgliedschaften sind noch nicht verfügbar.' : 'Memberships are not yet available.'}</p> :
      <>
        <div className="grid gap-4 sm:grid-cols-2">{billing.products.map(p => <Card key={p.product} className="p-5 space-y-3">
          <h2 className="text-xl font-semibold">{names[p.product]}</h2><p>{descriptions[p.product]}</p>
          <p>{new Intl.NumberFormat(de ? 'de-DE' : 'en-GB', {style:'currency',currency:p.currency}).format(p.amount / 100)} / {p.intervalCount === 1 ? '' : p.intervalCount + ' '}{p.interval}</p>
          {billing.active.includes(p.product) ? <p>{de ? 'Aktiv' : 'Active'}</p> : <Button disabled={busy} onClick={() => void action('/api/billing/checkout', {product:p.product})}>{de ? 'Zur Preis- und Vertragsübersicht' : 'Review price and terms'}</Button>}
        </Card>)}</div>
        {billing.hasCustomer && <Button variant="outline" disabled={busy} onClick={() => void action('/api/billing/portal')}>{de ? 'Abos verwalten / kündigen' : 'Manage / cancel subscriptions'}</Button>}
        {billing.active.includes('data_api') && <Card className="p-5 space-y-3">
          <h2 className="text-xl font-semibold">API keys</h2>
          <form onSubmit={e => { e.preventDefault(); void action('/api/billing/keys',{label}); }} className="flex flex-wrap gap-2">
            <label htmlFor="api-label">{de ? 'Schlüsselname' : 'Key label'}</label><input id="api-label" className="border rounded px-2 bg-background" required maxLength={80} value={label} onChange={e=>setLabel(e.target.value)}/>
            <Button disabled={busy || !label.trim()} type="submit">{de ? 'Erstellen' : 'Create'}</Button>
          </form>
          {secret && <div role="status"><p>{de ? 'Jetzt sicher speichern. Nur einmal sichtbar.' : 'Store securely. Shown only once.'}</p><code className="break-all select-all">{secret}</code></div>}
          {keys.filter(k=>!k.revoked_at).map(k=><div key={k.id} className="flex flex-wrap items-center justify-between gap-2"><span>{k.label}</span><Button variant="outline" disabled={busy} onClick={()=>void action('/api/billing/keys?id='+encodeURIComponent(k.id),undefined,'DELETE')}>{de ? 'Widerrufen' : 'Revoke'}</Button></div>)}
        </Card>}
      </>}
  </section>;
}
