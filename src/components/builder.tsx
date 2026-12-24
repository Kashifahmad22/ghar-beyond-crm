'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { previewPrice, saveTrip } from '@/actions/trips';
import type { Result } from '@/actions/result';
import { count, rupees, toPaise } from '@/lib/format';
import type { CatalogueChoice, Day, Kind, Price, PublicPrice, Traveller, TripItem } from '@/lib/types';
import { Combo } from './combo';
import { Field, Message } from './forms';
import { Sums } from './price';
import { Strip } from './strip';

export type CustomerForm = { name: string; gender: string; phone: string; email: string; address: string; state: string; gstin: string; notes: string };
export type TripForm = {
  title: string; destination: string; start_date: string; nights: number; adults: number; children: number; pets: string; travellers: Traveller[]; items: TripItem[]; days: Day[];
  inclusions: string; exclusions: string; notes: string; discount: number;
};
export type PackageChoice = { id: number; title: string; destination: string; nights: number; days: Day[]; inclusions: string; exclusions: string };
const NEW: CustomerForm = { name: '', gender: '', phone: '', email: '', address: '', state: '', gstin: '', notes: '' };
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function Builder({ id, initial, customerId, customers, choices, packages, states, owner }: {
  id?: number; initial: TripForm; customerId?: number; customers: { id: number; name: string; phone: string }[]; choices: CatalogueChoice[]; packages: PackageChoice[]; states: string[]; owner: boolean;
}) {
  const [t, setT] = useState(initial);
  const [who, setWho] = useState<number | 0>(customerId ?? 0);
  const [person, setPerson] = useState(NEW);
  const [everywhere, setEverywhere] = useState(false);
  const [price, setPrice] = useState<Price | PublicPrice>();
  const [problem, setProblem] = useState('');
  const [result, setResult] = useState<Result>();
  const [pending, start] = useTransition();
  const router = useRouter(), seq = useRef(0);
  const set = (patch: Partial<TripForm>) => setT((old) => ({ ...old, ...patch }));
  const item = (key: string, patch: Partial<TripItem>) => setT((old) => ({ ...old, items: old.items.map((i) => (i.id === key ? { ...i, ...patch } : i)) }));
  const drop = (key: string) => setT((old) => ({ ...old, items: old.items.filter((i) => i.id !== key) }));
  const by = useMemo(() => new Map(choices.map((c) => [c.id, c])), [choices]);
  const destinations = useMemo(() => {
    const seen = new Map<string, string>();
    for (const d of [...choices.map((c) => c.destination), ...packages.map((p) => p.destination)]) if (!seen.has(d.toLowerCase())) seen.set(d.toLowerCase(), d);
    return [...seen.values()].sort();
  }, [choices, packages]);
  const list = (kind: Kind) => choices.filter((c) => c.kind === kind && (kind === 'activity' || c.options.length > 0) && (everywhere || !t.destination || same(c.destination, t.destination)));

  const priced = JSON.stringify([t.items, t.start_date, t.nights, t.adults, t.discount]);
  useEffect(() => {
    const mine = ++seq.current;
    if (!t.items.length || !t.start_date) { setPrice(undefined); setProblem(''); return; }
    const timer = setTimeout(async () => {
      try {
        const r = await previewPrice({ ...t, destination: t.destination || 'x' });
        if (mine !== seq.current) return;
        if (r.ok) { setPrice(r.price); setProblem(''); } else { setPrice(undefined); setProblem(r.error); }
      } catch { if (mine === seq.current) setProblem('The price could not be worked out. Check the connection.'); }
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priced]);

  const add = (c: CatalogueChoice) => {
    const base = { id: crypto.randomUUID().slice(0, 8), kind: c.kind, itemId: c.id, option: c.options[0]?.key, label: c.name, extraAdults: 0, childBed: 0, childNoBed: 0 };
    if (c.kind === 'hotel') {
      const taken = new Set(t.items.filter((i) => i.kind === 'hotel').flatMap((i) => Array.from({ length: i.units }, (_, n) => i.day + n)));
      let day = 1; while (taken.has(day) && day < t.nights) day++;
      let units = 1; while (day + units <= t.nights && !taken.has(day + units)) units++;
      set({ items: [...t.items, { ...base, day, units, qty: Math.max(1, Math.ceil(t.adults / 2)) }] });
    } else if (c.kind === 'vehicle') set({ items: [...t.items, { ...base, day: 1, units: t.nights + 1, qty: 1 }] });
    else {
      const planned = t.days.findIndex((d) => `${d.title} ${d.description}`.toLowerCase().includes(c.name.toLowerCase()));
      set({ items: [...t.items, { ...base, day: planned < 0 ? Math.min(2, t.nights + 1) : planned + 1, units: 1, qty: t.adults + t.children }] });
    }
  };
  const usePackage = (p?: PackageChoice) => p && set({ title: t.title || p.title, destination: p.destination, nights: p.nights, days: p.days, inclusions: p.inclusions, exclusions: p.exclusions });
  const int = (v: string, min: number, max: number) => Math.min(max, Math.max(min, Math.trunc(Number(v)) || min));
  const number = (label: string, value: number, on: (n: number) => void, w = 'w2', min = 0, max = 500) =>
    <Field label={label} w={w}>{(fid) => <NumberBox id={fid} value={value} min={min} max={max} onChange={(v) => on(int(v, min, max))} />}</Field>;
  const dayPick = (label: string, i: TripItem, max: number) => <Field label={label} w="w2">{(fid) => <select id={fid} value={i.day} onChange={(e) => item(i.id, { day: Number(e.target.value) })}>{Array.from({ length: Math.max(max, i.day) }, (_, n) => <option key={n} value={n + 1}>Day {n + 1}</option>)}</select>}</Field>;
  const option = (i: TripItem) => {
    const o = by.get(i.itemId ?? 0)?.options ?? [];
    return o.length > 0 && <Field label={i.kind === 'hotel' ? 'Room and meals' : 'Charged'} w="w4">{(fid) => <select id={fid} value={i.option} onChange={(e) => item(i.id, { option: e.target.value })}>{!o.some((x) => x.key === i.option) && <option value={i.option}>Choose again</option>}{o.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select>}</Field>;
  };
  const basis = (i: TripItem) => by.get(i.itemId ?? 0)?.options.find((o) => o.key === i.option)?.basis;
  const title = (i: TripItem) => { const c = by.get(i.itemId ?? 0); return <div><span className="strong">{i.label}</span> <span className="muted small">{c && [c.area || c.destination, c.stars && `${c.stars} star`].filter(Boolean).join(', ')}</span></div>; };
  const remove = (i: TripItem) => <button type="button" className="link bad" onClick={() => drop(i.id)}>Remove<span className="visually-hidden"> {i.label}</span></button>;

  const sights = list('activity');
  const areas = [...new Set(sights.map((s) => s.area))];
  const save = () => start(async () => {
    try {
      const r = await saveTrip({ id, customerId: who || undefined, customer: who ? undefined : person, trip: { ...t, travellers: t.travellers.filter((x) => x.name.trim()) } });
      setResult(r);
      if (r.ok) router.push(`/trips/${r.id}`);
    } catch { setResult({ ok: false, error: 'The server did not answer. Your entries are still here, so try again.' }); }
  });

  return (
    <div className="builder">
      <form id="trip" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <section><h2 style={{ marginBottom: 'var(--s4)' }}>Customer</h2>
          <div className="fields">
            <Field label="Who is travelling" w="w6">{(fid) => <select id={fid} value={who} onChange={(e) => setWho(Number(e.target.value))}><option value={0}>New customer</option>{customers.map((c) => <option key={c.id} value={c.id}>{[c.name, c.phone].filter(Boolean).join(', ')}</option>)}</select>}</Field>
            {!who && <>
              <Field label="Name" w="w6">{(fid) => <input id={fid} required value={person.name} onChange={(e) => setPerson({ ...person, name: e.target.value })} />}</Field>
              <Field label="Phone" w="w3">{(fid) => <input id={fid} type="tel" value={person.phone} onChange={(e) => setPerson({ ...person, phone: e.target.value })} />}</Field>
              <Field label="Email" w="w3">{(fid) => <input id={fid} type="email" value={person.email} onChange={(e) => setPerson({ ...person, email: e.target.value })} />}</Field>
              <Field label="Gender" w="w2">{(fid) => <select id={fid} value={person.gender} onChange={(e) => setPerson({ ...person, gender: e.target.value })}><option value="">Not set</option><option>Male</option><option>Female</option><option>Other</option></select>}</Field>
              <Field label="State" w="w4">{(fid) => <select id={fid} value={person.state} onChange={(e) => setPerson({ ...person, state: e.target.value })}><option value="">Not set</option>{states.map((s) => <option key={s}>{s}</option>)}</select>}</Field>
            </>}
          </div>
        </section>
        <section className="section"><h2>Trip</h2>
          <div className="fields">
            {!id && packages.length > 0 && <Field label="Start from a package" w="w12" hint="Fills in the destination, nights and day titles. If you then change the nights, Gemini plans the days afresh.">{(fid) => <select id={fid} defaultValue="" onChange={(e) => usePackage(packages.find((p) => p.id === Number(e.target.value)))}><option value="">No package</option>{packages.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>}</Field>}
            <Field label="Title" w="w8">{(fid) => <input id={fid} required value={t.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
            <Field label="Destination" w="w4">{(fid) => <><input id={fid} required list="places" value={t.destination} onChange={(e) => set({ destination: e.target.value })} /><datalist id="places">{destinations.map((d) => <option key={d} value={d} />)}</datalist></>}</Field>
            <Field label="Starts" w="w4">{(fid) => <input id={fid} type="date" required value={t.start_date} onChange={(e) => set({ start_date: e.target.value })} />}</Field>
            {number('Nights', t.nights, (n) => set({ nights: n, ...(!id && { days: [] }) }), 'w2', 0, 60)}
            {number('Adults', t.adults, (n) => set({ adults: n }), 'w2', 1)}
            {number('Children', t.children, (n) => set({ children: n }))}
            <Field label="Pets" w="w2">{(fid) => <input id={fid} placeholder="None" value={t.pets} onChange={(e) => set({ pets: e.target.value })} />}</Field>
          </div>
          <details style={{ marginTop: 'var(--s4)' }}><summary>Names of the travellers{t.travellers.length ? `, ${t.travellers.length}` : ''}</summary>
            <div className="stack" style={{ marginTop: 'var(--s3)' }}>
              {t.travellers.map((x, n) => { const up = (patch: Partial<Traveller>) => set({ travellers: t.travellers.map((y, i) => (i === n ? { ...y, ...patch } : y)) }); return (
                <div className="fields" key={n}>
                  <Field label="Name" w="w4">{(fid) => <input id={fid} value={x.name} onChange={(e) => up({ name: e.target.value })} />}</Field>
                  <Field label="Gender" w="w3">{(fid) => <select id={fid} value={x.gender} onChange={(e) => up({ gender: e.target.value })}><option value="">Not set</option><option>Male</option><option>Female</option><option>Other</option></select>}</Field>
                  <Field label="Age" w="w2">{(fid) => <input id={fid} inputMode="numeric" value={x.age} onChange={(e) => up({ age: e.target.value })} />}</Field>
                  <div className="field w3" style={{ justifyContent: 'flex-end' }}><button type="button" className="link bad" onClick={() => set({ travellers: t.travellers.filter((_, i) => i !== n) })}>Remove</button></div>
                </div>); })}
              <button type="button" className="btn quiet" onClick={() => set({ travellers: [...t.travellers, { name: '', gender: '', age: '' }] })}>Add a traveller</button>
            </div></details>
        </section>
        <section className="section"><div className="row" style={{ justifyContent: 'space-between' }}><h2>Hotels</h2><label className="check small"><input type="checkbox" checked={everywhere} onChange={(e) => setEverywhere(e.target.checked)} />Show every destination</label></div>
          {t.start_date && <Strip start={t.start_date} nights={t.nights} items={t.items} />}
          {t.items.filter((i) => i.kind === 'hotel').map((i) => <div className="item" key={i.id}>{title(i)}{remove(i)}<div className="fields">
            {option(i)}{dayPick('Check in', i, t.nights)}{number('Nights', i.units, (n) => item(i.id, { units: n }), 'w2', 1, 60)}{number('Rooms', i.qty, (n) => item(i.id, { qty: n }), 'w2', 1)}
            {number('Extra adults', i.extraAdults, (n) => item(i.id, { extraAdults: n }))}{number('Child, with bed', i.childBed, (n) => item(i.id, { childBed: n }), 'w3')}{number('Child, no bed', i.childNoBed, (n) => item(i.id, { childNoBed: n }), 'w3')}
          </div></div>)}
          <div className="fields" style={{ marginTop: 'var(--s4)' }}><Combo label="Add a hotel" placeholder="Search by name, area or stars" choices={list('hotel')} onPick={add} /></div>
        </section>
        <section className="section"><h2>Transport</h2>
          {t.items.filter((i) => i.kind === 'vehicle').map((i) => <div className="item" key={i.id}>{title(i)}{remove(i)}<div className="fields">
            {option(i)}{dayPick('From', i, t.nights + 1)}{basis(i) === 'day' && number('Days', i.units, (n) => item(i.id, { units: n }), 'w2', 1, 61)}{number('Vehicles', i.qty, (n) => item(i.id, { qty: n }), 'w2', 1)}
          </div></div>)}
          <div className="fields" style={{ marginTop: 'var(--s4)' }}><Combo label="Add a vehicle" placeholder="Search by vehicle or route" choices={list('vehicle')} onPick={add} /></div>
        </section>
        <section className="section"><h2>Sightseeing and activities</h2>
          {sights.length === 0 && <p className="muted">{t.destination ? `Nothing in the rate list for ${t.destination} yet.` : 'Choose a destination to see what is on offer there.'}</p>}
          {areas.map((a) => <fieldset key={a}>{a && <legend className="small strong">{a}</legend>}<div className="sights">{sights.filter((s) => s.area === a).map((s) => {
            const on = t.items.find((i) => i.itemId === s.id);
            return <label className="check" key={s.id}><input type="checkbox" checked={!!on} onChange={() => (on ? drop(on.id) : add(s))} />{s.name}</label>;
          })}</div></fieldset>)}
          {t.items.filter((i) => i.kind === 'activity').map((i) => <div className="item" key={i.id}>{title(i)}{remove(i)}<div className="fields">
            {dayPick('On', i, t.nights + 1)}{option(i)}{basis(i) === 'person' && number('People', i.qty, (n) => item(i.id, { qty: n }), 'w2', 1)}
          </div></div>)}
        </section>
        <section className="section"><h2>Other costs</h2>
          {t.items.filter((i) => i.kind === 'other').map((i) => <div className="item" key={i.id}><div className="fields">
            <Field label="What it is" w="w6">{(fid) => <input id={fid} placeholder="Flight, permit, guide" value={i.label} onChange={(e) => item(i.id, { label: e.target.value })} />}</Field>
            <Field label="Amount, ₹" w="w3">{(fid) => <input id={fid} type="number" min={0} step="any" defaultValue={i.amount ? i.amount / 100 : ''} onChange={(e) => item(i.id, { amount: toPaise(e.target.value || 0) })} />}</Field>
            <div className="field w3" style={{ justifyContent: 'flex-end' }}>{remove(i)}</div></div></div>)}
          <button type="button" className="btn quiet" onClick={() => set({ items: [...t.items, { id: crypto.randomUUID().slice(0, 8), kind: 'other', label: '', day: 1, units: 1, qty: 1, extraAdults: 0, childBed: 0, childNoBed: 0, amount: 0 }] })}>Add a cost</button>
        </section>
        <section className="section"><h2>On the itinerary</h2>
          <div className="fields">
            <Field label="Included, one per line" w="w6">{(fid) => <textarea id={fid} value={t.inclusions} onChange={(e) => set({ inclusions: e.target.value })} />}</Field>
            <Field label="Not included, one per line" w="w6">{(fid) => <textarea id={fid} value={t.exclusions} onChange={(e) => set({ exclusions: e.target.value })} />}</Field>
            <Field label="Note to the customer" w="w12">{(fid) => <textarea id={fid} value={t.notes} onChange={(e) => set({ notes: e.target.value })} />}</Field>
            {owner && <Field label="Discount, ₹" w="w3">{(fid) => <input id={fid} type="number" min={0} step="any" defaultValue={t.discount ? t.discount / 100 : ''} onChange={(e) => set({ discount: toPaise(e.target.value || 0) })} />}</Field>}
          </div>
        </section>
      </form>
      <aside className="summary stack" aria-label="Price">
        <div><div className="muted small">Total for {count(t.adults + t.children, 'traveller')}</div><div className="total" aria-live="polite">{price ? rupees(price.total) : '₹0'}</div></div>
        {problem && <p className="note bad small">{problem}</p>}
        {price && <Sums price={price} />}
        {price && 'warnings' in price && price.warnings.length > 0 && <ul className="note warn small extra">{price.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
        <Message result={result} />
        <button className="btn" form="trip" disabled={pending} style={{ width: '100%' }}>{pending ? 'Building the itinerary' : id ? 'Save and rebuild' : 'Build itinerary'}</button>
      </aside>
    </div>
  );
}
/** Lets the box be empty while typing, and settles on a valid number when left. */
function NumberBox({ id, value, min, max, onChange }: { id: string; value: number; min: number; max: number; onChange: (v: string) => void }) {
  const [typed, setTyped] = useState<string>();
  return <input id={id} type="number" min={min} max={max} value={typed ?? value} onChange={(e) => { setTyped(e.target.value); if (e.target.value !== '') onChange(e.target.value); }} onBlur={() => setTyped(undefined)} />;
}
