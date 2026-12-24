import type { Basis, Rate } from './types';

export const rupees = (paise: number) => {
  const whole = paise % 100 === 0;
  return (paise < 0 ? '−₹' : '₹') + (Math.abs(paise) / 100).toLocaleString('en-IN', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
};
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = '  twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const words = (n: number): string => {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
  for (const [size, name] of [[10000000, 'crore'], [100000, 'lakh'], [1000, 'thousand'], [100, 'hundred']] as const)
    if (n >= size) return `${words(Math.floor(n / size))} ${name}${n % size ? ` ${words(n % size)}` : ''}`;
  return '';
};
/** The amount in words, the Indian way: 12345600 paise gives "Rupees one lakh twenty-three thousand four hundred fifty-six only". */
export const inWords = (paise: number) => {
  const r = Math.floor(paise / 100), p = paise % 100;
  return `Rupees ${words(r)}${p ? ` and ${words(p)} paise` : ''} only`;
};
export const toPaise = (rupeeText: string | number) => Math.round(Number(rupeeText) * 100);

const utc = (iso: string) => new Date(iso + 'T00:00:00Z');
export const addDays = (iso: string, n: number) => {
  const d = utc(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
};
export const date = (iso: string, weekday = false) =>
  utc(iso).toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric', ...(weekday && { weekday: 'short' }) });
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
/** Indian financial year, April to March: 2026-12-24 gives "26-27". */
export const financialYear = (iso: string) => {
  const y = Number(iso.slice(0, 4)) - (Number(iso.slice(5, 7)) < 4 ? 1 : 0);
  return `${String(y).slice(2)}-${String(y + 1).slice(2)}`;
};
export const count = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const duration = (nights: number) => `${count(nights, 'night')}, ${count(nights + 1, 'day')}`;
export const party = (adults: number, children: number) =>
  count(adults, 'adult') + (children ? ` and ${count(children, 'child', 'children')}` : '');
export const linesOf = (text: string) => text.split('\n').map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean);

export const MEALS: Record<string, string> = {
  EP: 'room only', CP: 'breakfast', MAP: 'breakfast and dinner', AP: 'all meals',
};
export const BASIS: Record<Basis, string> = {
  room_night: 'per room per night', day: 'per day', trip: 'per trip', person: 'per person', group: 'per group',
};
export const optionKey = (r: Pick<Rate, 'room_type' | 'meal_plan' | 'food' | 'route' | 'basis'>) =>
  JSON.stringify([r.room_type.toLowerCase(), r.meal_plan, r.food, r.route.toLowerCase(), r.basis]);
export const optionLabel = (r: Pick<Rate, 'room_type' | 'meal_plan' | 'food' | 'route' | 'basis'>) => {
  const food = r.food === 'veg' ? 'veg' : r.food === 'nonveg' ? 'non-veg' : '';
  const parts = [r.room_type, r.meal_plan && (MEALS[r.meal_plan] ?? r.meal_plan), food, r.route].filter(Boolean);
  return parts.length ? parts.join(', ') : BASIS[r.basis][0].toUpperCase() + BASIS[r.basis].slice(1);
};
