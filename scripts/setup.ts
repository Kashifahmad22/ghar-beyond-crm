// Creates the tables, the Ghar Beyond agency and the first login. Safe to run again.
import { readFileSync } from 'node:fs';
import { hashPassword } from '../src/lib/auth';
import { mergeItems, savePackage } from '../src/lib/catalogue';
import { many, one, pool, tx } from '../src/lib/db';
import { PACKAGE_NAMES } from '../src/lib/website';

const { OWNER_NAME, OWNER_EMAIL, OWNER_PASSWORD } = process.env;
await pool.query(readFileSync('db/schema.sql', 'utf8'));
console.log('Tables are ready.');

let host = await one<{ id: number }>('select id from agencies where is_host');
if (!host) {
  // Contact details are the ones on gharbeyond.com and the company poster.
  host = await one<{ id: number }>(
    `insert into agencies (is_host, name, tagline, phone, email, website, address, state, logo, logo_mime, quote_prefix, invoice_prefix, documents)
     values (true, 'Ghar Beyond', 'जहाँ से हर सफ़र शुरू होता है।', '+91 70441 73849, +91 76310 47659', 'gharbeyond@gmail.com', 'www.gharbeyond.com',
       'Dwarika Nagar, Ward No. 43, behind Jaymangal Petrol Pump, Khatopur, Begusarai, Bihar 851129', 'Bihar', $1, 'image/png', 'GB', 'GB', $2) returning id`,
    [readFileSync('assets/logo.png'), 'Original government photo ID for every adult (Aadhaar, voter ID, driving licence or passport)\nSchool ID or birth certificate for children\nA printed or saved copy of this itinerary']);

  // Places and day titles from the packages already published on the website. They carry no rates.
  const site: [string, string[], string[]][] = [
    ['Sikkim', ['Gangtok', 'Tsomgo Lake', 'Nathula Pass', 'Pelling'], ['Arrival in Gangtok', 'Gangtok and local sightseeing', 'Tsomgo Lake and Nathula Pass', 'Pelling transfer and sightseeing', 'Pelling experience', 'Departure']],
    ['Darjeeling', ['Tiger Hill', 'Batasia Loop', 'Tea gardens', 'Darjeeling Mall'], ['Arrival in Darjeeling', 'Tiger Hill and sightseeing', 'Tea garden experience', 'Local exploration', 'Departure']],
    ['Kashmir', ['Srinagar', 'Gulmarg', 'Pahalgam', 'Dal Lake'], ['Arrival in Srinagar', 'Srinagar exploration', 'Gulmarg day trip', 'Pahalgam', 'Sonamarg or local experience', 'Departure']],
    ['Andaman', ['Port Blair', 'Havelock Island', 'Radhanagar Beach', 'Neil Island'], ['Arrival in Port Blair', 'Havelock transfer', 'Radhanagar Beach', 'Island exploration', 'Leisure day', 'Departure']],
    ['Bhutan', ['Thimphu', 'Paro', 'Punakha', 'Tiger’s Nest'], ['Arrival and transfer', 'Thimphu exploration', 'Punakha journey', 'Paro and local experiences', 'Tiger’s Nest', 'Departure']],
    ['Nepal', ['Kathmandu', 'Pokhara', 'Phewa Lake', 'Sarangkot'], ['Arrival in Kathmandu', 'Kathmandu heritage', 'Fly or drive to Pokhara', 'Pokhara exploration', 'Sarangkot sunrise', 'Leisure and local experience', 'Departure']],
    ['Meghalaya', ['Shillong', 'Cherrapunji', 'Dawki', 'Living root bridges'], ['Arrival in Shillong', 'Shillong exploration', 'Cherrapunji waterfalls', 'Dawki and border region', 'Living root bridge experience', 'Departure']],
    ['Arunachal Pradesh', ['Tawang', 'Sela Pass', 'Dirang', 'Monasteries'], ['Arrival', 'Bomdila and Dirang', 'Sela Pass journey', 'Tawang exploration', 'Monastery and local experiences', 'Leisure', 'Departure']],
    ['Odisha', ['Puri', 'Konark', 'Bhubaneswar', 'Chilika Lake'], ['Arrival in Bhubaneswar', 'Bhubaneswar exploration', 'Puri and Konark', 'Chilika experience', 'Departure']],
    ['Himachal Pradesh', ['Manali', 'Solang Valley', 'Kasol', 'Manikaran'], ['Arrival', 'Manali exploration', 'Solang Valley', 'Kasol and Manikaran', 'Leisure', 'Departure']],
    ['Lakshadweep', ['Agatti Island', 'Bangaram Island', 'Kavaratti', 'Lagoon experiences'], ['Arrival in Agatti', 'Lagoon and beach experience', 'Island exploration', 'Leisure by the sea', 'Departure']],
  ];
  await tx(async (db) => {
    for (const [destination, sights, days] of site) {
      await mergeItems(host!.id, sights.map((name) => ({ kind: 'activity' as const, destination, area: '', name, stars: null, seats: null, vendor: '', description: '', rates: [] })), db);
      await savePackage(host!.id, {
        title: PACKAGE_NAMES[destination] ?? `${destination}, ${days.length - 1} nights`, destination, nights: days.length - 1, days: days.map((title) => ({ title, description: '' })),
        inclusions: 'Hotel accommodation\nBreakfast\nLocal transfers\nSightseeing as per plan', exclusions: 'Flights unless specified\nPersonal expenses\nOptional activities',
      }, db);
    }
  });
  console.log('Ghar Beyond is set up with 11 starting packages.');
}
// Earlier taglines were replaced. One the owner has written is left alone.
await many(`update agencies set tagline='जहाँ से हर सफ़र शुरू होता है।' where is_host and tagline in ('Aap ghoomiye befikr, baaki hum hain na', 'Jaha se Har safar Shuru Hota hai')`);
if (!(await one('select 1 from users where agency_id=$1 and role=$2', [host!.id, 'owner']))) {
  if (!OWNER_EMAIL || !OWNER_PASSWORD || OWNER_PASSWORD.length < 10) {
    console.error('Set OWNER_NAME, OWNER_EMAIL and OWNER_PASSWORD (10 characters or more) and run this again.');
    process.exitCode = 1;
  } else {
    await many(`insert into users (agency_id,name,email,password_hash,role) values ($1,$2,$3,$4,'owner')`, [host!.id, OWNER_NAME || 'Owner', OWNER_EMAIL.trim(), await hashPassword(OWNER_PASSWORD)]);
    console.log(`Login created for ${OWNER_EMAIL}.`);
  }
}
await pool.end();
