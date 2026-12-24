import { renderToBuffer } from '@react-pdf/renderer';
import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';
import type { Agency } from '@/lib/agency';
import type { Invoice } from '@/lib/invoices';
import { InvoicePdf } from '@/pdf/invoice';
import { Itinerary, type ItineraryData } from '@/pdf/itinerary';

const a = { name: 'Test Agency', tagline: '', phone: '98000 00000', email: 'hello@example.com', website: '', color_primary: '#0b1f33', color_accent: '#f28c38', logo: null, documents: 'Photo ID', cancellation: Array.from({ length: 60 }, (_, n) => `Cancellation point ${n + 1}`).join('\n'), terms: '', payment_details: '' } as unknown as Agency;
const q: ItineraryData = {
  number: 'T-1', title: 'हिमाचल की सैर', destination: 'Nowhere', start_date: '2026-12-30', nights: 14, adults: 2, children: 0, pets: '', travellers: [], inclusions: 'Breakfast', exclusions: '', notes: '',
  days: Array.from({ length: 15 }, (_, n) => ({ title: `Title ${n + 1}`, description: 'A long day. '.repeat(30) })),
  items: Array.from({ length: 14 }, (_, n) => ({ id: `h${n}`, kind: 'hotel' as const, label: `Hotel ${n + 1}`, day: n + 1, units: 1, qty: 1, extraAdults: 0, childBed: 0, childNoBed: 0 })),
  customer: { name: 'Asha', phone: '' }, price: { taxable: 100000, gstRate: 5, gst: 5000, roundOff: 0, total: 105000 }, made_on: '2026-12-24',
};
it('prints a long trip in full, with contact details and a page number on every page', async () => {
  const text = execFileSync('pdftotext', ['-layout', '-', '-'], { input: await renderToBuffer(Itinerary({ a, q })) }).toString();
  const pages = text.split('\f').slice(0, -1);
  expect(pages.length).toBeGreaterThan(3);
  pages.forEach((p, n) => { expect(p).toContain(`Page ${n + 1} of ${pages.length}`); expect(p).toContain('hello@example.com'); });
  for (const t of ['Title 15', 'Hotel 14', 'Cancellation point 60', '₹1,050']) expect(text).toContain(t);
  for (const h of ['Day by day', 'Where you stay', 'Cancellation policy']) expect(pages.find((p) => p.includes(h))!.split(h)[1].split('\n').filter((l) => l.trim()).length).toBeGreaterThan(2);
});

const invoice = (customer = {}, tax = {}): Invoice => ({
  id: 1, agency_id: 1, quote_id: 1, number: 'T/26-27/0001', issued_on: '2026-12-24', status: 'issued', total: 1296296300,
  data: { title: 'A long family holiday in the hills', destination: 'Himachal Pradesh', start_date: '2026-12-30', nights: 5, adults: 12, children: 3, quote_number: 'T-1',
    includes: ['Hotel One, Manali', 'Hotel Two, Kasol', 'Tempo Traveller', 'Solang Valley', 'Manikaran'],
    customer: { name: 'Asha', phone: '98000 00001', email: 'asha@example.com', address: '12 Station Road, Patna', state: 'Bihar', gstin: '', ...customer },
    sac: '998555', gstin: '10ABCDE1234F1Z5', taxable: 1234567890, gstRate: 5, cgst: 30864197, sgst: 30864198, igst: 0, roundOff: 15, total: 1296296300, ...tax },
});
const print = async (i: Invoice) => execFileSync('pdftotext', ['-layout', '-', '-'], { input: await renderToBuffer(InvoicePdf({ a: { ...a, state: 'Bihar', payment_details: 'UPI: test@upi', cancellation: 'One\nTwo\nThree' }, i, payments: [{ id: 1, paid_on: '2026-12-24', amount: 100000000, method: 'UPI', note: '' }] })) }).toString();
it('prints an invoice on one page with everything GST asks for, even for crores', async () => {
  const text = await print(invoice());
  expect(text).toContain('Page 1 of 1');
  for (const t of ['Tax invoice', 'T/26-27/0001', '10ABCDE1234F1Z5', 'Place of supply: Bihar', '998555', 'CGST 2.5%', 'SGST 2.5%', '₹1,23,45,678.90', '₹3,08,641.97', '₹1,29,62,963', 'Balance due', 'UPI: test@upi', 'Authorised signatory', 'reverse charge']) expect(text).toContain(t);
});
it('prints IGST for another state, and no tax columns without a GSTIN', async () => {
  const other = await print(invoice({ state: 'Jharkhand' }, { cgst: 0, sgst: 0, igst: 61728395 }));
  expect(other).toContain('IGST 5%'); expect(other).not.toContain('CGST');
  const none = await print(invoice({}, { gstin: '', gstRate: 0, cgst: 0, sgst: 0, taxable: 1296296300, roundOff: 0 }));
  expect(none).not.toMatch(/Tax invoice|GST|SAC|supply/);
});
