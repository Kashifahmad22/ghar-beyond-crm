import Link from 'next/link';
import { isOwner } from '@/lib/auth';
import { one } from '@/lib/db';
import { count, date, party, rupees } from '@/lib/format';
import { listQuotes } from '@/lib/quotes';
import { requireViewer } from '@/lib/session';

export const metadata = { title: 'Trips' };
const TABS = [['', 'All'], ['draft', 'Draft'], ['sent', 'Sent'], ['accepted', 'Accepted'], ['lost', 'Lost']];

export default async function Trips({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const v = await requireViewer();
  const { status = '', q = '' } = await searchParams;
  const rows = await listQuotes(v.agencyId, { status, q });
  const rated = isOwner(v) && !status && !q && !rows.length ? await one('select 1 from catalogue c join rates r on r.item_id=c.id where c.agency_id=$1 limit 1', [v.agencyId]) : true;
  const href = (s: string) => `/trips?${new URLSearchParams({ ...(s && { status: s }), ...(q && { q }) })}`;
  return (
    <>
      <div className="head"><h1>Trips</h1><Link className="btn go" href="/trips/new">New trip</Link></div>
      <div className="sheet">
      <nav className="tabs" aria-label="Status">{TABS.map(([s, t]) => <Link key={s} href={href(s)} aria-current={s === status ? 'page' : undefined}>{t}</Link>)}</nav>
      <form className="filters" role="search">
        {status && <input type="hidden" name="status" value={status} />}
        <input name="q" type="search" defaultValue={q} placeholder="Customer, phone, number or place" aria-label="Search trips" /><button className="btn quiet">Search</button>
      </form>
      {rows.length === 0 ? (
        <div className="empty">
          {q || status ? <><h2>No trips match</h2><p>Try another status or a shorter search.</p></>
            : !rated ? <><h2>Start with your rates</h2><p>Upload a vendor’s rate sheet or type in a hotel. After that, trips are built from dropdowns.</p><Link className="btn" href="/rates/upload">Upload a rate sheet</Link></>
              : <><h2>No trips yet</h2><p>Choose the customer, dates, hotels and transport. The itinerary PDF is made for you.</p><Link className="btn" href="/trips/new">New trip</Link></>}
        </div>
      ) : (
        <div className="scroll"><table className="list">
          <thead><tr><th>Customer</th><th>Trip</th><th>Starts</th><th>Travellers</th><th>Status</th><th className="num">Total</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td className="l-main"><Link className="strong" href={`/trips/${r.id}`}>{r.customer}</Link><div className="muted small">{r.number}</div></td>
              <td className="l-sub">{r.title}<div className="muted small">{r.destination}, {count(r.nights, 'night')}</div></td>
              <td className="l-meta">{date(r.start_date)}</td><td className="l-hide">{party(r.adults, r.children)}</td>
              <td className="l-tag"><span className={`status ${r.status}`}>{r.invoice_id ? 'Invoiced' : TABS.find(([s]) => s === r.status)![1]}</span></td>
              <td className="num l-end">{rupees(r.total)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      </div>
    </>
  );
}
