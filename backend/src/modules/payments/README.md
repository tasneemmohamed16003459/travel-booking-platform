# Payments module (PAY-01 to PAY-04)

Shared by hotel and flight bookings. It talks to Stripe in **test mode only** and never stores card details.

## Settings in `backend/.env`

```env
STRIPE_SECRET_KEY=sk_test_...          # any Stripe test key (sk_test_/rk_test_); live keys are refused
STRIPE_WEBHOOK_SECRET=whsec_...        # only needed for the webhook
```

`main.ts` must create the app with `{ rawBody: true }` so the webhook signature can be checked.

PAY-04 uses the canonical `PLATFORM_CURRENCY = 'USD'` constant in
`common/constants/platform-currency.ts`. Booking providers use `platformCurrency()`
to return USD, and PaymentIntent amounts are calculated from their agreed totals
in integer cents. See `docs/api/gen11-booking-lifecycle.md` at the repository root
for the shared lifecycle and payment contract.

## Payment flow

1. The booking module creates a booking in its "Pending Payment" state with a hold expiry time.
2. `GET /api/bookings/:type/:id/policies` shows the policies and the total.
3. `POST /api/bookings/:type/:id/accept-policies` with `{ "accepted": true }` stores the acceptance time (PAY-02).
   Payment is refused until this has been done.
4. `POST /api/payments` with `{ bookingType, bookingId, paymentMethodId? }`.
   - From Swagger, send a Stripe test payment method: `pm_card_visa` succeeds, `pm_card_visa_chargeDeclined` fails.
   - From the frontend, leave out `paymentMethodId` and use the returned `clientSecret` with Stripe.js.
5. The backend checks the result with Stripe, including the amount and currency, and only then calls
   `confirmPaidBooking` on the booking module. If the booking can no longer be confirmed (for example, its
   hold expired), the payment is refunded in full automatically.
6. A failed payment can be retried with `POST /api/payments/:id/retry` while the hold is still valid.

## Using it for flights (Valen)

1. Import `PaymentsModule` into your flight bookings module.
2. Make your bookings service implement `BookingPaymentProvider` from `booking-provider.registry.ts`, and register it:

   ```ts
   constructor(private readonly registry: BookingProviderRegistry, private readonly paymentsService: PaymentsService) {}

   onModuleInit() {
     this.registry.register(BookingType.FLIGHT, this);
   }
   ```

3. Store `totalPrice`, `currency: platformCurrency()`, `holdExpiresAt` and `policiesAcceptedAt` on your booking.
4. When a hold expires or an unpaid booking is cancelled, call `paymentsService.cancelOpenPayments(BookingType.FLIGHT, id)`.
5. When a paid booking is cancelled, work out the refund percentage from the airline policy (FLT-09) and call
   `paymentsService.refundBooking(BookingType.FLIGHT, id, percentage, reason)`.
   Layla's `refundPercentageFor` in `hotel/hotel-availability.util.ts` already implements the tier rule.

`modules/hotel-bookings/hotel-bookings.service.ts` is a complete example.

## Testing the webhook locally (optional)

```bash
brew install stripe/stripe-cli/stripe
stripe login
stripe listen --forward-to localhost:3000/api/payments/webhook
```

Put the `whsec_...` value it prints into `STRIPE_WEBHOOK_SECRET`. Without the webhook, payments made with a
`paymentMethodId` are still verified directly, and `GET /api/payments/:id` refreshes a pending payment from Stripe.
