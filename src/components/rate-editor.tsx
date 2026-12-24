'use client';
import { Field } from './forms';
import { BASIS, MEALS } from '@/lib/format';
import { blankRate, type ItemForm, type RateForm } from '@/lib/rate-form';
import type { Basis } from '@/lib/types';

export function ItemFields({ value: v, onChange, destinations }: { value: ItemForm; onChange: (v: ItemForm) => void; destinations: string[] }) {
  const set = (k: keyof ItemForm, w: string, label: string, extra: object = {}) => (
    <Field label={label} w={w}>{(id) => <input id={id} value={v[k] as string} onChange={(e) => onChange({ ...v, [k]: e.target.value })} {...extra} />}</Field>
  );
  const rate = (n: number, patch: Partial<RateForm>) => onChange({ ...v, rates: v.rates.map((r, i) => (i === n ? { ...r, ...patch } : r)) });
  const cell = (n: number, k: keyof RateForm, label: string, extra: object = {}) =>
    <td data-label={label}><input aria-label={`${label}, rate ${n + 1}`} value={v.rates[n][k]} onChange={(e) => rate(n, { [k]: e.target.value })} {...extra} /></td>;
  const money = { inputMode: 'decimal', type: 'number', min: 0, step: 'any' };
  const hotel = v.kind === 'hotel';
  return (
    <div className="stack">
      <div className="fields">
        {set('name', 'w4', hotel ? 'Hotel' : v.kind === 'vehicle' ? 'Vehicle' : 'Activity')}
        <Field label="Destination" w="w4">{(id) => <><input id={id} list={`${id}-d`} value={v.destination} onChange={(e) => onChange({ ...v, destination: e.target.value })} /><datalist id={`${id}-d`}>{destinations.map((d) => <option key={d} value={d} />)}</datalist></>}</Field>
        {set('area', 'w4', 'Area or town')}
        {hotel && set('stars', 'w2', 'Stars', { type: 'number', min: 1, max: 7 })}
        {v.kind === 'vehicle' && set('seats', 'w2', 'Seats', { type: 'number', min: 1, max: 100 })}
        {set('vendor', 'w4', 'Vendor')}
        {v.kind === 'activity' && set('description', 'w8', 'Description for the itinerary')}
      </div>
      {v.rates.length > 0 && <div className="scroll"><table className="edit">
        <thead><tr>
          {hotel ? <><th>Room type</th><th>Meals</th><th>Food</th></> : <>{v.kind === 'vehicle' && <th>Route</th>}<th>Charged</th></>}
          <th>From</th><th>To</th><th>Rate, ₹</th>{hotel && <><th>Extra adult, ₹</th><th>Child with bed, ₹</th><th>Child no bed, ₹</th></>}<th><span className="visually-hidden">Remove</span></th>
        </tr></thead>
        <tbody>{v.rates.map((r, n) => (
          <tr key={n}>
            {hotel ? <>
              {cell(n, 'room_type', 'Room type')}
              <td data-label="Meals"><select aria-label={`Meals, rate ${n + 1}`} value={r.meal_plan} onChange={(e) => rate(n, { meal_plan: e.target.value })}><option value="">Not stated</option>{Object.entries(MEALS).map(([k, t]) => <option key={k} value={k}>{k}, {t}</option>)}</select></td>
              <td data-label="Food"><select aria-label={`Food, rate ${n + 1}`} value={r.food} onChange={(e) => rate(n, { food: e.target.value })}><option value="">Same rate</option><option value="veg">Veg</option><option value="nonveg">Non-veg</option></select></td>
            </> : <>
              {v.kind === 'vehicle' && cell(n, 'route', 'Route')}
              <td data-label="Charged"><select aria-label={`Charged, rate ${n + 1}`} value={r.basis} onChange={(e) => rate(n, { basis: e.target.value as Basis })}>{(v.kind === 'vehicle' ? ['day', 'trip'] : ['person', 'group']).map((b) => <option key={b} value={b}>{BASIS[b as Basis]}</option>)}</select></td>
            </>}
            {cell(n, 'valid_from', 'From', { type: 'date' })}{cell(n, 'valid_to', 'To', { type: 'date' })}{cell(n, 'amount', 'Rate in rupees', money)}
            {hotel && <>{cell(n, 'extra_adult', 'Extra adult', money)}{cell(n, 'child_bed', 'Child with bed', money)}{cell(n, 'child_no_bed', 'Child without bed', money)}</>}
            <td><button type="button" className="link bad" onClick={() => onChange({ ...v, rates: v.rates.filter((_, i) => i !== n) })}>Remove</button></td>
          </tr>
        ))}</tbody>
      </table></div>}
      <button type="button" className="btn quiet" onClick={() => onChange({ ...v, rates: [...v.rates, v.rates.length ? { ...v.rates.at(-1)!, amount: '' } : blankRate(v.kind)] })}>Add a rate</button>
      {v.kind === 'activity' && !v.rates.length && <p className="muted small">Without a rate this counts as included, at no charge.</p>}
    </div>
  );
}
