import { renderToBuffer } from '@react-pdf/renderer';
import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';
import type { Agency } from '@/lib/agency';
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
