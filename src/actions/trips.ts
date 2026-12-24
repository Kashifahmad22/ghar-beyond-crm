'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { attempt } from './result';
import { many, one } from '@/lib/db';
import { buildDays, clearChangedDays } from '@/lib/dayplan';
import { toPaise } from '@/lib/format';
import { addPayment, cancelInvoice, createInvoice } from '@/lib/invoices';
import { PriceError } from '@/lib/pricing';
import { customerInput, getQuote, priceFor, priceInput, saveCustomer, saveQuote, setDays, tripInput, type Quote } from '@/lib/quotes';
import { requireOwner, requireViewer } from '@/lib/session';

const id = z.number().int().positive();

export async function previewPrice(input: unknown) {
  const v = await requireViewer();
  return attempt(async () => {
    const t = tripInput.parse({ ...(input as object), title: 'x' });
    return { price: priceFor(v, (await priceInput(v, t)).price) };
  });
}

export async function saveTrip(input: { id?: number; customerId?: number; customer?: unknown; trip: unknown }) {
  const v = await requireViewer();
  return attempt(async () => {
    const trip = tripInput.parse(input.trip);
    const customer = input.customerId ? { id: id.parse(input.customerId) } : { data: customerInput.parse(input.customer) };
    const before = input.id ? await getQuote(v.agencyId, id.parse(input.id)) : undefined;
    if (input.id && !before) throw new PriceError('This quotation no longer exists.');
    const saved = await saveQuote(v, customer, trip, before?.id);
    const q = (await getQuote(v.agencyId, saved))!;
    const { days, byGemini } = await buildDays(before ? { ...q, days: clearChangedDays(before, q) } : q);
    await setDays(v.agencyId, saved, days);
    revalidatePath('/trips');
    return { id: saved, byGemini };
  });
}
export async function saveDays(quoteId: number, days: unknown) {
  const v = await requireViewer();
  return attempt(async () => {
    const q = await getQuote(v.agencyId, id.parse(quoteId));
    if (!q) throw new PriceError('This quotation no longer exists.');
    await setDays(v.agencyId, q.id, z.array(z.object({ title: z.string().trim().max(160), description: z.string().trim().max(2000) })).length(q.nights + 1).parse(days));
    revalidatePath(`/trips/${q.id}`);
    return { message: 'Day plan saved.' };
  });
}
export async function rewriteDays(quoteId: number) {
  const v = await requireViewer();
  return attempt(async () => {
    const q = await getQuote(v.agencyId, id.parse(quoteId));
    if (!q) throw new PriceError('This quotation no longer exists.');
    const { days, byGemini } = await buildDays({ ...q, days: q.days.map((d) => ({ title: d.title, description: '' })) });
    await setDays(v.agencyId, q.id, days);
    revalidatePath(`/trips/${q.id}`);
    return { days, message: byGemini ? 'Written again from the current trip.' : 'Gemini was not available, so a plain version was written.' };
  });
}
export async function setStatus(quoteId: number, status: Quote['status']) {
  const v = await requireViewer();
  return attempt(async () => {
    const s = z.enum(['draft', 'sent', 'accepted', 'lost']).parse(status);
    const r = await one(`update quotes q set status=$3, updated_at=now() where q.agency_id=$1 and q.id=$2
      and not exists (select 1 from invoices i where i.quote_id=q.id and i.status='issued') returning id`, [v.agencyId, id.parse(quoteId), s]);
    if (!r) throw new PriceError('This quotation has an invoice, so its status stays accepted.');
    revalidatePath('/trips', 'layout');
    return {};
  });
}
export async function makeInvoice(quoteId: number) {
  const v = await requireViewer();
  return attempt(async () => {
    const made = await createInvoice(v, id.parse(quoteId));
    revalidatePath('/trips', 'layout');
    return { id: made };
  });
}
export async function recordPayment(invoiceId: number, f: FormData) {
  const v = await requireViewer();
  return attempt(async () => {
    const p = z.object({
      paid_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose the date'), amount: z.coerce.number({ message: 'Enter the amount' }).positive('Enter the amount').max(1e8).transform(toPaise),
      method: z.string().trim().max(40), note: z.string().trim().max(200),
    }).parse(Object.fromEntries(f));
    await addPayment(v.agencyId, id.parse(invoiceId), p);
    revalidatePath('/invoices', 'layout');
    return { message: 'Payment recorded.' };
  });
}
export async function voidInvoice(invoiceId: number) {
  const v = await requireOwner();
  return attempt(async () => { await cancelInvoice(v.agencyId, id.parse(invoiceId)); revalidatePath('/', 'layout'); return {}; });
}
export async function saveCustomerForm(customerId: number, f: FormData) {
  const v = await requireViewer();
  return attempt(async () => {
    await saveCustomer(v, customerInput.parse(Object.fromEntries(f)), id.parse(customerId));
    revalidatePath('/customers');
    return { message: 'Saved.' };
  });
}
export async function deleteTrip(quoteId: number) {
  const v = await requireOwner();
  const done = await attempt(async () => {
    const r = await many(`delete from quotes q where q.agency_id=$1 and q.id=$2 and not exists (select 1 from invoices i where i.quote_id=q.id) returning id`, [v.agencyId, id.parse(quoteId)]);
    if (!r.length) throw new PriceError('A quotation that ever had an invoice cannot be deleted.');
    revalidatePath('/trips', 'layout');
    return {};
  });
  if (done.ok) redirect('/trips'); // from here, because the page the browser is on no longer exists
  return done;
}
