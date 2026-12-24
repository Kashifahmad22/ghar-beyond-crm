import Link from 'next/link';
import { date, rupees } from '@/lib/format';
import { listInvoices } from '@/lib/invoices';
import { requireViewer } from '@/lib/session';
export const metadata = { title: 'Invoices' };
export default async function Invoices() {
  const v = await requireViewer();
  const rows = await listInvoices(v.agencyId);
  const due = rows.filter((r) => r.status === 'issued').reduce((s, r) => s + r.total - r.paid, 0);
  return (
    <>
      <div className="head"><div><h1>Invoices</h1>{rows.length > 0 && <p className="muted">{rupees(due)} still to be received.</p>}</div></div>
      {!rows.length ? <div className="empty"><h2>No invoices yet</h2><p>When a customer accepts a trip, open it and press Make the invoice.</p><Link className="btn" href="/trips">Go to trips</Link></div> : (
        <div className="scroll"><table><thead><tr><th>Number</th><th>Customer</th><th>Date</th><th>Status</th><th className="num">Total</th><th className="num">Balance</th></tr></thead>
          <tbody>{rows.map((r) => { const left = r.total - r.paid; const s = r.status === 'cancelled' ? 'cancelled' : left <= 0 ? 'paid' : 'sent'; return (
            <tr key={r.id}><td style={{ whiteSpace: 'nowrap' }}><Link className="strong" href={`/invoices/${r.id}`}>{r.number}</Link></td><td>{r.customer}<div className="muted small">{r.title}</div></td><td style={{ whiteSpace: 'nowrap' }}>{date(r.issued_on)}</td>
              <td><span className={`status ${s}`}>{s === 'cancelled' ? 'Cancelled' : s === 'paid' ? 'Paid' : r.paid ? 'Part paid' : 'Unpaid'}</span></td><td className="num">{rupees(r.total)}</td><td className="num">{r.status === 'cancelled' ? '' : rupees(left)}</td></tr>); })}</tbody></table></div>
      )}
    </>
  );
}
