import { getAgency } from './agency';
import type { Viewer } from './auth';
import { many, one, tx } from './db';
import { financialYear, today } from './format';
import { PriceError } from './pricing';
import { nextNumber, type Quote } from './quotes';

export type InvoiceData = {
  title: string; destination: string; start_date: string; nights: number; adults: number; children: number; quote_number: string; includes: string[];
  customer: { name: string; phone: string; email: string; address: string; state: string; gstin: string };
  sac: string; gstin: string; taxable: number; gstRate: number; cgst: number; sgst: number; igst: number; roundOff: number; total: number;
};
export type Invoice = { id: number; agency_id: number; quote_id: number; number: string; issued_on: string; status: 'issued' | 'cancelled'; data: InvoiceData; total: number };
export type Payment = { id: number; paid_on: string; amount: number; method: string; note: string };

export function splitGst(gst: number, seller: string, buyer: string) {
  if (buyer && seller && buyer !== seller) return { cgst: 0, sgst: 0, igst: gst };
  const cgst = Math.floor(gst / 2);
  return { cgst, sgst: gst - cgst, igst: 0 };
}

export const createInvoice = (viewer: Viewer, quoteId: number) => tx(async (db) => {
  const q = await one<Quote>('select * from quotes where agency_id=$1 and id=$2 for update', [viewer.agencyId, quoteId], db);
  if (!q) throw new PriceError('That quotation no longer exists.');
  if (q.status !== 'accepted') throw new PriceError('Mark the quotation as accepted first.');
  if (await one(`select 1 from invoices where quote_id=$1 and status='issued'`, [quoteId], db)) throw new PriceError('This quotation already has an invoice.');
  const agency = await getAgency(viewer.agencyId, db);
  const c = (await one('select name, phone, email, address, state, gstin from customers where id=$1', [q.customer_id], db))!;
  const p = q.price;
  const data: InvoiceData = {
    title: q.title, destination: q.destination, start_date: q.start_date, nights: q.nights, adults: q.adults, children: q.children, quote_number: q.number,
    includes: q.items.map((i) => [i.info?.name ?? i.label, i.info?.area].filter(Boolean).join(', ')).filter((v, n, a) => a.indexOf(v) === n),
    customer: c as InvoiceData['customer'], sac: agency.sac, gstin: agency.gstin,
    taxable: p.taxable, gstRate: p.gstRate, ...splitGst(p.gst, agency.state, c.state), roundOff: p.roundOff, total: p.total,
  };
  const day = today(), fy = financialYear(day);
  const number = `${agency.invoice_prefix}/${fy}/${String(await nextNumber(db, viewer.agencyId, `invoice ${fy}`)).padStart(4, '0')}`;
  return (await one<{ id: number }>('insert into invoices (agency_id,quote_id,number,issued_on,data,total) values ($1,$2,$3,$4,$5,$6) returning id',
    [viewer.agencyId, quoteId, number, day, JSON.stringify(data), p.total], db))!.id;
});

export const getInvoice = (agencyId: number, id: number) => one<Invoice>('select * from invoices where agency_id=$1 and id=$2', [agencyId, id]);
export const paymentsOf = (agencyId: number, invoiceId: number) =>
  many<Payment>('select p.id, p.paid_on, p.amount, p.method, p.note from payments p join invoices i on i.id=p.invoice_id where i.agency_id=$1 and i.id=$2 order by p.paid_on, p.id', [agencyId, invoiceId]);

export const addPayment = (agencyId: number, invoiceId: number, p: Omit<Payment, 'id'>) => tx(async (db) => {
  const i = await one<Invoice>(`select * from invoices where agency_id=$1 and id=$2 and status='issued' for update`, [agencyId, invoiceId], db);
  if (!i) throw new PriceError('This invoice cannot take payments.');
  const paid = (await one<{ s: number }>('select coalesce(sum(amount),0)::bigint as s from payments where invoice_id=$1', [invoiceId], db))!.s;
  if (paid + p.amount > i.total) throw new PriceError('That is more than the balance due.');
  await db.query('insert into payments (invoice_id,paid_on,amount,method,note) values ($1,$2,$3,$4,$5)', [invoiceId, p.paid_on, p.amount, p.method, p.note]);
});
export const cancelInvoice = (agencyId: number, id: number) => many(`update invoices set status='cancelled' where agency_id=$1 and id=$2`, [agencyId, id]);
export const listInvoices = (agencyId: number) =>
  many<{ id: number; number: string; issued_on: string; status: Invoice['status']; total: number; paid: number; customer: string; title: string }>(
    `select i.id, i.number, i.issued_on, i.status, i.total, i.data->'customer'->>'name' as customer, i.data->>'title' as title,
     (select coalesce(sum(amount),0) from payments p where p.invoice_id=i.id)::bigint as paid from invoices i where i.agency_id=$1 order by i.id desc limit 300`, [agencyId]);
