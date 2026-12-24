import Link from 'next/link';
import { saveCustomerForm } from '@/actions/trips';
import { ActionForm, Select, Text } from '@/components/forms';
import { STATES } from '@/lib/agency';
import { many } from '@/lib/db';
import { count, rupees } from '@/lib/format';
import { requireViewer } from '@/lib/session';
export const metadata = { title: 'Customers' };
export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; edit?: string }> }) {
  const v = await requireViewer();
  const { q = '', edit } = await searchParams;
  const rows = await many(`select c.*, count(t.id)::int as trips, coalesce(sum(t.total) filter (where t.status='accepted'),0)::bigint as booked from customers c left join quotes t on t.customer_id=c.id
    where c.agency_id=$1 and ($2='' or c.name ilike '%'||$2||'%' or c.phone ilike '%'||$2||'%') group by c.id order by lower(c.name) limit 500`, [v.agencyId, q.replace(/[%_\\]/g, '\\$&')]);
  const c = rows.find((r) => String(r.id) === edit);
  return (
    <>
      <div className="head"><h1>Customers</h1></div>
      {c && <section className="sheet narrow"><h2 style={{ marginBottom: 'var(--s4)' }}>{c.name}</h2><ActionForm key={c.id} action={saveCustomerForm.bind(null, c.id)} submit="Save customer">
        <Text label="Name" name="name" w="w6" value={c.name} required /><Select label="Gender" name="gender" w="w6" value={c.gender} options={['', 'Male', 'Female', 'Other']} />
        <Text label="Phone" name="phone" w="w6" value={c.phone} type="tel" /><Text label="Email" name="email" w="w6" value={c.email} type="email" />
        <Text label="Address" name="address" value={c.address} /><Select label="State" name="state" w="w6" value={c.state} options={['', ...STATES]} hint="Decides between CGST with SGST, and IGST." /><Text label="GSTIN, for a business" name="gstin" w="w6" value={c.gstin} />
        <Text label="Notes, only your agency sees these" name="notes" value={c.notes} area />
      </ActionForm></section>}
      <div className="sheet">
      <form className="filters"><input name="q" type="search" defaultValue={q} placeholder="Name or phone" aria-label="Search customers" /><button className="btn quiet">Search</button></form>
      {!rows.length ? <div className="empty"><h2>{q ? 'No customer matches' : 'No customers yet'}</h2><p>{q ? 'Try a shorter search.' : 'A customer is added when you make their first trip.'}</p>{!q && <Link className="btn" href="/trips/new">New trip</Link>}</div> : (
        <div className="scroll"><table className="list"><thead><tr><th>Name</th><th>Phone</th><th>State</th><th>Trips</th><th className="num">Accepted</th><th><span className="visually-hidden">Edit</span></th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td className="strong l-main">{r.name}</td><td className="l-sub">{r.phone}</td><td className="l-hide">{r.state}</td><td className="l-meta"><Link href={`/trips?q=${encodeURIComponent(r.name)}`}>{count(r.trips, 'trip')}</Link></td><td className="num l-end2">{rupees(r.booked)}</td><td className="num l-end"><Link href={`/customers?${new URLSearchParams({ ...(q && { q }), edit: String(r.id) })}`}>Edit<span className="visually-hidden"> {r.name}</span></Link></td></tr>)}</tbody></table></div>)}
      </div>
    </>
  );
}
