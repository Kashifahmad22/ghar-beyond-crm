import { MEALS } from './format';
import type { Basis, Kind } from './types';

/** Rates as typed: rupees, in text boxes. */
export type RateForm = { room_type: string; meal_plan: string; food: string; route: string; basis: Basis; valid_from: string; valid_to: string; amount: string; extra_adult: string; child_bed: string; child_no_bed: string };
export type ItemForm = { kind: Kind; destination: string; area: string; name: string; stars: string; seats: string; vendor: string; description: string; rates: RateForm[] };

export const blankRate = (kind: Kind): RateForm => ({ room_type: '', meal_plan: '', food: '', route: '', basis: kind === 'hotel' ? 'room_night' : kind === 'vehicle' ? 'day' : 'person', valid_from: '', valid_to: '', amount: '', extra_adult: '', child_bed: '', child_no_bed: '' });
export const blankItem = (kind: Kind, destination = ''): ItemForm => ({ kind, destination, area: '', name: '', stars: '', seats: '', vendor: '', description: '', rates: kind === 'activity' ? [] : [blankRate(kind)] });

const num = (v: string) => (v.trim() === '' ? null : Number(v));
export const toInput = (i: ItemForm) => ({
  ...i, stars: num(i.stars), seats: num(i.seats),
  rates: i.rates.map((r) => ({ ...r, valid_from: r.valid_from || null, valid_to: r.valid_to || null, amount: num(r.amount), extra_adult: num(r.extra_adult), child_bed: num(r.child_bed), child_no_bed: num(r.child_no_bed) })),
});
type Loose = { [K in keyof Omit<ItemForm, 'kind' | 'rates'>]?: string | number | null } & { kind: Kind; rates: { [K in keyof RateForm]?: string | number | null }[] };
/** From stored paise (scale 100) or from Gemini's rupees (scale 1). */
export const toForm = (i: Loose, scale: 1 | 100): ItemForm => {
  const t = (v: unknown) => (v == null ? '' : String(v));
  const m = (v: unknown) => (v == null ? '' : String(Number(v) / scale));
  const bases = { hotel: ['room_night'], vehicle: ['day', 'trip'], activity: ['person', 'group'] }[i.kind];
  return {
    kind: i.kind, destination: t(i.destination), area: t(i.area), name: t(i.name), stars: t(i.stars), seats: t(i.seats), vendor: t(i.vendor), description: t(i.description),
    rates: i.rates.map((r) => ({
      room_type: t(r.room_type), meal_plan: String(r.meal_plan ?? '') in MEALS ? t(r.meal_plan) : '', food: ['veg', 'nonveg'].includes(t(r.food)) ? t(r.food) : '', route: t(r.route),
      basis: (bases.includes(t(r.basis)) ? r.basis : bases[0]) as Basis, valid_from: t(r.valid_from), valid_to: t(r.valid_to),
      amount: m(r.amount), extra_adult: m(r.extra_adult), child_bed: m(r.child_bed), child_no_bed: m(r.child_no_bed),
    })),
  };
};
