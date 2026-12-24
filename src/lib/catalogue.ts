import { z } from 'zod';
import { many, one, tx, type Db } from './db';
import { optionKey, optionLabel, toPaise } from './format';
import { applyMarkup, DEFAULT_RULES } from './pricing';
import type { CatalogueChoice, Kind, Rate } from './types';

const text = (max = 200) => z.string().trim().max(max).nullish().transform((v) => v ?? '');
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(v)), 'Not a real date').nullish().transform((v) => v ?? null);
const money = z.number().min(0).max(10_000_000);
const optionalMoney = money.nullish().transform((v) => (v == null ? null : toPaise(v)));

const BASES: Record<Kind, readonly string[]> = { hotel: ['room_night'], vehicle: ['day', 'trip'], activity: ['person', 'group'] };

/** One rate as people and Gemini write it (rupees), turned into one as we store it (paise). */
export const rateInput = z.object({
  room_type: text(80), meal_plan: z.enum(['', 'EP', 'CP', 'MAP', 'AP']).nullish().transform((v) => v ?? ''),
  food: z.enum(['', 'veg', 'nonveg']).nullish().transform((v) => v ?? ''), route: text(160),
  basis: z.enum(['room_night', 'day', 'trip', 'person', 'group']),
  valid_from: day, valid_to: day,
  amount: money.transform(toPaise), extra_adult: optionalMoney, child_bed: optionalMoney, child_no_bed: optionalMoney,
}).refine((r) => !r.valid_from || !r.valid_to || r.valid_from <= r.valid_to, 'The season ends before it starts');

export const itemInput = z.object({
  kind: z.enum(['hotel', 'vehicle', 'activity']),
  destination: z.string().trim().min(1, 'Destination is missing').max(80), area: text(80),
  name: z.string().trim().min(1, 'Name is missing').max(160),
  stars: z.number().int().min(1).max(7).nullish().transform((v) => v ?? null),
  seats: z.number().int().min(1).max(100).nullish().transform((v) => v ?? null),
  vendor: text(120), description: text(1000), rates: z.array(rateInput).max(400),
}).refine((i) => i.rates.every((r) => BASES[i.kind].includes(r.basis)), 'A rate is charged in a way that does not fit this kind');

export const packageInput = z.object({
  title: z.string().trim().min(1, 'Title is missing').max(160), destination: z.string().trim().min(1, 'Destination is missing').max(80),
  nights: z.number().int().min(0).max(60),
  days: z.array(z.object({ title: text(160), description: text(2000) })).max(61),
  inclusions: text(4000), exclusions: text(4000),
});
export type ItemInput = z.output<typeof itemInput>;
export type PackageInput = z.output<typeof packageInput>;

async function insertRate(db: Db, itemId: number, r: Rate) {
  await db.query(
    `insert into rates (item_id, room_type, meal_plan, food, route, basis, valid_from, valid_to, amount, extra_adult, child_bed, child_no_bed)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [itemId, r.room_type, r.meal_plan, r.food, r.route, r.basis, r.valid_from, r.valid_to, r.amount, r.extra_adult, r.child_bed, r.child_no_bed]);
}

/** Adds what is new and updates what is already there, so the same rate sheet can be saved twice. */
export async function mergeItems(agencyId: number, items: ItemInput[], db: Db) {
  for (const i of items) {
    const row = await one<{ id: number }>(
      `insert into catalogue (agency_id, kind, destination, area, name, stars, seats, vendor, description)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       on conflict (agency_id, kind, lower(destination), lower(area), lower(name)) do update set
         stars = coalesce(excluded.stars, catalogue.stars), seats = coalesce(excluded.seats, catalogue.seats),
         vendor = coalesce(nullif(excluded.vendor, ''), catalogue.vendor),
         description = coalesce(nullif(excluded.description, ''), catalogue.description), active = true, updated_at = now()
       returning id`,
      [agencyId, i.kind, i.destination, i.area, i.name, i.stars, i.seats, i.vendor, i.description], db);
    for (const r of i.rates) {
      await db.query(
        `delete from rates where item_id = $1 and lower(room_type) = lower($2) and meal_plan = $3 and food = $4 and lower(route) = lower($5)
         and basis = $6 and valid_from is not distinct from $7 and valid_to is not distinct from $8`,
        [row!.id, r.room_type, r.meal_plan, r.food, r.route, r.basis, r.valid_from, r.valid_to]);
      await insertRate(db, row!.id, r);
    }
  }
}

export async function savePackage(agencyId: number, p: PackageInput, db: Db, id?: number) {
  const args = [agencyId, p.title, p.destination, p.nights, JSON.stringify(p.days), p.inclusions, p.exclusions];
  if (id) return one<{ id: number }>(
    'update packages set title=$2, destination=$3, nights=$4, days=$5, inclusions=$6, exclusions=$7 where agency_id=$1 and id=$8 returning id', [...args, id], db);
  return one<{ id: number }>(
    `insert into packages (agency_id, title, destination, nights, days, inclusions, exclusions) values ($1,$2,$3,$4,$5,$6,$7)
     on conflict (agency_id, lower(title)) do update set destination=excluded.destination, nights=excluded.nights, days=excluded.days,
     inclusions=excluded.inclusions, exclusions=excluded.exclusions returning id`, args, db);
}

/** Saves one item from the edit form: its rates become exactly the ones given. */
export const saveItem = (agencyId: number, i: ItemInput, id?: number) => tx(async (db) => {
  if (!id) {
    const clash = await one('select 1 from catalogue where agency_id=$1 and kind=$2 and lower(destination)=lower($3) and lower(area)=lower($4) and lower(name)=lower($5) and active',
      [agencyId, i.kind, i.destination, i.area, i.name], db);
    if (clash) throw new Error('DUPLICATE');
    await mergeItems(agencyId, [{ ...i, rates: [] }], db);
    id = (await one('select id from catalogue where agency_id=$1 and kind=$2 and lower(destination)=lower($3) and lower(area)=lower($4) and lower(name)=lower($5)',
      [agencyId, i.kind, i.destination, i.area, i.name], db))!.id as number;
  } else {
    const r = await one('update catalogue set destination=$3, area=$4, name=$5, stars=$6, seats=$7, vendor=$8, description=$9, updated_at=now() where agency_id=$1 and id=$2 returning id',
      [agencyId, id, i.destination, i.area, i.name, i.stars, i.seats, i.vendor, i.description], db);
    if (!r) throw new Error('NOT_FOUND');
  }
  await db.query('delete from rates where item_id=$1', [id]);
  for (const r of i.rates) await insertRate(db, id!, r);
  return id!;
});

export const removeItem = (agencyId: number, id: number) =>
  many('update catalogue set active=false where agency_id=$1 and id=$2', [agencyId, id]);

const RATE_COLS = 'item_id, room_type, meal_plan, food, route, basis, valid_from, valid_to, amount, extra_adult, child_bed, child_no_bed';
type RateRow = Rate & { item_id: number };

/** Owner's list, with actual rates. Only ever the agency's own catalogue. */
export async function ownCatalogue(agencyId: number, f: { kind: Kind; destination?: string; q?: string }) {
  const items = await many<{ id: number; destination: string; area: string; name: string; stars: number | null; seats: number | null; vendor: string; description: string }>(
    `select id, destination, area, name, stars, seats, vendor, description from catalogue
     where agency_id=$1 and active and kind=$2 and ($3='' or lower(destination)=lower($3))
       and ($4='' or name ilike '%'||$4||'%' or area ilike '%'||$4||'%' or vendor ilike '%'||$4||'%')
     order by lower(destination), lower(area), stars desc nulls last, lower(name) limit 500`,
    [agencyId, f.kind, f.destination ?? '', (f.q ?? '').replace(/[%_\\]/g, '\\$&')]);
  const rates = await many<RateRow>(`select ${RATE_COLS} from rates where item_id = any($1) order by amount`, [items.map((i) => i.id)]);
  return items.map((i) => ({ ...i, rates: rates.filter((r) => r.item_id === i.id) }));
}
export async function ownItem(agencyId: number, id: number) {
  const item = await one('select id, kind, destination, area, name, stars, seats, vendor, description from catalogue where agency_id=$1 and id=$2 and active', [agencyId, id]);
  if (!item) return undefined;
  return { ...item, rates: await many<RateRow>(`select ${RATE_COLS} from rates where item_id=$1 order by id`, [id]) };
}
export const destinationsOf = async (agencyId: number) =>
  (await many<{ d: string }>(
    `select min(destination) as d from (select destination from catalogue where active and agency_id=$1 union all select destination from packages where agency_id=$1) x
     group by lower(destination) order by 1`, [agencyId])).map((r) => r.d);

const VISIBLE = `c.active and (c.agency_id = $1 or c.agency_id in (select id from agencies where is_host))`;

/** What the trip builder may show: names and options of our own and the host's catalogue. No amounts. */
export async function choicesFor(agencyId: number): Promise<CatalogueChoice[]> {
  const items = await many<CatalogueChoice>(
    `select c.id, c.kind, c.destination, c.area, c.name, c.stars, c.seats, c.description from catalogue c where ${VISIBLE}
     order by lower(c.area), c.stars desc nulls last, lower(c.name)`, [agencyId]);
  const opts = await many<RateRow>(
    `select distinct r.item_id, r.room_type, r.meal_plan, r.food, r.route, r.basis from rates r join catalogue c on c.id = r.item_id where ${VISIBLE}`, [agencyId]);
  const by = new Map<number, Map<string, CatalogueChoice['options'][number]>>();
  for (const o of opts) {
    if (!by.has(o.item_id)) by.set(o.item_id, new Map());
    by.get(o.item_id)!.set(optionKey(o), { key: optionKey(o), label: optionLabel(o), basis: o.basis });
  }
  return items.map((i) => ({ ...i, options: [...(by.get(i.id)?.values() ?? [])].sort((a, b) => a.label.localeCompare(b.label)) }));
}

/** Rates to price with, as this agency pays them: the host's own rates carry the host's markup for a partner. */
export async function pricingRates(agencyId: number, ids: number[], db?: Db) {
  const items = await many<{ id: number; agency_id: number; kind: Kind; name: string; area: string; destination: string; stars: number | null; seats: number | null; description: string; pricing: Partial<typeof DEFAULT_RULES> }>(
    `select c.id, c.agency_id, c.kind, c.name, c.area, c.destination, c.stars, c.seats, c.description, a.pricing
     from catalogue c join agencies a on a.id = c.agency_id where ${VISIBLE} and c.id = any($2)`, [agencyId, ids], db);
  const rows = await many<RateRow>(`select ${RATE_COLS} from rates where item_id = any($1)`, [items.map((i) => i.id)], db);
  const rates = new Map<number, Rate[]>();
  for (const i of items) {
    const markup = i.agency_id === agencyId ? null : (i.pricing.markup?.[i.kind] ?? null);
    rates.set(i.id, rows.filter((r) => r.item_id === i.id).map((r) => (markup ? applyMarkup(r, markup) : r)));
  }
  return { items: new Map(items.map((i) => [i.id, i])), rates };
}
