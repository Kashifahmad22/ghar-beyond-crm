// Drives a running copy of the app as owner, staff and partner.
// BASE_URL, OWNER_EMAIL and OWNER_PASSWORD say where and as whom. Use a throwaway database: it adds data.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE_URL ?? 'http://localhost:3100', out = 'tests/output/';
const run = Date.now().toString(36), mail = (n) => `${n}-${run}@example.com`, PASS = 'long-enough-1';
const phone = process.env.DEVICE ? devices[process.env.DEVICE] : null; // DEVICE='Pixel 7' runs it all as a phone
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const errors = [];
async function login(email, password) {
  const ctx = await browser.newContext(phone ?? { viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => errors.push(`${email}: ${e.message}`));
  p.on('dialog', (d) => d.accept());
  p.seen = ''; // everything the server sent this person
  p.on('response', async (r) => { if (/html|x-component|json/.test(r.headers()['content-type'] ?? '')) p.seen += await r.text().catch(() => ''); });
  await p.goto(base + '/login');
  await p.fill('[name=email]', email); await p.fill('[name=password]', password);
  await p.click('button:has-text("Log in")'); await p.waitForURL('**/trips');
  return p;
}
const step = (t) => console.log('ok  ' + t);
const pdf = async (p, path, name) => {
  const r = await p.request.get(base + path); assert.equal(r.status(), 200); assert.equal(r.headers()['content-type'], 'application/pdf');
  writeFileSync(out + name, await r.body());
};
async function buildTrip(p, customer, hotel) {
  await p.goto(base + '/trips/new');
  await p.getByLabel('Name', { exact: true }).first().fill(customer);
  await p.getByLabel('Phone').fill('9800000000');
  await p.getByLabel('Start from a package').selectOption({ label: 'Himachal Pradesh, 5 nights' });
  await p.getByLabel('Title').fill('Manali family holiday');
  await p.getByLabel('Starts').fill('2026-12-30');
  await p.getByLabel('Nights').first().fill('3');
  await p.getByLabel('Add a hotel').fill(hotel); await p.getByRole('option', { name: hotel }).click();
  await p.getByLabel('Add a vehicle').fill(`Cab ${run}`); await p.getByRole('option', { name: `Cab ${run}` }).click();
  await p.getByLabel('Solang Valley').check();
  await p.waitForFunction(() => !/^₹0$/.test(document.querySelector('.total').textContent));
  return p.locator('.total').first().innerText();
}

try {
  const owner = await login(process.env.OWNER_EMAIL ?? 'owner@example.com', process.env.OWNER_PASSWORD ?? 'owner-pass-123');
  const hotel = `Pine ${run}`;
  await owner.goto(base + '/rates/new?kind=hotel');
  await owner.getByLabel('Hotel').fill(hotel); await owner.getByLabel('Destination').fill('Himachal Pradesh'); await owner.getByLabel('Area or town').fill('Manali'); await owner.getByLabel('Stars').fill('3'); await owner.getByLabel('Vendor').fill(`VendorSecret${run}`);
  const rate = async (n, to, from, amount) => { await owner.getByLabel(`Room type, rate ${n}`).fill('Deluxe'); await owner.getByLabel(`Meals, rate ${n}`).selectOption('MAP'); await owner.getByLabel(`From, rate ${n}`).fill(from); await owner.getByLabel(`To, rate ${n}`).fill(to); await owner.getByLabel(`Rate in rupees, rate ${n}`).fill(amount); };
  await rate(1, '2026-12-31', '2026-12-20', '3517'); await owner.click('text=Add a rate'); await rate(2, '2027-03-31', '2027-01-01', '2213');
  await owner.getByRole('button', { name: 'Save', exact: true }).click(); await owner.waitForURL('**/rates?kind=hotel');
  await owner.goto(base + '/rates/new?kind=vehicle');
  await owner.getByLabel('Vehicle').fill(`Cab ${run}`); await owner.getByLabel('Destination').fill('Himachal Pradesh'); await owner.getByLabel('Rate in rupees, rate 1').fill('3819');
  await owner.getByRole('button', { name: 'Save', exact: true }).click(); await owner.waitForURL('**/rates?kind=vehicle');
  step('owner types in rates');

  await owner.goto(base + '/settings?tab=pricing');
  await owner.fill('[name=hotel]', '100'); await owner.fill('[name=vehicle]', '200'); await owner.fill('[name=commission]', '10'); await owner.selectOption('[name=commission_type]', 'percent'); await owner.fill('[name=gstin]', '10ABCDE1234F1Z5');
  await owner.click('text=Save pricing'); await owner.waitForSelector('.note.good');
  await owner.goto(base + '/team');
  await owner.fill('[name=name]', 'Asha'); await owner.fill('[name=email]', mail('staff')); await owner.locator('section [name=password]').fill(PASS); await owner.click('text=Add login'); await owner.waitForSelector('.note.good');
  await owner.goto(base + '/agencies');
  await owner.fill('[name=agency]', `Partner ${run}`); await owner.fill('[name=name]', 'Partner Owner'); await owner.fill('[name=email]', mail('partner')); await owner.fill('[name=password]', PASS); await owner.click('text=Add agency >> nth=-1'); await owner.waitForSelector('.note.good');
  step('owner sets markup, GST, a staff login and a partner agency');

  // 3517+3517+2213 hotel, 3819 x 4 cab, markup 100x3 + 200x4, commission 10%, GST 5%
  const cost = 3517 * 2 + 2213 + 3819 * 4, net = cost + 300 + 800, pack = net + Math.round(net * 0.1), total = Math.round(pack * 1.05);
  const rs = (n) => '₹' + n.toLocaleString('en-IN');
  assert.equal(await buildTrip(owner, `Ravi ${run}`, hotel), rs(total));
  if (!phone) assert.match(await owner.locator('.summary').innerText(), new RegExp(rs(cost).replace(',', ',?')));
  await owner.screenshot({ path: out + 'builder.png', fullPage: true });
  step(`owner sees the full breakdown: cost ${rs(cost)}, total ${rs(total)}`);

  const staff = await login(mail('staff'), PASS);
  assert.equal(await buildTrip(staff, `Meena ${run}`, hotel), rs(total));
  await staff.click('text=Build itinerary'); await staff.waitForURL(/\/trips\/\d+$/, { timeout: 65000 });
  await staff.waitForSelector('text=Day plan');
  const trip = new URL(staff.url()).pathname;
  await staff.screenshot({ path: out + 'trip-staff.png', fullPage: true });
  await staff.goto(base + trip + '/edit'); await staff.waitForSelector('.total');
  for (const path of ['/rates', '/rates/upload', '/rates/new', '/settings', '/team', '/agencies', '/packages']) {
    await staff.goto(base + path); assert.match(await staff.locator('main').innerText(), /not here/, `staff can open ${path}`);
  }
  await new Promise((r) => setTimeout(r, 400));
  const hidden = [/"cost"/, /"net"/, /"commission"/, /Actual cost/, /You earn/, new RegExp(`VendorSecret${run}`), /351700|221300|381900|3,517|2,213|3,819/, new RegExp(`${cost * 100}|${net * 100}`)];
  for (const h of hidden) assert.doesNotMatch(staff.seen, h, `staff received ${h}`);
  assert.ok(staff.seen.length > 50000 && staff.seen.includes(hotel), 'the search for hidden rates looked at real pages');
  step(`staff build the same trip, and nothing hidden is anywhere in ${Math.round(staff.seen.length / 1024)} KB received`);
  await pdf(staff, trip + '/pdf', 'itinerary.pdf');

  await staff.goto(base + trip); await staff.click('text=Mark as sent'); await staff.click('text=Customer accepted'); await staff.click('text=Make the invoice'); await staff.waitForURL(/\/invoices\/\d+$/);
  await staff.fill('[name=amount]', '10000'); await staff.click('button:has-text("Record payment")'); await staff.waitForSelector('text=₹10,000 received');
  await staff.fill('[name=amount]', '9999999'); await staff.click('button:has-text("Record payment")'); await staff.waitForSelector('text=more than the balance');
  const invoice = new URL(staff.url()).pathname;
  await staff.screenshot({ path: out + 'invoice-page.png', fullPage: true });
  await pdf(staff, invoice + '/pdf', 'invoice.pdf');
  assert.equal(await staff.getByText('Cancel this invoice').count(), 0);
  step('staff send, get acceptance, invoice, and record a payment; overpayment is refused');

  // delete a trip, a rate and a package: each must land on its list
  await owner.goto(base + '/packages/new'); await owner.getByLabel('Title').fill(`Pack ${run}`); await owner.getByLabel('Destination').fill('Goa'); await owner.click('text=Save package'); await owner.waitForURL('**/packages');
  await owner.click(`text=Pack ${run}`); await owner.waitForURL(/packages\/\d+$/); await owner.getByRole('button', { name: 'Remove' }).click(); await owner.waitForURL('**/packages');
  await owner.goto(base + '/rates/new?kind=activity'); await owner.getByLabel('Activity').fill(`Walk ${run}`); await owner.getByLabel('Destination').fill('Goa'); await owner.getByRole('button', { name: 'Save', exact: true }).click(); await owner.waitForURL('**/rates?kind=activity');
  await owner.click(`text=Walk ${run}`); await owner.waitForURL(/rates\/\d+$/); await owner.getByRole('button', { name: 'Remove' }).click(); await owner.waitForURL('**/rates');
  await buildTrip(owner, `Delete me ${run}`, hotel); await owner.click('text=Build itinerary'); await owner.waitForURL(/\/trips\/\d+$/, { timeout: 65000 });
  await owner.getByRole('button', { name: 'Delete' }).click(); await owner.waitForURL('**/trips'); assert.equal(await owner.getByText(`Delete me ${run}`).count(), 0);
  step('deleting a trip, a rate or a package returns to its list');

  const partner = await login(mail('partner'), PASS);
  const pays = cost + 300 + 800;
  assert.equal(await buildTrip(partner, `Partner customer ${run}`, hotel), rs(pays));
  await partner.goto(base + '/rates'); assert.match(await partner.locator('main').innerText(), /No hotels here yet/);
  await partner.goto(base + trip); assert.match(await partner.locator('main').innerText(), /not here/);
  assert.equal((await partner.request.get(base + trip + '/pdf')).status(), 404);
  assert.equal((await partner.request.get(base + invoice + '/pdf')).status(), 404);
  await partner.goto(base + '/agencies'); assert.match(await partner.locator('main').innerText(), /not here/);
  await new Promise((r) => setTimeout(r, 300));
  for (const h of [new RegExp(`VendorSecret${run}`), /351700|221300|381900|3,517|2,213|3,819/, new RegExp(`${cost * 100}(?!\\d)`)]) assert.doesNotMatch(partner.seen, h, `partner received ${h}`);
  step(`partner pays the marked-up ${rs(pays)}, and cannot see actual rates or other customers`);

  for (const path of ['/trips', '/trips/new', trip, trip + '/edit', '/invoices', invoice, '/customers', '/rates', '/rates?kind=vehicle', '/rates?kind=activity', '/rates/new?kind=hotel', '/rates/new?kind=vehicle', '/rates/new?kind=activity', '/rates/upload', '/packages', '/packages/new', '/settings', '/settings?tab=pricing', '/settings?tab=texts', '/team', '/agencies', '/account']) {
    await owner.goto(base + path); await owner.waitForLoadState('networkidle');
    const text = await owner.locator('main').innerText();
    assert.doesNotMatch(text, /did not load|not here/, `${path} is broken`); assert.ok(text.length > 20, `${path} is empty`);
  }
  await owner.goto(base + '/settings');
  await owner.setInputFiles('[name=logo]', 'assets/logo.png'); await owner.waitForSelector('text=were read from this logo');
  console.log('    colours read from the logo: ' + await owner.inputValue('[name=color_primary]') + ' ' + await owner.inputValue('[name=color_accent]')); await owner.click('text=Save brand'); await owner.waitForSelector('.note.good');
  await owner.goto(base + '/settings?tab=texts'); await owner.click('text=Save texts'); await owner.waitForSelector('.note.good');
  step('every page opens, and each settings tab saves');

  const nobody = await (await browser.newContext()).newPage();
  await nobody.goto(base + trip); assert.match(nobody.url(), /\/login$/);
  await nobody.goto(base + invoice + '/pdf').catch(() => {}); assert.match(nobody.url(), /\/login$/);
  step('without a login, everything leads to the login page');

  for (const [w, n] of [[390, 'phone'], [768, 'tablet']]) {
    await owner.setViewportSize({ width: w, height: 844 });
    for (const path of ['/trips', '/trips/new', trip, '/rates', '/settings', '/settings?tab=pricing', '/settings?tab=texts', '/customers', '/invoices']) {
      await owner.goto(base + path); await owner.waitForLoadState('networkidle');
      const over = await owner.evaluate(() => [...document.querySelectorAll('main *, header *')].filter((e) => !e.closest('.scroll, .strip, .visually-hidden') && e.getBoundingClientRect().right > innerWidth + 1).length);
      assert.equal(over, 0, `${path} is wider than a ${n}`);
      if (path === '/trips/new' || path === trip) await owner.screenshot({ path: `${out}${n}-${path === trip ? 'trip' : 'new'}.png` });
    }
  }
  step('pages fit a phone and a tablet');
  assert.deepEqual(errors, []);
  step('no script errors');
} catch (e) { console.error(e); console.error(errors); process.exitCode = 1; } finally { await browser.close(); }
