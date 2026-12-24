'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { removePackage, savePackageForm } from '@/actions/catalogue';
import type { Result } from '@/actions/result';
import type { Day } from '@/lib/types';
import { ActionButton, Field, Message } from './forms';
type P = { title: string; destination: string; nights: number; days: Day[]; inclusions: string; exclusions: string };
export function PackageForm({ id, initial }: { id: number | null; initial: P }) {
  const [p, setP] = useState(initial);
  const [result, setResult] = useState<Result>();
  const [pending, start] = useTransition();
  const router = useRouter();
  const days = Array.from({ length: p.nights + 1 }, (_, n) => p.days[n] ?? { title: '', description: '' });
  const up = (n: number, patch: Partial<Day>) => setP({ ...p, days: days.map((d, i) => (i === n ? { ...d, ...patch } : d)) });
  return (
    <form className="stack narrow" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await savePackageForm(id, { ...p, days }); setResult(r); if (r.ok) router.push('/packages'); }); }}>
      <div className="fields">
        <Field label="Title" w="w6">{(f) => <input id={f} required value={p.title} onChange={(e) => setP({ ...p, title: e.target.value })} />}</Field>
        <Field label="Destination" w="w4">{(f) => <input id={f} required value={p.destination} onChange={(e) => setP({ ...p, destination: e.target.value })} />}</Field>
        <Field label="Nights" w="w2">{(f) => <input id={f} type="number" min={0} max={60} value={p.nights} onChange={(e) => setP({ ...p, nights: Math.min(60, Math.max(0, Math.trunc(Number(e.target.value)) || 0)) })} />}</Field>
        <Field label="Included, one per line" w="w6">{(f) => <textarea id={f} value={p.inclusions} onChange={(e) => setP({ ...p, inclusions: e.target.value })} />}</Field>
        <Field label="Not included, one per line" w="w6">{(f) => <textarea id={f} value={p.exclusions} onChange={(e) => setP({ ...p, exclusions: e.target.value })} />}</Field>
      </div>
      <p className="muted small">Leave a day’s text empty and Gemini writes it from the hotels and activities of each trip.</p>
      {days.map((d, n) => <div className="fields" key={n}><Field label={`Day ${n + 1}`} w="w4">{(f) => <input id={f} value={d.title} onChange={(e) => up(n, { title: e.target.value })} />}</Field>
        <Field label={`Text for day ${n + 1}`} w="w8">{(f) => <textarea id={f} style={{ minHeight: '4rem' }} value={d.description} onChange={(e) => up(n, { description: e.target.value })} />}</Field></div>)}
      <Message result={result} />
      <div className="row"><button className="btn" disabled={pending}>{pending ? 'Saving' : 'Save package'}</button>{id && <ActionButton className="btn danger" action={removePackage.bind(null, id)} go="/packages" confirm={`Remove ${initial.title}?`}>Remove</ActionButton>}</div>
    </form>
  );
}
