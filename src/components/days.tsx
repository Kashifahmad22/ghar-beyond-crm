'use client';
import { useState, useTransition } from 'react';
import { rewriteDays, saveDays } from '@/actions/trips';
import type { Result } from '@/actions/result';
import type { Day } from '@/lib/types';
import { Field, Message } from './forms';
export function Days({ id, initial }: { id: number; initial: Day[] }) {
  const [days, setDays] = useState(initial);
  const [result, setResult] = useState<Result>();
  const [pending, start] = useTransition();
  const up = (n: number, patch: Partial<Day>) => setDays(days.map((d, i) => (i === n ? { ...d, ...patch } : d)));
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); start(async () => setResult(await saveDays(id, days))); }}>
      {days.map((d, n) => <div className="fields" key={n}>
        <Field label={`Day ${n + 1}`}>{(f) => <input id={f} value={d.title} onChange={(e) => up(n, { title: e.target.value })} />}</Field>
        <Field label={`What happens on day ${n + 1}`}>{(f) => <textarea id={f} value={d.description} onChange={(e) => up(n, { description: e.target.value })} />}</Field>
      </div>)}
      <Message result={result} />
      <div className="row"><button className="btn" disabled={pending}>{pending ? 'Working' : 'Save the day plan'}</button>
        <button type="button" className="btn quiet" disabled={pending} onClick={() => { if (window.confirm('Write every day again with Gemini? Your own wording is replaced.')) start(async () => { const r = await rewriteDays(id); setResult(r); if (r.ok) setDays(r.days); }); }}>Write again with Gemini</button></div>
    </form>
  );
}
