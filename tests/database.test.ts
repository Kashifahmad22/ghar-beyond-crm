import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, expect, it, describe, afterAll } from 'vitest';
import { checkPassword, hashPassword, logIn, viewerFor, type Viewer } from '@/lib/auth';
import { choicesFor, itemInput, mergeItems, ownCatalogue } from '@/lib/catalogue';
import { many, one, pool, tx } from '@/lib/db';
import { cancelInvoice, createInvoice, addPayment, getInvoice, splitGst } from '@/lib/invoices';
import { getQuote, nightsWithoutHotel, priceFor, saveQuote, tripInput, type TripInput } from '@/lib/quotes';

let host: Viewer, staff: Viewer, partner: Viewer, partnerStaff: Viewer;
const markup = (value: number) => ({ markup: { hotel: { type: 'flat', value } }, commission: { type: 'percent', value: 10 } });

const sheet = (amount: number) => itemInput.parse({
  kind: 'hotel', destination: 'Himachal Pradesh', area: 'Manali', name: 'Test Hotel', stars: 3, vendor: 'Secret Vendor',
  rates: [{ room_type: 'Deluxe', meal_plan: 'MAP', basis: 'room_night', valid_from: '2026-10-01', valid_to: '2027-03-31', amount, extra_adult: 500 }],
});

beforeAll(async () => {
  if (!/gb_test/.test(process.env.DATABASE_URL!)) throw new Error('Refusing to wipe a database that is not the test one');
  await pool.query('drop schema public cascade; create schema public');
  await pool.query(readFileSync('db/schema.sql', 'utf8'));
  await pool.query(readFileSync('db/schema.sql', 'utf8')); // must be safe to run twice
});
afterAll(() => pool.end());

beforeEach(async () => {
  await pool.query('truncate agencies restart identity cascade');
  const agency = async (isHost: boolean, m: number, gstin: string) =>
    (await one(`insert into agencies (name,is_host,pricing,gstin,state,quote_prefix,invoice_prefix) values ($1,$2,$3,$4,'Bihar','GB','GB') returning id`, [isHost ? 'Host' : 'Partner', isHost, JSON.stringify(markup(m)), gstin]))!.id;
  const user = async (agencyId: number, role: string, isHost: boolean): Promise<Viewer> => {
    const email = `${role}${agencyId}@example.com`;
    const id = (await one('insert into users (agency_id,name,email,password_hash,role) values ($1,$2,$3,$4,$5) returning id', [agencyId, role, email, await hashPassword('correct horse'), role]))!.id;
    return { id, name: role, email, role: role as Viewer['role'], agencyId, agencyName: '', isHost, color_primary: '#002b5b', color_accent: '#fb8000' };
  };
  const h = await agency(true, 10000, '10ABCDE1234F1Z5'), p = await agency(false, 5000, '');
  [host, staff, partner, partnerStaff] = [await user(h, 'owner', true), await user(h, 'staff', true), await user(p, 'owner', false), await user(p, 'staff', false)];
  await tx((db) => mergeItems(h, [sheet(1000)], db));
});

const trip = async (v: Viewer, o: Partial<TripInput> = {}) => {
  const [hotel] = await choicesFor(v.agencyId);
  return tripInput.parse({
    title: 'Manali break', destination: 'Himachal Pradesh', start_date: '2027-01-10', nights: 2, adults: 2, children: 0, travellers: [], days: [], discount: 0,
    items: [{ id: 'x', kind: 'hotel', itemId: hotel.id, option: hotel.options[0].key, day: 1, units: 2, qty: 1, extraAdults: 0, childBed: 0, childNoBed: 0 }], ...o,
  });
};
const ravi = { data: { name: 'Ravi', gender: '', phone: '', email: '', address: '', state: '', gstin: '', notes: '' } };
const sold = async (v = host) => {
  const id = await saveQuote(v, ravi, await trip(v));
  await many(`update quotes set status='accepted' where id=$1`, [id]);
  return id;
};

describe('rate sheets', () => {
  it('updates instead of duplicating when saved again', async () => {
    await tx((db) => mergeItems(host.agencyId, [{ ...sheet(1200), name: 'TEST hotel', stars: null }], db));
    const list = await ownCatalogue(host.agencyId, { kind: 'hotel' });
    expect(list).toHaveLength(1);
    expect(list[0].stars).toBe(3);
    expect(list[0].rates.map((r) => r.amount)).toEqual([120000]);
  });
  it('rejects a vehicle priced per room', () => {
    expect(itemInput.safeParse({ kind: 'vehicle', destination: 'x', name: 'y', rates: [{ basis: 'room_night', amount: 1 }] }).success).toBe(false);
  });
});

describe('who sees what', () => {
  it('gives the trip builder names but no amounts and no vendor', async () => {
    for (const v of [staff, partner, partnerStaff]) {
      const json = JSON.stringify(await choicesFor(v.agencyId));
      expect(json).toContain('Test Hotel');
      expect(json).not.toMatch(/amount|100000|Secret Vendor/);
    }
  });
  it('charges a partner the marked-up rate and never stores the actual one with them', async () => {
    const q = (await getQuote(partner.agencyId, await saveQuote(partner, ravi, await trip(partner))))!;
    expect(q.price.cost).toBe(220000); // (1000 + 100) x 2
    expect(q.price.net).toBe(230000); // + the partner's own 50 x 2
    expect(q.price.gst).toBe(0); // no GSTIN
    expect(JSON.stringify(q)).not.toMatch(/200000|Secret/);
  });
  it('shows staff the final price only', async () => {
    const q = (await getQuote(host.agencyId, await saveQuote(staff, ravi, await trip(staff))))!;
    expect(priceFor(staff, q.price)).toEqual({ taxable: 242000, gstRate: 5, gst: 12100, roundOff: 0, total: 254100 });
    expect(priceFor(host, q.price)).toHaveProperty('cost', 200000);
  });
  it('keeps quotations and catalogues inside their agency', async () => {
    const id = await saveQuote(host, ravi, await trip(host));
    expect(await getQuote(partner.agencyId, id)).toBeUndefined();
    await tx((db) => mergeItems(partner.agencyId, [{ ...sheet(700), name: 'Partner Only' }], db));
    expect((await choicesFor(host.agencyId)).map((c) => c.name)).toEqual(['Test Hotel']);
    await expect(saveQuote(partner, { id: (await one('select id from customers limit 1'))!.id }, await trip(partner))).rejects.toThrow(/customer/);
  });
});

describe('quotations', () => {
  it('ignores a discount from staff', async () => {
    const q = (await getQuote(host.agencyId, await saveQuote(staff, ravi, await trip(staff, { discount: 50000 }))))!;
    expect(q.discount).toBe(0);
  });
  it('keeps the owner’s discount when staff edit', async () => {
    const id = await saveQuote(host, ravi, await trip(host, { discount: 50000 }));
    await saveQuote(staff, ravi, await trip(staff), id);
    expect((await getQuote(host.agencyId, id))!.discount).toBe(50000);
  });
  it('refuses a stay longer than the trip', async () => {
    await expect(saveQuote(host, ravi, await trip(host, { nights: 1 }))).rejects.toThrow(/past the end/);
  });
  it('finds nights without a hotel', async () => expect(nightsWithoutHotel(await trip(host, { nights: 4 }))).toEqual([3, 4]));
});

describe('invoices', () => {
  it('numbers them without gaps when many are made at once', async () => {
    const ids = await Promise.all([sold(), sold(), sold(), sold()]);
    const made = await Promise.all(ids.map((q) => createInvoice(staff, q)));
    const numbers = (await many('select number from invoices where id = any($1) order by number', [made])).map((r) => r.number.slice(-4));
    expect(numbers).toEqual(['0001', '0002', '0003', '0004']);
  });
  it('makes one per quotation, locks the quotation, and unlocks it when cancelled', async () => {
    const q = await sold();
    const two = await Promise.allSettled([createInvoice(host, q), createInvoice(host, q)]);
    expect(two.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    await expect(saveQuote(host, ravi, await trip(host), q)).rejects.toThrow(/invoice/);
    await cancelInvoice(host.agencyId, (await one('select id from invoices'))!.id);
    await saveQuote(host, ravi, await trip(host), q);
  });
  it('refuses a quotation that was not accepted, and payments over the balance', async () => {
    await expect(createInvoice(host, await saveQuote(host, ravi, await trip(host)))).rejects.toThrow(/accepted/);
    const id = await createInvoice(host, await sold());
    const pay = (amount: number) => addPayment(host.agencyId, id, { paid_on: '2026-12-24', amount, method: 'UPI', note: '' });
    await pay(200000);
    await expect(pay(100000)).rejects.toThrow(/balance/);
    expect((await getInvoice(host.agencyId, id))!.data).not.toHaveProperty('cost');
  });
  it('splits GST by state without losing a paisa', () => {
    expect(splitGst(12101, 'Bihar', 'Bihar')).toEqual({ cgst: 6050, sgst: 6051, igst: 0 });
    expect(splitGst(12101, 'Bihar', '')).toMatchObject({ igst: 0 });
    expect(splitGst(12101, 'Bihar', 'Delhi')).toEqual({ cgst: 0, sgst: 0, igst: 12101 });
  });
});

describe('logging in', () => {
  it('accepts the right password, whatever the case of the email', async () => {
    const token = await logIn(host.email.toUpperCase(), 'correct horse');
    expect(await viewerFor(token!)).toMatchObject({ id: host.id, isHost: true, role: 'owner', color_primary: '#002b5b', color_accent: '#fb8000' });
    expect(await viewerFor('made up')).toBeUndefined();
  });
  it('locks after five wrong passwords', async () => {
    for (let i = 0; i < 5; i++) expect(await logIn(host.email, 'wrong')).toBeNull();
    expect(await logIn(host.email, 'correct horse')).toBeNull();
  });
  it('shuts out everyone in a switched-off agency', async () => {
    const token = await logIn(partner.email, 'correct horse');
    await many('update agencies set active=false where id=$1', [partner.agencyId]);
    expect(await viewerFor(token!)).toBeUndefined();
    expect(await logIn(partner.email, 'correct horse')).toBeNull();
  });
  it('checks hashes', async () => expect(await checkPassword('a', await hashPassword('b'))).toBe(false));
});
