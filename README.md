# Ghar Beyond CRM

Builds branded itineraries, quotations and GST invoices for a travel agency, from the rate sheets its vendors send.

- **Rates.** Upload a PDF, photo, Excel or CSV file. Gemini reads the hotels, vehicles and activities, an owner checks them, and only then are they saved. Rates can be typed in too.
- **Trips.** Choose hotels, vehicles and sightseeing for the destination. The price follows as you choose, and the day plan is written for you.
- **PDFs.** Every itinerary and invoice uses the agency's own logo, colours, terms and policies.
- **Other agencies.** Each gets its own login, brand, customers and invoices, and can sell the host's rates with the host's markup already in them.

## Who sees what

| | Actual rates | Markup and commission | Final price |
| --- | --- | --- | --- |
| Host owner | Yes | Yes | Yes |
| Host staff | No | No | Yes |
| Partner owner | No, only the marked-up rate | Their own | Yes |
| Partner staff | No | No | Yes |

The server never sends a hidden figure to the browser. `npm run test:e2e` reads everything staff and partners receive and fails if one is there.

## Run it on your computer

You need Node 22 or newer and Postgres 15 or newer.

1. Copy `.env.example` to `.env` and fill it in.
2. Run these:

```bash
npm install
npm run setup
npm run dev
```

`npm run setup` makes the tables, the Ghar Beyond agency, its 11 packages (named as on the website) and the first owner's login. Running it again is safe.

Open http://localhost:3000 and fill in Settings: GSTIN, markup, cancellation policy, terms and payment details.

## Put it online

It needs a host that runs Node as a normal server, and a Postgres database such as Neon.

On Render, `render.yaml` already holds the settings:

1. Choose New, then Blueprint, and pick this repository.
2. Paste `DATABASE_URL` and `GEMINI_API_KEY` when it asks: only the values, without quotes.
3. Run `npm run setup` once against the same database, from any computer. If you already did, skip this.

On Vercel, import the repository and add `DATABASE_URL` and `GEMINI_API_KEY` under Settings, Environment Variables, then redeploy: a change there only reaches new deployments. Files over 4 MB are refused there; photos are shrunk first.

On another host: build with `npm ci --include=dev && npm run build`, start with `npm start`, and set the same two variables.

- Delete `OWNER_PASSWORD` from `.env` after setup.
- Turn on daily database backups. Rates, uploads, logos and invoices are all in the database.
- The free Render plan sleeps when unused, so the first page can take a minute.

Use a paid Gemini key for real vendor rates. Google may use what is sent with a free key to improve its products.

`docs/guide.pdf` explains daily use to the agency. It is printed from `docs/guide.html`.

## Tests

```bash
npm test
```

This needs an empty database named `gb_test`, or set `TEST_DATABASE_URL`. It is wiped each time.

`npm run test:e2e` drives a running copy in a browser and needs Playwright (`npm i --no-save playwright`). It adds data, so never point it at the real one. Set `BASE_URL`, `OWNER_EMAIL` and `OWNER_PASSWORD`. If that copy runs with `npm start` on plain http, start it with `INSECURE_COOKIE=1`. Add `DEVICE='Pixel 7'` to run it all at phone size.

## Not included

TCS on foreign packages, credit notes, online payment, and sending by WhatsApp or email.
