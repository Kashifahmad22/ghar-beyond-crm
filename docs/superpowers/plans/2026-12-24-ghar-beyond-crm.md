# Ghar Beyond CRM Implementation Plan

**Goal:** the CRM in `../specs/2026-12-24-ghar-beyond-crm-design.md`. **Execution:** native, one session.
**Stack:** Next.js 16, React 19, Postgres (`pg`), zod, `@react-pdf/renderer`, exceljs, Gemini REST, vitest, Playwright.

**Global constraints:** money is integer paise; every query is scoped by `agency_id`; cost data leaves `src/lib` only through `priceFor()` and owner-only pages.

**Review focus**
1. A stay crossing two seasons: each night priced at its own season.
2. The same rate sheet uploaded twice: updates, no duplicates.
3. An extra bed asked for where the sheet has no extra-bed rate: refused, not free.
4. Staff opening an owner URL, or reading page source: no cost anywhere.
5. Two invoices at once, or two for one quotation: unique, gapless numbers; second refused.

- [ ] 1. Schema, `lib/pricing.ts` (`pickRate`, `priceTrip`, `applyMarkup`) with unit tests
- [ ] 2. `lib/auth.ts`, `lib/catalog.ts` (`saveCatalogue`, `catalogueFor`, `pricingRates`), `lib/quotes.ts`, `lib/invoices.ts` with database tests
- [ ] 3. `lib/gemini.ts`: extraction, sightseeing suggestions, day plan; tried on a real file
- [ ] 4. PDFs: itinerary and invoice from one theme
- [ ] 5. Screens: trips, builder, rates, review, packages, customers, invoices, settings, team, agencies
- [ ] 6. End-to-end run in a browser as owner, staff and partner; README
