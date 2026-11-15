# Valen Phase 3 verification — 2026-11-14

The flight feature passes all 52 HTTP integration scenarios and its eight rule/
PDF text unit tests. The project-wide unit command still fails on four existing
generated test fixtures outside this feature. Live Stripe network verification
was not performed because the configured Stripe keys are placeholders.

## Results

| Check | Result |
| --- | --- |
| `npm run build` | Passed |
| `npx tsc --noEmit` | Passed, including the test sources |
| `npm run test:flights` | 52 passed, 0 failed, 0 skipped |
| Phase 3 calendar/fare/refund and PDF text unit tests | 8 passed; included in the full unit result below |
| `npm test -- --runInBand` | 52 passed, 4 pre-existing failures, 0 skipped |
| Targeted lint for changed flight/payment/Swagger code and tests | 0 errors |
| `npm run lint` | 1 pre-existing error in `src/seed.ts:96` |
| Independent PDF verification | 4-page, 12-passenger round trip checked for content, Arabic glyph order and layout |
| Independent CSV verification | Parsed exact Unicode names/quotes, formula protection and return cabin |

Overall automated results: **104 passed, 4 pre-existing failures**. The eight
feature unit tests are part of the 52 passing unit tests, not additional tests.

## What was exercised

Tests load the real `AppModule`, controllers, JWT strategy, shared PaymentsModule,
booking directory, administration and itinerary modules. Only Stripe network
calls are mocked. Webhook signatures are constructed and validated using the
real Stripe SDK. The mock also preserves Stripe refund idempotency keys.

Every integration run creates and removes a disposable local MongoDB replica
set. `MONGODB_URI` is set to this local database **before** loading AppModule;
the team's shared Atlas database is never used for testing. Country, city,
airport, account, airline, flight and cabin fixtures are created locally.

| Area | Verified scenarios |
| --- | --- |
| Application and Swagger | Complete module graph starts; root route responds; flight routes have tags, summaries and string IDs; booking DTOs and cookie authentication are documented |
| Authentication and ownership | Real login sets an httpOnly cookie; suspended sessions fail immediately; owner-only bookings, policies, refunds and tickets; moderator airline restrictions; admin read-only booking list |
| Search | One-way/round-trip options, airport-local dates, active providers, future Scheduled flights, adult/child/infant counts, all sort modes, inclusive price filters, cabin filters, page size 10, empty state and invalid input |
| Passengers and pricing | DOB/type boundaries, full child fare, 10% infant fare without a seat, per-passenger bag counts/weights, multi-segment totals, rejection of client-forged prices/owners/status/expiry, saved fare after moderator price changes |
| Seat holds | Eight competing last-seat requests; six competing round trips; all-or-nothing segments; expiry races; held/booked counters; cabin capacity edits; background/startup maintenance recovery |
| Policies and payments | Owner-only acceptance, mandatory checkbox, preserved first acceptance timestamp, expired acceptance rejected, failed payment retry, signed callbacks, wrong amount/currency rejected, duplicate concurrent callbacks, interrupted callback recovery without another charge |
| Cancellation and refunds | Whole round trip, outbound policy snapshot, preview/confirmation, after-departure rejection, concurrent double cancellation, 0% refund, provider cancellation, provider deactivation during payment, late-success/expiry race, failed refunds, interrupted refund and temporary cleanup failure recovery |
| Integrations | Schedule-change notifications, private itinerary search uses the same availability/provider rules, account deactivation blocked by confirmed flight bookings and allowed after cancellation |
| PDF and CSV | Paid owner-only e-ticket, all segments, local times, passengers, baggage, totals, page numbers, long-name wrapping, Arabic word order, return cabin, UTF-8 BOM, CSV quoting and formula protection |

## Defects found and corrected

1. The booking controller referenced Swagger's `access_token` cookie security
   scheme, but the scheme was not registered. Production and tests now share
   the same Swagger setup, including the cookie definition and ObjectId mapping.
2. PDFKit's default per-word font layout reversed the word order of Arabic
   passenger names. The e-ticket now lays out complete directional runs using
   the Unicode bidi algorithm, keeping English labels and Latin names readable.
   Rule tests and independent inspection verify the corrected output.

The existing unhandled-promise lint error in the touched bootstrap was also
resolved with an explicit `void bootstrap()` call.

## PDF and CSV inspection

The exported round trip with 12 passengers produces four A4 pages. All pages were
rendered and inspected; every Latin passenger name appears in both segments,
the two flight numbers and total of 3600.00 USD are present, and all four page
numbers are correct. Arabic glyph positions were checked independently for
the logical name `أحمد محمد` on both flight segments after the layout fix.

The CSV was parsed independently with Python's CSV reader. The name
`Zoë "Müller", أحمد` round-trips exactly, a formula-like passenger name remains
prefixed with an apostrophe, and both passengers have the return segment's
Business cabin.

These are verification fixtures, not real passenger data. Generated PDFs/CSVs
and raw test output are kept outside the repository.

## Existing project-wide failures

These four tests were already failing before the flight feature and still fail
because their generated Nest test modules omit required service/model providers:

- `src/modules/auth/auth.controller.spec.ts`
- `src/modules/auth/auth.service.spec.ts`
- `src/modules/users/users.service.spec.ts`
- `src/modules/reports/reports.controller.spec.ts`

The remaining full-project lint error is `no-floating-promises` on the existing
bootstrap invocation in `src/seed.ts:96`. These unrelated files were not changed.

## Reproduce

```bash
cd backend
npm run build
npx tsc --noEmit
npm run test:flights
npm test -- --runInBand
npm run lint
```

`mongodb-memory-server` downloads MongoDB on its first run. To reuse an installed
binary, set `MONGOMS_SYSTEM_BINARY` to its `mongod` executable and optionally set
`MONGOMS_VERSION` to the installed version. This run used Node 24.14.1 and MongoDB
8.2.7. Set `E_TICKET_QA_DIR` to a temporary directory to save PDF/CSV fixtures for
visual and independent content inspection.

The last two commands intentionally expose the existing project-wide failures
listed above. Real Stripe test-mode payment/webhook testing still requires valid
`sk_test_...` and `whsec_...` values in the local environment.
