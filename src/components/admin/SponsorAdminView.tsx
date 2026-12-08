'use client';
import { useCallback,useEffect,useState } from 'react';
import { authFetch } from '@/lib/auth/client-fetch';
import { Button } from '@/components/ui/button';
type Campaign = { id:string; name:string; enabled:boolean; starts_at:string; ends_at:string };
export function SponsorAdminView(){
  const [rows,setRows]=useState<Campaign[]>([]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const load=useCallback(async()=>{const r=await authFetch('/api/admin/sponsors');if(!r.ok)throw new Error('Load failed');setRows((await r.json()).campaigns??[]);},[]);
  useEffect(()=>{void load().catch(e=>setError(String(e)));},[load]);
  async function save(payload:object,method:string){
    setBusy(true);setError('');
    try{const r=await authFetch('/api/admin/sponsors',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});if(!r.ok)throw new Error((await r.json()).error??'Save failed');await load();}
    catch(e){setError(String(e));}finally{setBusy(false);}
  }
  return <div className="space-y-4">
    <p>Only publish after independent partner review and confirmed commercial agreement. Never sell artist awards or voting exposure.</p>
    {error&&<p role="alert">{error}</p>}
    <form className="grid gap-3 max-w-lg" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void save({name:f.get('name'),category:f.get('category'),url:f.get('url'),description:f.get('description'),starts_at:new Date(String(f.get('start'))).toISOString(),ends_at:new Date(String(f.get('end'))).toISOString()},'POST');}}>
      <label>Name <input className="block border rounded bg-background w-full p-2" name="name" required maxLength={100}/></label>
      <label>Category <select className="block border rounded bg-background w-full p-2" name="category">{['festival','venue','equipment','studio','publication','other'].map(x=><option key={x}>{x}</option>)}</select></label>
      <label>HTTPS website <input className="block border rounded bg-background w-full p-2" type="url" name="url" required/></label>
      <label>Description <textarea className="block border rounded bg-background w-full p-2" name="description" required maxLength={400}/></label>
      <label>Start (local time) <input className="block border rounded bg-background w-full p-2" type="datetime-local" name="start" required/></label>
      <label>End (local time) <input className="block border rounded bg-background w-full p-2" type="datetime-local" name="end" required/></label>
      <Button type="submit" disabled={busy}>Create unpublished campaign</Button>
    </form>
    {rows.map(r=><div key={r.id} className="border rounded p-3 flex flex-wrap items-center justify-between gap-2"><div><strong>{r.name}</strong><p>{r.starts_at} — {r.ends_at}</p></div><Button variant="outline" disabled={busy} onClick={()=>void save({id:r.id,enabled:!r.enabled},'PATCH')}>{r.enabled?'Unpublish':'Publish reviewed campaign'}</Button></div>)}
  </div>;
}
