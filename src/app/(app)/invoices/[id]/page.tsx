import Link from 'next/link';
import { notFound } from 'next/navigation';
import { recordPayment, voidInvoice } from '@/actions/trips';
import { ActionButton, ActionForm, Select, Text } from '@/components/forms';
import { isOwner } from '@/lib/auth';
import { date, rupees, today } from '@/lib/format';
import { getInvoice, paymentsOf } from '@/lib/invoices';
import { requireViewer } from '@/lib/session';
export const metadata = { title: 'Invoice' };
export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const v = await requireViewer();
  const id = Number((await params).id);
  const i = Number.isSafeInteger(id) ? await getInvoice(v.agencyId, id) : undefined;
  if (!i) notFound();
  const payments = await paymentsOf(v.agencyId, id);
  const paid = payments.reduce((s, p) => s + p.amount, 0), left = i.total - paid, live = i.status === 'issued';
  return (
    <>
      <div className="head"><div><h1>Invoice {i.number}</h1><p className="muted">{i.data.customer.name}, {i.data.title}</p></div>
        <div className="row"><Link className="btn quiet" href={`/trips/${i.quote_id}`}>Open the trip</Link><a className="btn go" href={`/invoices/${id}/pdf?download=1`}>Download PDF</a></div></div>
      <div className="trip">
        <iframe tabIndex={0} className="pdf" title="Invoice preview" src={`/invoices/${id}/pdf?v=${payments.length}${i.status}`} />
        <div className="stack">
          {!live && <p className="note bad">This invoice is cancelled. The trip can be changed and invoiced again.</p>}
          <div className="summary" style={{ position: 'static' }}><div className="muted small">Balance due</div><div className="total">{rupees(live ? left : 0)}</div><p className="small">{rupees(paid)} received of {rupees(i.total)}</p></div>
          {payments.length > 0 && <div className="sheet"><table><thead><tr><th>Received</th><th className="num">Amount</th></tr></thead><tbody>{payments.map((p) => <tr key={p.id}><td>{date(p.paid_on)}<div className="muted small">{[p.method, p.note].filter(Boolean).join(', ')}</div></td><td className="num">{rupees(p.amount)}</td></tr>)}</tbody></table></div>}
          {live && left > 0 && <section className="section"><h2>Record a payment</h2><ActionForm key={payments.length} action={recordPayment.bind(null, id)} submit="Record payment" reset>
            <Text label="Amount, ₹" name="amount" type="number" w="w6" min={0} step="any" required /><Text label="Date" name="paid_on" type="date" w="w6" value={today()} required />
            <Select label="Paid by" name="method" w="w6" options={['UPI', 'Bank transfer', 'Cash', 'Card', 'Cheque']} /><Text label="Reference" name="note" w="w6" /></ActionForm></section>}
          {live && isOwner(v) && <ActionButton className="btn danger" action={voidInvoice.bind(null, id)} confirm={`Cancel invoice ${i.number}? Its number stays used. If it was given to the customer, ask your accountant about a credit note.`}>Cancel this invoice</ActionButton>}
        </div>
      </div>
    </>
  );
}
