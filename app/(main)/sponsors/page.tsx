'use client';
import { useEffect, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card } from '@/components/ui/card';
type Sponsor = { id:string; name:string; url:string; description:string };
export default function SponsorsPage() {
  const { language } = useLanguage();
  const de = language === 'de';
  const [campaigns,setCampaigns] = useState<Sponsor[]>([]);
  const [status,setStatus] = useState<'loading'|'ready'|'error'>('loading');
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/sponsors',{signal:controller.signal}).then(async r=>{
      if(!r.ok) throw new Error('Sponsor lookup failed');
      setCampaigns((await r.json()).campaigns ?? []);setStatus('ready');
    }).catch(()=>{if(!controller.signal.aborted)setStatus('error');});
    return ()=>controller.abort();
  },[]);
  return <section className="mx-auto max-w-4xl p-4 py-8 space-y-4">
    <h1 className="text-3xl font-semibold">{de?'Szenepartner':'Scene partners'}</h1>
    <p>{de?'Gekennzeichnete Werbung. Partnerschaften haben keinen Einfluss auf die Charts.':'Disclosed advertising. Partnerships have no influence on the charts.'}</p>
    {status==='loading'?<p>{de?'Lädt…':'Loading…'}</p>:status==='error'?<p role="alert">{de?'Partner konnten nicht geladen werden.':'Could not load partners.'}</p>:campaigns.length===0?<p>{de?'Keine aktiven Partner.':'No active partners.'}</p>:null}
    <div className="grid gap-4 sm:grid-cols-2">{campaigns.map(s=><Card key={s.id} className="p-5 space-y-2"><p className="text-xs uppercase">{de?'Anzeige':'Advertisement'}</p><h2 className="text-xl">{s.name}</h2><p>{s.description}</p><a className="underline" href={s.url} target="_blank" rel="noopener noreferrer sponsored">{de?'Website besuchen':'Visit website'}</a></Card>)}</div>
  </section>;
}
