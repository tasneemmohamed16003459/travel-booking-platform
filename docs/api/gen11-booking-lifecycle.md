# GEN-11: flight and hotel booking lifecycle

Both booking types use `BookingLifecycleStatus` from
`backend/src/common/booking/booking-lifecycle.ts`. The existing
`FlightBookingStatus`, `HotelBookingStatus` and admin directory imports remain
available as aliases of this same enum.

| Current status | Allowed next status | Trigger |
| --- | --- | --- |
| `Pending Payment` | `Confirmed` | Backend verifies Stripe success, policies were accepted, and the hold is still valid |
| `Pending Payment` | `Expired` | The 10-minute hold expires and inventory is released |
| `Confirmed` | `Completed` | Final flight arrival or hotel check-out has passed |
| `Confirmed` | `Cancelled` | Eligible user/provider cancellation and inventory release |
| `Completed`, `Cancelled`, `Expired` | None | Terminal states |

An invalidated unpaid flight hold, including provider cancellation, also uses
the existing `Expired` state when its inventory is released. It is never changed
directly from Pending Payment to Cancelled.

## Backend guarantees

- Every lifecycle write uses the shared transition guard and an atomic
  source-state predicate. A stale payment, expiry task or cancellation cannot
  overwrite a competing transition or revive a terminal booking.
- Flight seat release already uses transactions. Hotel cancellation and expiry
  now also commit the status and release of every room-night in one MongoDB
  transaction. An inventory failure rolls back the status as well.
- `POST /api/hotel-bookings/:id/cancel` now rejects Pending Payment with 409,
  matching the lifecycle rule already enforced for flights. An unpaid hold
  remains held until it expires. No generic client status-update API is exposed.
- Hotel detail reads complete finished Confirmed stays and expire overdue holds.
  Hotel policy/payment-provider reads also process overdue holds.
- A repeated paid callback for the same payment is successful for Confirmed or
  Completed bookings without changing their status. A callback for a different
  payment cannot revive a terminal booking.

## Payment integration contract

FlightBookingsService and HotelBookingsService both implement Farah's existing
`BookingPaymentProvider` and register with `BookingProviderRegistry`. They import
the shared PaymentsModule; production Stripe client construction remains solely
in `modules/payments/stripe.service.ts`.

Successful PaymentIntent webhooks and direct payment verification both reach
`PaymentsService.markSucceeded`. It now creates the shared
`bookingTransitionFilter(PENDING_PAYMENT, CONFIRMED)` and passes its source-state
predicate to `BookingPaymentProvider.confirmPaidBooking`. Both providers validate
and apply it to the atomic booking write, preserving their existing inventory,
hold-deadline and policy checks. The optional argument keeps existing two-argument
provider callers compatible and protected by the same default predicate.

The scheduled flight maintenance and hotel hold-expiry workers delegate expiry
to their booking services. Both the candidate scan and the atomic expiry write
use the shared Pending Payment -> Expired filter. Only the transaction that
actually changes a pending booking releases its seats or room-nights. These
workers already guarded the atomic writes before this follow-up; the explicit
payment handoff and scheduled-worker tests make the complete contract visible.
Payment-ledger statuses remain separate from booking-lifecycle statuses.

Use the existing payment flow:

1. Create a flight hold or hotel reservation. Its status is `Pending Payment`.
2. Read and accept `/api/bookings/:type/:id/policies` and
   `/api/bookings/:type/:id/accept-policies`.
3. Pay through `POST /api/payments` with `bookingType`, `bookingId` and an
   optional Stripe PaymentMethod ID.
4. Refresh `GET /api/flight-bookings/:id` or `GET /api/hotel-bookings/:id` to
   read the canonical `status` and payment/refund result.

All prices/charges use the project's existing `PLATFORM_CURRENCY = 'USD'`
constant in `common/constants/platform-currency.ts`. `platformCurrency()` now
returns this canonical constant instead of a second environment-controlled
currency source. PaymentIntent amounts are server-calculated integer cents:
137.25 USD becomes `amount: 13725, currency: 'usd'`.

Client-supplied prices/currency/status do not select the charge or lifecycle.
FX display currencies remain a separate itinerary concern. Each booking keeps
its agreed total and accepted policies.

## Frontend handoff

Render the exact five status strings in the table. Confirmation follows backend
Stripe verification; a successful client UI alone does not confirm a booking.
Refresh the booking after payment/cancellation and when a pending hold reaches
its deadline. Offer cancellation only for eligible Confirmed bookings. Terminal
bookings must not offer payment/retry or another lifecycle action.

Existing action response shapes are preserved; booking detail GET responses
provide a consistent top-level `status` for both types. A repeated hotel
cancellation returns 409, while an already-cancelled flight may return its
existing cancelled details. Neither performs another transition/refund.

## Verification (2026-11-15)

```bash
cd backend
npm run build
npx tsc --noEmit
npm test -- --runInBand src/common/booking/booking-lifecycle.spec.ts src/modules/payments/payments.service.spec.ts
npm run test:lifecycle
npm run test:flights
```

- All 25 state-pair rule tests pass: only the four official transitions are
  allowed, including rejection of self-transitions and terminal-state exits.
- All 36 lifecycle integration cases pass for flights and multi-room hotel
  reservations against the real AppModule and disposable local MongoDB replica
  set. Stripe networking is mocked; signed callbacks use the real SDK verifier.
- Tests cover correct amount/USD through the shared Stripe provider, failed
  payment/retry, policy acceptance, forbidden pending cancellation, expiry,
  late success/refunds, completion, callback idempotency, ownership, payment/
  expiry races, and transaction rollback when inventory release fails.
- Follow-up cases exercise concurrent signed successful webhooks, the explicit
  pending-state provider argument, rejection of invalid source-state predicates,
  and the scheduled expiry entry points. Old hold deadlines cannot make these
  workers expire Confirmed, Completed or Cancelled bookings; late paid callbacks
  cannot revive Expired bookings or release/confirm inventory twice.
- All 52 existing flight regression cases pass. Build, TypeScript and targeted
  lint pass. The full unit suite has 77 passed and the same four pre-existing
  generated fixture failures in AuthController, AuthService, UsersService and
  ReportsController.

Tests create and remove only local test data. Real Stripe test-network payment
verification still needs valid test-mode credentials.
