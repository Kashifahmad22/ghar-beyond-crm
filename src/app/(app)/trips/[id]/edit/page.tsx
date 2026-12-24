import { notFound, redirect } from 'next/navigation';
import { BuilderPage } from '@/components/builder-page';
import { isOwner } from '@/lib/auth';
import { one } from '@/lib/db';
import { getQuote } from '@/lib/quotes';
import { requireViewer } from '@/lib/session';
export const metadata = { title: 'Edit trip' };
export default async function EditTrip({ params }: { params: Promise<{ id: string }> }) {
  const v = await requireViewer();
  const id = Number((await params).id);
  const q = Number.isSafeInteger(id) ? await getQuote(v.agencyId, id) : undefined;
  if (!q) notFound();
  if (await one(`select 1 from invoices where quote_id=$1 and status='issued'`, [id])) redirect(`/trips/${id}`);
  return <><div className="head"><h1 title={q.title}>Edit {q.title}</h1></div><BuilderPage viewer={v} id={id} customerId={q.customer_id} initial={{
    title: q.title, destination: q.destination, start_date: q.start_date, nights: q.nights, adults: q.adults, children: q.children, pets: q.pets, travellers: q.travellers,
    items: q.items.map(({ info: _info, ...i }) => i), days: q.days, inclusions: q.inclusions, exclusions: q.exclusions, notes: q.notes, discount: isOwner(v) ? q.discount : 0,
  }} /></>;
}
