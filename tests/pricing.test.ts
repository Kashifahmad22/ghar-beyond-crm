import { describe, expect, it } from 'vitest';
import { applyMarkup, DEFAULT_RULES, pickRate, PriceError, priceTrip } from '@/lib/pricing';
import { optionKey, financialYear, inWords } from '@/lib/format';
import type { PricingRules, Rate, TripItem } from '@/lib/types';

const rate = (o: Partial<Rate> = {}): Rate => ({
  room_type: 'Deluxe', meal_plan: 'MAP', food: '', route: '', basis: 'room_night', valid_from: null, valid_to: null,
  amount: 100000, extra_adult: null, child_bed: null, child_no_bed: null, ...o,
});
const item = (o: Partial<TripItem> = {}): TripItem => ({
  id: 'a', kind: 'hotel', itemId: 1, option: optionKey(rate()), label: 'Hotel', day: 1, units: 2, qty: 1,
  extraAdults: 0, childBed: 0, childNoBed: 0, ...o,
});
const rules = (o: Partial<PricingRules> = {}): PricingRules => ({ ...DEFAULT_RULES, ...o });
const flat = (value: number) => ({ type: 'flat' as const, value });
const pct = (value: number) => ({ type: 'percent' as const, value });
const base = { startDate: '2026-12-30', rules: rules(), discount: 0, gstRate: 0 };
const run = (items: TripItem[], rates: Rate[], o = {}) => priceTrip({ ...base, items, rates: new Map([[1, rates]]), ...o });

describe('choosing a rate', () => {
  it('prices each night at its own season', () => {
    const p = run([item({ units: 3 })], [
      rate({ valid_from: '2026-12-20', valid_to: '2026-12-31', amount: 300000 }),
      rate({ valid_from: '2027-01-01', valid_to: '2027-03-31', amount: 150000 }),
    ]);
    expect(p.cost).toBe(300000 * 2 + 150000);
  });
  it('prefers the narrowest season, then an undated rate', () => {
    const rs = [rate({ amount: 1 }), rate({ valid_from: '2026-10-01', valid_to: '2027-03-31', amount: 2 }), rate({ valid_from: '2026-12-24', valid_to: '2027-01-02', amount: 3 })];
    expect(pickRate(rs, optionKey(rate()), '2026-12-30')!.amount).toBe(3);
    expect(pickRate(rs, optionKey(rate()), '2026-11-01')!.amount).toBe(2);
    expect(pickRate(rs, optionKey(rate()), '2027-06-01')!.amount).toBe(1);
  });
  it('refuses a night with no rate instead of charging nothing', () => {
    expect(() => run([item()], [rate({ valid_to: '2026-12-30' })])).toThrow(/31 Dec 2026/);
  });
  it('refuses an extra bed that has no rate', () => {
    expect(() => run([item({ extraAdults: 1 })], [rate()])).toThrow(PriceError);
    expect(run([item({ extraAdults: 1 })], [rate({ extra_adult: 50000 })]).cost).toBe(300000);
  });
  it('refuses a hotel stay with an unknown option', () => {
    expect(() => run([item({ option: 'gone' })], [rate()])).toThrow(PriceError);
  });
});

describe('quantities', () => {
  it('multiplies rooms by nights', () => expect(run([item({ qty: 3 })], [rate()]).cost).toBe(600000));
  it('charges a vehicle by day, or once for a trip', () => {
    const day = rate({ basis: 'day', amount: 350000 }), trip = rate({ basis: 'trip', amount: 900000 });
    expect(run([item({ kind: 'vehicle', option: optionKey(day), units: 5 })], [day]).cost).toBe(1750000);
    expect(run([item({ kind: 'vehicle', option: optionKey(trip), units: 5, qty: 2 })], [trip]).cost).toBe(1800000);
  });
  it('charges an activity per person or per group', () => {
    const person = rate({ basis: 'person', amount: 80000 }), group = rate({ basis: 'group', amount: 80000 });
    expect(run([item({ kind: 'activity', option: optionKey(person), qty: 4 })], [person]).cost).toBe(320000);
    expect(run([item({ kind: 'activity', option: optionKey(group), qty: 4 })], [group]).cost).toBe(80000);
  });
  it('counts an activity without a rate as included, and says so', () => {
    const p = run([item({ kind: 'activity', option: undefined, label: 'Mall Road' })], []);
    expect(p.cost).toBe(0);
    expect(p.warnings[0]).toMatch(/Mall Road/);
  });
});

describe('totals', () => {
  it('adds a flat markup to every room night', () => {
    const p = run([item({ qty: 2 })], [rate()], { rules: rules({ markup: { ...DEFAULT_RULES.markup, hotel: flat(10000) } }) });
    expect([p.cost, p.net]).toEqual([400000, 440000]);
  });
  it('adds commission, takes the discount, then GST, and rounds to the rupee', () => {
    const p = run([item({ units: 1 })], [rate({ amount: 101000 })], { rules: rules({ commission: pct(10) }), discount: 1000, gstRate: 5 });
    expect(p.commission).toBe(10100);
    expect(p.taxable).toBe(110100);
    expect(p.gst).toBe(5505);
    expect(p.total).toBe(115600);
    expect(p.roundOff).toBe(-5);
  });
  it('never marks up other costs, but does include them', () => {
    const p = run([item({ kind: 'other', amount: 500000, itemId: undefined })], [], { rules: rules({ commission: flat(20000) }) });
    expect(p.total).toBe(520000);
  });
  it('refuses a discount larger than the price', () => expect(() => run([item()], [rate()], { discount: 99999999 })).toThrow(PriceError));
  it('marks up bed rates only by percentage', () => {
    const r = rate({ extra_adult: 50000 });
    expect(applyMarkup(r, flat(10000))).toMatchObject({ amount: 110000, extra_adult: 50000 });
    expect(applyMarkup(r, pct(10))).toMatchObject({ amount: 110000, extra_adult: 55000 });
  });
  it('leaves a free rate free', () => expect(applyMarkup(rate({ amount: 0 }), flat(10000)).amount).toBe(0));
});

it('knows the financial year', () => {
  expect(financialYear('2026-12-24')).toBe('26-27');
  expect(financialYear('2027-03-31')).toBe('26-27');
  expect(financialYear('2027-04-01')).toBe('27-28');
});

it('writes amounts in words the Indian way', () => {
  expect(inWords(2959400)).toBe('Rupees twenty-nine thousand five hundred ninety-four only');
  expect(inWords(1234567890)).toBe('Rupees one crore twenty-three lakh forty-five thousand six hundred seventy-eight and ninety paise only');
  expect(inWords(10000000)).toBe('Rupees one lakh only');
  expect(inWords(0)).toBe('Rupees zero only');
});
