'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { saveReview } from '@/actions/catalogue';
import type { Result } from '@/actions/result';
import { count, rupees } from '@/lib/format';
import type { Extraction } from '@/lib/gemini';
import type { Kind } from '@/lib/types';
import { Message } from './forms';
import { toForm, toInput, type ItemForm } from '@/lib/rate-form';
import { ItemFields } from './rate-editor';

const NAMES: Record<Kind, string> = { hotel: 'Hotels', vehicle: 'Vehicles', activity: 'Activities' };

export function Review({ id, data, destinations }: { id: number; data: Extraction; destinations: string[] }) {
  const [items, setItems] = useState(() => data.items.map((i) => ({ keep: true, v: toForm(i, 1) })));
  const [packs, setPacks] = useState(() => data.packages.map((p) => ({ keep: true, p })));
  const [result, setResult] = useState<Result>();
  const [pending, start] = useTransition();
  const router = useRouter();
  const change = (n: number, patch: Partial<{ keep: boolean; v: ItemForm }>) => setItems((all) => all.map((x, i) => (i === n ? { ...x, ...patch } : x)));
  const kept = items.filter((i) => i.keep).length + packs.filter((p) => p.keep).length;
  const save = () => start(async () => {
    const r = await saveReview(id, { items: items.filter((i) => i.keep).map((i) => toInput(i.v)), packages: packs.filter((p) => p.keep).map((p) => ({ ...p.p, nights: Math.round(p.p.nights) })) });
    setResult(r);
    if (r.ok) router.push(r.kind ? `/rates?kind=${r.kind}` : '/packages');
  });
  const range = (v: ItemForm) => {
    const a = v.rates.map((r) => Number(r.amount) * 100).sort((x, y) => x - y);
    return !a.length ? 'no rate' : a[0] === a.at(-1) ? rupees(a[0]) : `${rupees(a[0])} to ${rupees(a.at(-1)!)}`;
  };
  return (
    <div className="stack">
      {data.unclear.length > 0 && <div className="note warn"><h2>Check these first</h2><ul>{data.unclear.map((u, i) => <li key={i}>{u}</li>)}</ul></div>}
      {(['hotel', 'vehicle', 'activity'] as Kind[]).map((kind) => items.some((i) => i.v.kind === kind) && (
        <section key={kind} className="section"><h2>{NAMES[kind]}</h2>
          {items.map((x, n) => x.v.kind === kind && (
            <div className="review" key={n}><div className="row">
              <label className="check"><input type="checkbox" checked={x.keep} onChange={(e) => change(n, { keep: e.target.checked })} /><span className="visually-hidden">Save {x.v.name}</span></label>
              <details><summary><span className="strong">{x.v.name}</span> <span className="muted">{[x.v.area, x.v.destination, x.v.stars && `${x.v.stars} star`].filter(Boolean).join(', ')}, {x.v.rates.length > 1 ? `${count(x.v.rates.length, 'rate')}, ` : ''}{range(x.v)}</span></summary>
                <div><ItemFields value={x.v} onChange={(v) => change(n, { v })} destinations={destinations} /></div></details>
            </div></div>
          ))}
        </section>
      ))}
      {packs.length > 0 && <section className="section"><h2>Packages</h2>{packs.map((x, n) => (
        <div className="review" key={n}><div className="row">
          <label className="check"><input type="checkbox" checked={x.keep} onChange={(e) => setPacks((all) => all.map((y, i) => (i === n ? { ...y, keep: e.target.checked } : y)))} /><span className="visually-hidden">Save {x.p.title}</span></label>
          <details><summary><span className="strong">{x.p.title}</span> <span className="muted">{x.p.destination}, {count(x.p.nights, 'night')}</span></summary>
            <div><ol className="stack">{x.p.days.map((d, i) => <li key={i}><span className="strong">Day {i + 1}. {d.title}</span><p>{d.description}</p></li>)}</ol></div></details>
        </div></div>
      ))}</section>}
      <Message result={result} />
      <div className="row"><button className="btn" onClick={save} disabled={pending || !kept}>{pending ? 'Saving' : `Save ${count(kept, 'entry', 'entries')}`}</button><span className="muted small">Entries you already have are updated, not repeated.</span></div>
    </div>
  );
}
