import { expect, it } from 'vitest';
import { clearChangedDays, plainDays, planFacts } from '@/lib/dayplan';
import { tidy, type Extraction } from '@/lib/gemini';
import { sniff } from '@/lib/uploads';
import type { StoredItem } from '@/lib/quotes';

const sheet = (rate: object): Extraction => ({ packages: [], unclear: [], items: [{ kind: 'hotel', destination: 'x', name: 'Pine', rates: [{ basis: 'room_night', amount: 1600, extra_adult: 700, ...rate }] }] });
it('doubles a per-person hotel rate in code and says so', () => {
  const t = tidy(sheet({ per_person_sharing: true }));
  expect(t.items[0].rates[0]).toMatchObject({ amount: 3200, extra_adult: 700 });
  expect(t.unclear[0]).toMatch(/twice/);
  expect(tidy(sheet({ per_person_sharing: false })).items[0].rates[0].amount).toBe(1600);
});
it('rescues a date with rubbish after it, and reports one it cannot read', () => {
  expect(tidy(sheet({ valid_to: '2026-12-19 standard format' })).items[0].rates[0].valid_to).toBe('2026-12-19');
  const bad = tidy(sheet({ valid_to: 'till Diwali' }));
  expect(bad.items[0].rates[0].valid_to).toBeNull();
  expect(bad.unclear[0]).toMatch(/till Diwali/);
});
it('knows a file by its content', () => {
  expect(sniff(Buffer.from('%PDF-1.7 xxxxxxxx'), 'photo.png')).toBe('application/pdf');
  expect(sniff(Buffer.from('<html><script>'), 'rates.pdf')).toBeNull();
});
const hotel = (day: number, units: number, name: string): StoredItem => ({ id: name, kind: 'hotel', label: name, day, units, qty: 1, extraAdults: 0, childBed: 0, childNoBed: 0 });
it('rewrites only the days an edit changed', () => {
  const days = ['a', 'b', 'c', 'd'].map((t) => ({ title: t, description: `text ${t}` }));
  const t = { destination: 'Sikkim', nights: 3, children: 0, days, items: [hotel(1, 2, 'A'), hotel(3, 1, 'B')] };
  expect(clearChangedDays(t, t)).toEqual(days);
  expect(clearChangedDays(t, { ...t, items: [hotel(1, 2, 'A'), hotel(3, 1, 'C')] }).map((d) => d.description)).toEqual(['text a', 'text b', '', 'text d']);
  expect(clearChangedDays(t, { ...t, nights: 4 })[3]).toEqual({ title: '', description: '' }); // was departure day
});
it('can write a plan without Gemini', () => {
  const plan = plainDays(planFacts({ destination: 'Sikkim', nights: 1, children: 0, days: [], items: [hotel(1, 1, 'A')] }));
  expect(plan.map((d) => d.title)).toEqual(['Arrival in Sikkim', 'Departure']);
  expect(plan[0].description).toContain('Night at A.');
});
