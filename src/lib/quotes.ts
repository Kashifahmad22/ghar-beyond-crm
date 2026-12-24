import { z } from 'zod';
import { getAgency, gstRateFor } from './agency';
import { isOwner, type Viewer } from './auth';
import { pricingRates } from './catalogue';
import { many, one, tx, type Db } from './db';
import { optionKey, optionLabel, today } from './format';
import { PriceError, priceTrip, publicPrice } from './pricing';
import type { Day, Price, PublicPrice, Traveller, TripItem } from './types';

const int = (min: number, max: number) => z.number().int().min(min).max(max);
const text = (max: number) => z.string().trim().max(max).default('');

export const customerInput = z.object({
  name: z.string().trim().min(1, 'Enter the customer’s name').max(120), gender: text(20), phone: text(30), email: text(120),
  address: text(300), state: text(60), gstin: text(20), notes: text(1000),
});
export type CustomerInput = z.output<typeof customerInput>;

export const tripInput = z.object({
  title: z.string().trim().min(1, 'Give the trip a title').max(160), destination: z.string().trim().min(1, 'Choose a destination').max(80),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose the start date'),
  nights: int(0, 60), adults: int(1, 500), children: int(0, 500), pets: text(200),
  travellers: z.array(z.object({ name: text(120), gender: text(20), age: text(10) })).max(200),
  items: z.array(z.object({
    id: z.string().max(40), kind: z.enum(['hotel', 'vehicle', 'activity', 'other']), itemId: z.number().int().optional(), option: z.string().max(600).optional(),
    label: text(200), day: int(1, 61), units: int(1, 61), qty: int(1, 500), extraAdults: int(0, 100), childBed: int(0, 100), childNoBed: int(0, 100),
    amount: z.number().int().min(0).max(1e10).optional(),
  })).max(150),
  days: z.array(z.object({ title: text(160), description: text(2000) })).max(61),
  inclusions: text(4000), exclusions: text(4000), notes: text(2000), discount: z.number().int().min(0).max(1e10),
});
export type TripInput = z.output<typeof tripInput>;

export type StoredItem = TripItem & { info?: { name: string; area: string; destination: string; stars: number | null; seats: number | null; option: string; description: string } };
export type Quote = Omit<TripInput, 'items' | 'days' | 'travellers'> & {
  id: number; agency_id: number; customer_id: number; number: string; status: 'draft' | 'sent' | 'accepted' | 'lost';
  items: StoredItem[]; days: Day[]; travellers: Traveller[]; price: Price; total: number; updated_at: Date; created_at: Date;
};

/** Nights of the trip without a hotel, so nobody sends a plan with a night on the street. */
export function nightsWithoutHotel(t: Pick<TripInput, 'nights' | 'items'>): number[] {
  const covered = new Set<number>();
  for (const i of t.items) if (i.kind === 'hotel') for (let n = 0; n < i.units; n++) covered.add(i.day + n);
  return Array.from({ length: t.nights }, (_, n) => n + 1).filter((n) => !covered.has(n));
}

export async function priceInput(viewer: Viewer, t: TripInput, db?: Db): Promise<{ price: Price; items: StoredItem[] }> {
  const agency = await getAgency(viewer.agencyId, db);
  const { items: known, rates } = await pricingRates(viewer.agencyId, t.items.flatMap((i) => i.itemId ?? []), db);
  const items: StoredItem[] = t.items.map((i) => {
    if (i.kind === 'other') {
      if (!i.label) throw new PriceError('Name each other cost.');
      return { ...i, itemId: undefined, option: undefined };
    }
    const c = known.get(i.itemId ?? 0);
    if (!c || c.kind !== i.kind) throw new PriceError(`${i.label || 'An item'} is no longer in the rate list. Choose it again.`);
    const rate = rates.get(c.id)!.find((r) => optionKey(r) === i.option);
    if (rates.get(c.id)!.length && !rate) throw new PriceError(`Choose the option for ${c.name}.`);
    const last = i.kind === 'hotel' ? i.day + i.units - 1 : rate?.basis === 'day' ? i.day + i.units - 1 : i.day;
    if (last > (i.kind === 'hotel' ? t.nights : t.nights + 1)) throw new PriceError(`${c.name} runs past the end of the trip.`);
    return {
      ...i, amount: undefined, label: c.name,
      info: { name: c.name, area: c.area, destination: c.destination, stars: c.stars, seats: c.seats, option: rate ? optionLabel(rate) : '', description: c.description },
    };
  });
  const price = priceTrip({ items, rates, startDate: t.start_date, rules: agency.pricing, discount: t.discount, gstRate: gstRateFor(agency) });
  return { price, items };
}

export const priceFor = (viewer: Viewer, p: Price): Price | PublicPrice => (isOwner(viewer) ? p : publicPrice(p));

export async function nextNumber(db: Db, agencyId: number, key: string) {
  return (await one<{ value: number }>(
    'insert into counters values ($1,$2,1) on conflict (agency_id, key) do update set value = counters.value + 1 returning value', [agencyId, key], db))!.value;
}

export async function saveCustomer(viewer: Viewer, c: CustomerInput, id?: number, db?: Db): Promise<number> {
  const args = [viewer.agencyId, c.name, c.gender, c.phone, c.email, c.address, c.state, c.gstin, c.notes];
  const row = id
    ? await one<{ id: number }>('update customers set name=$2, gender=$3, phone=$4, email=$5, address=$6, state=$7, gstin=$8, notes=$9 where agency_id=$1 and id=$10 returning id', [...args, id], db)
    : await one<{ id: number }>('insert into customers (agency_id,name,gender,phone,email,address,state,gstin,notes) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id', args, db);
  if (!row) throw new PriceError('That customer no longer exists.');
  return row.id;
}

export async function saveQuote(viewer: Viewer, customer: { id: number } | { data: CustomerInput }, input: TripInput, id?: number): Promise<number> {
  return tx(async (db) => {
    const before = id ? await one<{ discount: number }>(
      `select q.discount from quotes q where q.agency_id=$1 and q.id=$2
       and not exists (select 1 from invoices i where i.quote_id=q.id and i.status='issued') for update`, [viewer.agencyId, id], db) : undefined;
    if (id && !before) throw new PriceError('This quotation has an invoice, so it can no longer be changed.');
    const t = isOwner(viewer) ? input : { ...input, discount: before?.discount ?? 0 };
    const { price, items } = await priceInput(viewer, t, db);
    let customerId: number;
    if ('id' in customer) {
      if (!(await one('select 1 from customers where agency_id=$1 and id=$2', [viewer.agencyId, customer.id], db))) throw new PriceError('Choose the customer again.');
      customerId = customer.id;
    } else customerId = await saveCustomer(viewer, customer.data, undefined, db);
    const args = [viewer.agencyId, customerId, t.title, t.destination, t.start_date, t.nights, t.adults, t.children, t.pets, JSON.stringify(t.travellers),
      JSON.stringify(items), JSON.stringify(t.days.slice(0, t.nights + 1)), t.inclusions, t.exclusions, t.notes, t.discount, JSON.stringify(price), price.total];
    if (id) {
      await db.query(
        `update quotes set customer_id=$2,title=$3,destination=$4,start_date=$5,nights=$6,adults=$7,children=$8,pets=$9,travellers=$10,items=$11,days=$12,
         inclusions=$13,exclusions=$14,notes=$15,discount=$16,price=$17,total=$18,updated_at=now() where agency_id=$1 and id=$19`, [...args, id]);
      return id;
    }
    const { quote_prefix } = await getAgency(viewer.agencyId, db);
    const year = today().slice(0, 4);
    const number = `${quote_prefix}-${year}-${String(await nextNumber(db, viewer.agencyId, `quote ${year}`)).padStart(4, '0')}`;
    return (await one<{ id: number }>(
      `insert into quotes (agency_id,customer_id,title,destination,start_date,nights,adults,children,pets,travellers,items,days,inclusions,exclusions,notes,discount,price,total,number,created_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) returning id`, [...args, number, viewer.id], db))!.id;
  });
}

export const getQuote = (agencyId: number, id: number) => one<Quote>('select * from quotes where agency_id=$1 and id=$2', [agencyId, id]);
export const setDays = (agencyId: number, id: number, days: Day[]) =>
  many('update quotes set days=$3, updated_at=now() where agency_id=$1 and id=$2', [agencyId, id, JSON.stringify(days)]);

export const listQuotes = (agencyId: number, f: { status?: string; q?: string }) =>
  many<{ id: number; number: string; status: Quote['status']; title: string; destination: string; start_date: string; nights: number; adults: number; children: number; total: number; customer: string; phone: string; invoice_id: number | null }>(
    `select q.id, q.number, q.status, q.title, q.destination, q.start_date, q.nights, q.adults, q.children, q.total, c.name as customer, c.phone,
       (select i.id from invoices i where i.quote_id=q.id and i.status='issued') as invoice_id
     from quotes q join customers c on c.id=q.customer_id
     where q.agency_id=$1 and ($2='' or q.status=$2) and ($3='' or c.name ilike '%'||$3||'%' or c.phone ilike '%'||$3||'%' or q.number ilike '%'||$3||'%' or q.destination ilike '%'||$3||'%')
     order by q.created_at desc limit 300`, [agencyId, f.status ?? '', (f.q ?? '').replace(/[%_\\]/g, '\\$&')]);
