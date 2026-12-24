import Link from 'next/link';
import { notFound } from 'next/navigation';
import { deleteTrip, makeInvoice, setStatus } from '@/actions/trips';
import { Days } from '@/components/days';
import { ActionButton } from '@/components/forms';
import { Sums } from '@/components/price';
import { Strip } from '@/components/strip';
import { isOwner } from '@/lib/auth';
import { one } from '@/lib/db';
import { count, date, duration, party, rupees } from '@/lib/format';
import { getQuote, nightsWithoutHotel, priceFor } from '@/lib/quotes';
import { requireViewer } from '@/lib/session';

export const metadata = { title: 'Trip' };
const STATUS = { draft: 'Draft', sent: 'Sent', accepted: 'Accepted', lost: 'Lost' };
export default async function Trip({ params }: { params: Promise<{ id: string }> }) {
  const v = await requireViewer();
  const id = Number((await params).id);
  const q = Number.isSafeInteger(id) ? await getQuote(v.agencyId, id) : undefined;
  if (!q) notFound();
  const [c, invoice] = await Promise.all([one('select name, phone from customers where id=$1', [q.customer_id]), one(`select id, number from invoices where quote_id=$1 and status='issued'`, [id])]);
  const gaps = nightsWithoutHotel(q), owner = isOwner(v), version = new Date(q.updated_at).getTime();
  const move = (s: keyof typeof STATUS, t: string, className?: string) => <ActionButton action={setStatus.bind(null, id, s)} className={className}>{t}</ActionButton>;
  return (
    <>
      <div className="head">
        <div><h1 title={q.title}>{q.title}</h1><p className="muted">{c.name}{c.phone && `, ${c.phone}`}. {date(q.start_date)}, {duration(q.nights)}, {party(q.adults, q.children)}.</p></div>
        <div className="row">
          <a className="btn quiet" href={`/trips/${id}/pdf?download=1`}><span className="wide-only">Download&nbsp;</span>PDF</a>
          {!invoice && <Link className="btn quiet" href={`/trips/${id}/edit`}>Edit trip</Link>}
          {invoice ? <Link className="btn go" href={`/invoices/${invoice.id}`}>Invoice {invoice.number}</Link>
            : q.status === 'accepted' ? <ActionButton className="btn go" action={makeInvoice.bind(null, id)} go="/invoices/" busy="Making it">Make the invoice</ActionButton>
              : q.status === 'sent' ? move('accepted', 'Customer accepted', 'btn go') : move('sent', 'Mark as sent', 'btn go')}
        </div>
      </div>
      <div><Strip start={q.start_date} nights={q.nights} items={q.items} /></div>
      <div className="trip">
        <div className="preview">
          <iframe tabIndex={0} className="pdf" title="Itinerary preview" src={`/trips/${id}/pdf?v=${version}`} />
        </div>
        <div className="stack">
          <div className="row" style={{ justifyContent: 'space-between' }}><span className="muted">{q.number}</span><span className={`status ${q.status}`}>{STATUS[q.status]}</span></div>
          <div className="summary" style={{ position: 'static' }}><div className="muted small">Total</div><div className="total">{rupees(q.price.total)}</div><Sums price={priceFor(v, q.price)} /></div>
          {gaps.length > 0 && <p className="note warn">No hotel for {gaps.length === 1 ? 'night' : 'nights'} {gaps.join(', ')}. The itinerary shows {count(q.nights - gaps.length, 'night')} of stay.</p>}
          {owner && q.price.warnings.length > 0 && <ul className="note warn">{q.price.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
          {!invoice && <div className="row">{q.status !== 'draft' && move('draft', 'Back to draft')}{q.status !== 'lost' && move('lost', 'Customer declined')}
            {owner && <ActionButton className="btn danger" action={deleteTrip.bind(null, id)} confirm={`Delete ${q.number}? This cannot be undone.`}>Delete</ActionButton>}</div>}
          <section className="section"><h2>Day plan</h2><Days id={id} initial={q.days} /></section>
        </div>
      </div>
    </>
  );
}
