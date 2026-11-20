# Valen: Phase 3 flight search and booking

Backend milestone scope: FLT-11, FLT-12, FLT-15, FLT-17, FLT-19, FLT-21, FLT-22,
FLT-23, FLT-25, FLT-26 and FLT-29. Optional flight changes (FLT-27) and seat
selection (FLT-28) are outside this Phase 3 assignment.

## Authoritative inputs

- [Official requirements, Mandatory and Bonus tabs](https://docs.google.com/spreadsheets/d/17WYE0p9EHUn-GUDrtqtCAekhqecOX8H1/edit)
- [Official airports, countries, cities and attractions](https://docs.google.com/spreadsheets/d/1SlKUTRqlHuBJAMC-Z-QOZzSrzKpGHT_TgQUI5gVm-BA/edit)
- Project description: flight and booking APIs in sections 8.3 and 8.4, shared
  payment policies in 8.7, authorization and UTC/local airport time rules.

Both complete workbooks were inspected, including sheet/row visibility. The
requirements workbook has Mandatory and Bonus tabs; the reference workbook has
four CSV tabs. Neither has hidden sheets or rows.

## Run locally

From `backend/`, run `npm install`, supply `backend/.env`, then `npm run start:dev`.
Swagger is at `http://localhost:3000/api`. Keep `.env` ignored by Git. Do not put
database credentials or Stripe secrets in request bodies, screenshots, or logs.

Required settings are documented in `backend/.env.example`. All fares, extra-bag
charges, payments and refunds use the canonical `PLATFORM_CURRENCY` constant (USD). Use a real
Stripe **test** key (`sk_test_...`) and webhook signing secret (`whsec_...`) for
external payment testing; the supplied placeholder values cannot process payments.
The shared `PaymentsModule` already validates Stripe results and signatures.

MongoDB must support transactions (Atlas or a replica set). Do not seed or load
test fixtures into the team's shared Atlas database.

Log in through `/api/auth/login` and retain the `access_token` httpOnly cookie.
Booking routes require the Registered User role. Public flight search/details
do not require login. Moderator routes check the assigned airline on the server.

## Route coverage

| Method and route | Behavior | Requirement |
| --- | --- | --- |
| `GET /api/flights/search` | Public search, cabin/price filters, sorting, pagination | FLT-11, FLT-12, FLT-15 |
| `GET /api/flights/:id` | Airline, airports, local times, duration, fares, seats, baggage and cancellation policy | FLT-17 |
| `POST /api/flight-bookings` | Validate passengers/bags and calculate a summary without reserving seats | FLT-19, FLT-21 |
| `POST /api/flight-bookings/hold` | Reserve the entire party and both segments atomically for 10 minutes | FLT-12, FLT-22 |
| `GET /api/flight-bookings` | Own Upcoming, Past, Cancelled and Expired groups, each paginated | FLT-25 |
| `GET /api/flight-bookings/:id` | Own booking details with payments/refund status | FLT-25, PAY-03 |
| `GET /api/flight-bookings/:id/cancellation-preview` | Show the whole-booking refund before confirmation | FLT-26 |
| `POST /api/flight-bookings/:id/cancel` | Cancel the whole confirmed booking before outbound departure | FLT-26, GEN-03 |
| `GET /api/flight-bookings/:id/e-ticket` | Owner-only downloadable PDF for paid Confirmed/Completed bookings | FLT-23 |
| `GET /api/flights/:id/bookings` | Own airline's bookings, passengers, per-segment cabin and seats remaining | FLT-29 |
| `GET /api/flights/:id/passengers/export` | CSV attachment for the own flight's confirmed/completed passenger manifest | FLT-29 |

## Search example

```text
GET /api/flights/search?originIata=CAI&destinationIata=DXB&departureDate=2026-12-20&adults=1&children=1&infants=1&cabinClass=economy&minPrice=0&maxPrice=1000&sortBy=price&sortOrder=asc&page=1
```

Add `tripType=round_trip&returnDate=2026-12-27` for outbound and return options.
The default trip type is `one_way`; `returnDate` is required for a round trip.
Airport codes must exist in the seeded reference list. Dates are calendar dates
in each departure airport's IANA time zone, including daylight-saving changes.

Adults (12+) and children (2–11) each occupy one seat and pay the adult cabin
fare. Infants (<2) pay 10% and occupy no seat. At least one adult is required;
infants cannot outnumber adults. Passenger types are checked against DOB using
the outbound departure's local date. A party of one adult, one child and one
infant therefore requires two available seats.

Price bounds are inclusive and apply to the requested party's total fare for
each segment, excluding optional extra bags. The same criteria apply to both
directions. Sorting supports `price`, `duration` and `departureTime`, in `asc` or
`desc` order. Only qualifying cabins appear; results use the cheapest qualifying
cabin for price ordering. Lists have a default/maximum page size of 10.
Empty searches return paginated empty lists and `No flights found`.

## Booking and payment example

Copy real flight IDs from search. Choose one segment for one-way travel, or an
outbound followed by a reverse-route return departing after outbound arrival.
Cabin classes can differ between segments.

```json
{
  "segments": [
    { "flightId": "665f1c2a9b1e8a0012345678", "cabinClass": "economy" },
    { "flightId": "665f1c2a9b1e8a0012345679", "cabinClass": "business" }
  ],
  "passengers": [
    {
      "name": "Alex Smith",
      "type": "adult",
      "dateOfBirth": "1998-04-15",
      "passportNumber": "A12345678",
      "extraBags": 1,
      "extraBagWeights": [20]
    }
  ]
}
```

1. Send the selection to `POST /api/flight-bookings` to review the summary.
2. Send it to `POST /api/flight-bookings/hold` to proceed to payment. The server
   rechecks availability/prices and returns the booking ID, stable reference,
   `Pending Payment` status and `holdExpiresAt`.
3. `GET /api/bookings/flight/:id/policies` displays the saved policies and total.
4. `POST /api/bookings/flight/:id/accept-policies` with `{ "accepted": true }`.
   This stores the first acceptance timestamp. Payment is blocked beforehand.
5. `POST /api/payments` with
   `{ "bookingType": "flight", "bookingId": "...", "paymentMethodId": "pm_card_visa" }`
   for a Swagger test, or omit `paymentMethodId` to use the returned Stripe.js
   `clientSecret`. Never send card numbers to this backend.
6. Stripe-verified success confirms the booking, converts held seats to booked
   seats, and creates a notification with flight details. Duplicate callbacks
   are safe. Both segments share one reference, payment and total.
7. Download `/api/flight-bookings/:id/e-ticket` after confirmation.

Extra bags apply per passenger to each selected segment. Provide one positive
weight in kg per bag. Every segment checks the airline's maximum bag count and
the selected cabin's maximum bag weight (falling back to the airline's baggage
allowance). Extra-bag fees are included per segment. Prices and policies are
snapshotted at the hold, so later edits do not change an existing booking.
Legacy cabin `childPrice`/`infantPrice` fields do not override FLT-12 fare rules.

## Expiry, cancellation and integration

- A 10-minute timeout moves Pending Payment to Expired and releases all segments
  in one transaction. A 30-second maintenance worker and on-demand checks clean
  expired holds. Holds on flights that depart also expire. Open PaymentIntents
  are cancelled; verified payments arriving after expiry are refunded in full.
  Temporary Stripe cleanup failures remain queued for retry. An interrupted
  payment confirmation reuses the verified payment, and an interrupted refund
  reuses its persisted Stripe idempotency key and amount.
- Only Confirmed bookings may be cancelled. First view the cancellation preview,
  then POST `{ "confirmed": true }`. Cancellation after outbound departure is
  blocked. A round trip is cancelled as a whole using its saved outbound policy.
- Refund tiers use the highest integer days-before-departure threshold not
  exceeding the whole days remaining, or 0% when none qualifies. The percentage
  applies to the entire booking total, including baggage. Refund state appears
  on booking details through the shared PaymentsModule.
- Provider cancellation releases pending holds and cancels the entire affected
  confirmed booking with a 100% refund. Confirmed travelers receive cancellation
  and refund notifications. Schedule changes update booking times and create
  in-app notifications. Provider deactivation prevents search/new bookings while
  preserving existing Confirmed bookings.
- Confirmed bookings become Completed after the last arrival. Private booking,
  cancellation, policy and ticket routes enforce ownership. Admins can inspect
  flights through the shared booking directory. Upcoming confirmed flights also
  participate in the account-deactivation check.
- ITN-26 now reuses the flight search service. Its existing `passengers` field
  remains the number of seat-occupying travelers for compatibility.
- CSV is UTF-8 with a BOM, escaped cells and formula-prefix protection. A return
  segment appears in its own airline's manifest with its selected return cabin.
- The PDF embeds the redistributed DejaVu Sans font and includes every segment,
  airport-local times, passengers, baggage, total and page numbers. The font's
  license is included under `flight-bookings/assets/` and copied during builds.

## Verification

```bash
cd backend
npm run build
npx tsc --noEmit
npm run test:flights
npm test -- --runInBand src/modules/flight-bookings/flight-booking.util.spec.ts src/modules/flight-bookings/pdf-text.util.spec.ts src/modules/payments/payments.service.spec.ts src/common/utils/csv.util.spec.ts
```

`test:flights` loads the complete AppModule and launches/removes its own local
MongoDB replica set using `mongodb-memory-server`. It overrides `MONGODB_URI`
before loading the app, so the shared Atlas database is never used for testing.
The first run downloads MongoDB unless `MONGOMS_SYSTEM_BINARY` points to an
installed `mongod`. Stripe network calls are mocked; HTTP routes, JWT/cookie
authentication, policy acceptance, webhook signature validation and actual
MongoDB transactions are exercised.

Coverage includes concurrent last-seat requests, two-segment rollback, expiry
races, late-payment refunds, failed-payment retry, snapshotted refund tiers,
provider cancellation, ownership/role failures, return-flight CSV, PDF download,
admin listings and completion. Unit checks cover DST, fare rounding, birthday
boundaries and inclusive refund thresholds. A two-page round-trip PDF was
rendered and visually inspected. Expanded verification also covers a four-page,
12-passenger ticket, Arabic word order, actual login/account controls, private
itinerary search, concurrent callbacks/cancellations and failed refunds. See the
[complete test report](../qa/valen-phase3-test-report.md) for results and commands.

Before this change, the full unit suite already had four failing generated
tests in AuthController, AuthService, UsersService and ReportsController because
their test modules omit required providers. Those unrelated tests are unchanged.
The full lint command still reports the existing `no-floating-promises` error in
`src/seed.ts`. The touched Swagger bootstrap now uses an explicit `void` call.
Real Stripe test-network verification remains dependent on valid test credentials.
