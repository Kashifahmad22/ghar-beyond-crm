import Link from 'next/link';
import { Fragment } from 'react';
import { destinationsOf, ownCatalogue } from '@/lib/catalogue';
import { BASIS, date, optionLabel, rupees } from '@/lib/format';
import { requireOwner } from '@/lib/session';
import type { Kind } from '@/lib/types';

export const metadata = { title: 'Rates' };
const KINDS: [Kind, string, string][] = [['hotel', 'Hotels', 'hotel'], ['vehicle', 'Vehicles', 'vehicle'], ['activity', 'Activities', 'activity']];

export default async function Rates({ searchParams }: { searchParams: Promise<{ kind?: string; destination?: string; q?: string }> }) {
  const v = await requireOwner();
  const p = await searchParams;
  const kind = KINDS.find(([k]) => k === p.kind) ?? KINDS[0];
  const [items, destinations] = await Promise.all([ownCatalogue(v.agencyId, { kind: kind[0], destination: p.destination, q: p.q }), destinationsOf(v.agencyId)]);
  let last = '';
  return (
    <>
      <div className="head">
        <div><h1>Rates</h1><p className="muted">Only owners see this page. Staff and other agencies see names and final prices.</p></div>
        <div className="row"><Link className="btn quiet" href={`/rates/new?kind=${kind[0]}`}>Add {kind[2] === 'activity' ? 'an' : 'a'} {kind[2]}</Link><Link className="btn go" href="/rates/upload">Upload a rate sheet</Link></div>
      </div>
      <div className="sheet">
      <nav className="tabs" aria-label="Kind">{KINDS.map(([k, t]) => <Link key={k} href={`/rates?kind=${k}`} aria-current={k === kind[0] ? 'page' : undefined}>{t}</Link>)}</nav>
      <form className="filters">
        <input type="hidden" name="kind" value={kind[0]} />
        <select name="destination" defaultValue={p.destination ?? ''} aria-label="Destination"><option value="">All destinations</option>{destinations.map((d) => <option key={d}>{d}</option>)}</select>
        <input name="q" type="search" defaultValue={p.q} placeholder="Name, area or vendor" aria-label="Search rates" /><button className="btn quiet">Show</button>
      </form>
      {items.length === 0 ? <div className="empty"><h2>No {kind[1].toLowerCase()} here yet</h2><p>{p.q || p.destination ? 'Nothing matches this search.' : 'Upload what the vendor sent you, or type it in. Gemini reads the file and you check it before it is saved.'}</p></div> : (
        <div className="scroll"><table className="rates">
          <thead><tr><th>{kind[1].replace(/ies$/, 'y').replace(/s$/, '')}</th><th>Option</th><th>Season</th><th className="num">Rate</th>{kind[0] === 'hotel' && <><th className="num">Extra adult</th><th className="num">Child, bed</th><th className="num">Child, no bed</th></>}</tr></thead>
          <tbody>{items.map((i) => {
            const place = [i.destination, i.area].filter(Boolean).join(', ');
            const head = place !== last; last = place;
            const m = (n: number | null) => (n === null ? '' : rupees(n));
            const name = <><Link className="strong" href={`/rates/${i.id}`}>{i.name}</Link><div className="muted small">{[i.stars && `${i.stars} star`, i.seats && `${i.seats} seats`, i.vendor].filter(Boolean).join(', ')}</div></>;
            return (
              <Fragment key={i.id}>
                {head && <tr className="group"><td colSpan={7}>{place}</td></tr>}
                {i.rates.length === 0 && <tr><td className="r-name">{name}</td><td className="muted r-opt" colSpan={6}>No rate, counted as included</td></tr>}
                {i.rates.map((r, n) => (
                  <tr key={n}>{n === 0 && <td className="r-name" rowSpan={i.rates.length}>{name}</td>}
                    <td className="r-opt">{optionLabel(r)}</td>
                    <td className="r-season">{r.valid_from || r.valid_to ? `${r.valid_from ? date(r.valid_from) : 'Any day'} to ${r.valid_to ? date(r.valid_to) : 'further notice'}` : 'All year'}</td>
                    <td className="num r-amount">{rupees(r.amount)}{kind[0] !== 'hotel' && <span className="muted small"> {BASIS[r.basis]}</span>}</td>
                    {kind[0] === 'hotel' && <>{([['Extra adult', r.extra_adult], ['Child, bed', r.child_bed], ['Child, no bed', r.child_no_bed]] as const).map(([t, x]) => <td key={t} className="num r-extra" data-label={x === null ? undefined : t}>{m(x)}</td>)}</>}
                  </tr>
                ))}
              </Fragment>
            );
          })}</tbody>
        </table></div>
      )}
      </div>
    </>
  );
}
