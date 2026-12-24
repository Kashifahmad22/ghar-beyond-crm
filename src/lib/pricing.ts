import { addDays, date, optionKey } from './format';
import type { Adjust, Price, PriceLine, PricingRules, PublicPrice, Rate, TripItem } from './types';

/** A problem the person building the trip can fix. The message is shown as it is, so it never holds an amount. */
export class PriceError extends Error {}

const none: Adjust = { type: 'flat', value: 0 };
export const DEFAULT_RULES: PricingRules = { markup: { hotel: none, vehicle: none, activity: none }, commission: none };

const wholeRupee = (paise: number) => Math.round(paise / 100) * 100;
const add = (amount: number, a: Adjust) =>
  amount === 0 ? 0 : a.type === 'percent' ? wholeRupee(amount * (1 + a.value / 100)) : amount + a.value;

export function applyMarkup(rate: Rate, a: Adjust): Rate {
  const bed = (v: number | null) => (v === null || a.type === 'flat' ? v : add(v, a));
  return { ...rate, amount: add(rate.amount, a), extra_adult: bed(rate.extra_adult), child_bed: bed(rate.child_bed), child_no_bed: bed(rate.child_no_bed) };
}

const span = (r: Rate) => Date.parse(r.valid_to ?? '9999-12-31') - Date.parse(r.valid_from ?? '0001-01-01');

export function pickRate(rates: Rate[], option: string, on: string): Rate | undefined {
  return rates
    .filter((r) => optionKey(r) === option && (!r.valid_from || r.valid_from <= on) && (!r.valid_to || r.valid_to >= on))
    .sort((a, b) => span(a) - span(b))[0];
}

function itemCost(item: TripItem, rates: Rate[], startDate: string, markup: Adjust | null): number {
  const first = addDays(startDate, item.day - 1);
  const on = (day: string) => {
    const r = pickRate(rates, item.option ?? '', day);
    if (!r) throw new PriceError(`${item.label} has no rate for ${date(day)}.`);
    return markup ? applyMarkup(r, markup) : r;
  };
  const bed = (n: number, v: number | null, what: string) => {
    if (n === 0) return 0;
    if (v === null) throw new PriceError(`${item.label} has no rate for ${what}.`);
    return n * v;
  };
  const start = on(first);
  if (start.basis === 'person' || start.basis === 'trip') return start.amount * item.qty;
  if (start.basis === 'group') return start.amount;
  let sum = 0;
  for (let i = 0; i < item.units; i++) {
    const r = on(addDays(first, i));
    sum += r.amount * item.qty;
    if (item.kind === 'hotel') {
      sum += bed(item.extraAdults, r.extra_adult, 'an extra adult') + bed(item.childBed, r.child_bed, 'a child with a bed')
        + bed(item.childNoBed, r.child_no_bed, 'a child without a bed');
    }
  }
  return sum;
}

export function priceTrip(t: {
  items: TripItem[]; rates: Map<number, Rate[]>; startDate: string; rules: PricingRules; discount: number; gstRate: number;
}): Price {
  const warnings: string[] = [];
  const lines: PriceLine[] = t.items.map((item) => {
    if (item.kind === 'other') return { id: item.id, label: item.label, cost: item.amount ?? 0, net: item.amount ?? 0 };
    const rates = t.rates.get(item.itemId ?? 0) ?? [];
    if (item.kind === 'activity' && rates.length === 0) {
      warnings.push(`${item.label} has no rate, so it is counted as included.`);
      return { id: item.id, label: item.label, cost: 0, net: 0 };
    }
    return {
      id: item.id, label: item.label,
      cost: itemCost(item, rates, t.startDate, null),
      net: itemCost(item, rates, t.startDate, t.rules.markup[item.kind]),
    };
  });
  const cost = lines.reduce((s, l) => s + l.cost, 0);
  const net = lines.reduce((s, l) => s + l.net, 0);
  const c = t.rules.commission;
  const commission = net === 0 ? 0 : c.type === 'percent' ? wholeRupee(net * c.value / 100) : c.value;
  const taxable = net + commission - t.discount;
  if (taxable < 0) throw new PriceError('The discount is larger than the package price.');
  const gst = Math.round(taxable * t.gstRate / 100);
  const total = wholeRupee(taxable + gst);
  return { lines, cost, net, commission, discount: t.discount, taxable, gstRate: t.gstRate, gst, roundOff: total - taxable - gst, total, warnings };
}

/** The only way a price leaves the server for someone who may not see how it was made. */
export const publicPrice = (p: Price): PublicPrice =>
  ({ taxable: p.taxable, gstRate: p.gstRate, gst: p.gst, roundOff: p.roundOff, total: p.total });
