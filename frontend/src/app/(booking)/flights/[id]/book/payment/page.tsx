'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { loadStripe } from '@stripe/stripe-js';
import { CardElement, Elements, useElements, useStripe } from '@stripe/react-stripe-js';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { flightBookingsApi } from '@/lib/api/flight-bookings';
import { useCountdown } from '@/hooks/useCountdown';
import { errorText } from '@/lib/errors';
import type { BookingPoliciesResponse, FlightBooking } from '@/types/flight-bookings';

const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';
const stripePromise =
  /^pk_test_/.test(stripeKey) && !stripeKey.includes('REPLACE') ? loadStripe(stripeKey) : null;

const mmss = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function PolicyList({ policies }: { policies: BookingPoliciesResponse }) {
  return (
    <Card className="space-y-4">
      <h2 className="font-medium">Policies</h2>
      {policies.policies.segments.map((s) => {
        const tiers = [...s.cancellationPolicy.tiers].sort(
          (a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture,
        );
        const b = s.baggagePolicy;
        return (
          <div key={s.flightNumber} className="space-y-2 text-sm">
            <p className="font-medium">{s.airline} · {s.flightNumber}</p>
            <p className="text-text-muted">
              Baggage: carry-on {b.carryOnPieces} piece(s) up to {b.carryOnMaxKg} kg; {b.freeCheckedPieces} free
              checked bag(s) up to {b.freeCheckedMaxKg} kg; extra bags {policies.currency} {b.extraBagFee} each.
            </p>
            {s.cancellationPolicy.nonRefundable ? (
              <p className="text-text-muted">Cancellation: this fare is non-refundable.</p>
            ) : (
              <div className="text-text-muted">
                <p>Cancellation refund (by time before departure):</p>
                <ul className="list-disc pl-5">
                  {tiers.map((t) => (
                    <li key={t.daysBeforeDeparture}>
                      {t.daysBeforeDeparture}+ days before: {t.refundPercent}% refund
                    </li>
                  ))}
                  <li>Closer than that: no refund</li>
                </ul>
              </div>
            )}
          </div>
        );
      })}
      <p className="text-xs text-text-muted">{policies.policies.cancellationRule}</p>
    </Card>
  );
}

function PayForm({
  booking, policies, flightId,
}: { booking: FlightBooking; policies: BookingPoliciesResponse; flightId: string }) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [accepted, setAccepted] = useState(policies.accepted);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pay = async () => {
    if (!stripe || !elements) return;
    setBusy(true);
    setError('');
    try {
      // PAY-02: the acceptance and its time are recorded by the backend
      if (!policies.accepted) await flightBookingsApi.acceptPolicies(booking._id);

      const attempt = await flightBookingsApi.pay(booking._id);
      const paymentId = attempt.payment._id;

      if (attempt.payment.status !== 'Succeeded' && attempt.clientSecret) {
        const card = elements.getElement(CardElement);
        if (!card) throw new Error('Card form is not ready');
        const result = await stripe.confirmCardPayment(attempt.clientSecret, {
          payment_method: { card },
        });
        if (result.error) {
          // Let the backend record the failure so the user can try another card
          await flightBookingsApi.getPayment(paymentId).catch(() => undefined);
          setError(result.error.message ?? 'The card was declined.');
          setBusy(false);
          return;
        }
      }

      // The backend checks the result with Stripe; wait until it is final
      let status = 'Pending';
      for (let i = 0; i < 10 && status === 'Pending'; i++) {
        status = (await flightBookingsApi.getPayment(paymentId)).status;
        if (status === 'Pending') await sleep(1500);
      }
      if (status === 'Succeeded') {
        router.push(`/flights/${flightId}/book/confirmation?booking=${booking._id}`);
        return;
      }
      setError(status === 'Pending' ? 'Your payment is still processing. Check My bookings in a minute.' : 'The payment did not go through. You can try again.');
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };

  return (
    <div className="space-y-6">
      <PolicyList policies={policies} />

      <Card className="space-y-3">
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1" checked={accepted} disabled={policies.accepted}
            onChange={(e) => setAccepted(e.target.checked)} />
          <span>I have read and accept the baggage and cancellation policies above.</span>
        </label>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-medium">Card details</h2>
        <div className="rounded border border-border-strong bg-surface p-3">
          <CardElement options={{ hidePostalCode: true, style: { base: { fontSize: '16px', color: '#10303B' } } }} />
        </div>
        <p className="text-xs text-text-muted">Test mode: use card 4242 4242 4242 4242, any future date, any CVC.</p>
      </Card>

      {error && <p className="text-sm text-danger">{error}</p>}
      <Button size="lg" loading={busy} disabled={!accepted || !stripe} onClick={pay}>
        Pay {booking.currency} {booking.totalPrice.toFixed(2)}
      </Button>
    </div>
  );
}

function PaymentStep() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const bookingId = useSearchParams().get('booking') ?? '';

  const [booking, setBooking] = useState<FlightBooking | null>(null);
  const [policies, setPolicies] = useState<BookingPoliciesResponse | null>(null);
  const [error, setError] = useState(bookingId ? '' : 'No booking was selected.');
  const left = useCountdown(booking?.holdExpiresAt);

  useEffect(() => {
    if (!bookingId) return;
    Promise.all([flightBookingsApi.get(bookingId), flightBookingsApi.policies(bookingId)])
      .then(([b, p]) => { setBooking(b); setPolicies(p); })
      .catch((e) => setError(errorText(e)));
  }, [bookingId]);

  const pending = booking?.status === 'Pending Payment';
  const expired = booking?.status === 'Expired' || (pending && left === 0);

  useEffect(() => {
    if (booking?.status === 'Confirmed')
      router.replace(`/flights/${id}/book/confirmation?booking=${bookingId}`);
  }, [booking?.status, router, id, bookingId]);

  useEffect(() => {
    if (!expired) return;
    const t = setTimeout(() => router.replace(`/flights/${id}/book`), 4000);
    return () => clearTimeout(t);
  }, [expired, router, id]);

  if (error) return <p className="text-danger">{error}</p>;
  if (!booking || !policies) return <PageSkeleton label="Loading your booking" />;

  if (expired) {
    return (
      <Card className="mx-auto max-w-2xl space-y-2">
        <p className="font-medium text-danger">Your 10-minute hold has expired and the seats were released.</p>
        <p className="text-sm text-text-muted">Taking you back to start again…</p>
        <Link className="text-sm text-primary-700 underline" href={`/flights/${id}/book`}>Start again now</Link>
      </Card>
    );
  }

  if (!pending) {
    return (
      <Card className="mx-auto max-w-2xl space-y-2">
        <p>This booking is <strong>{booking.status}</strong> and can no longer be paid.</p>
        <Link className="text-sm text-primary-700 underline" href="/bookings/flights">Go to my flight bookings</Link>
      </Card>
    );
  }

  const urgent = left !== null && left <= 120;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold">Payment</h1>

      <div className={`rounded border p-4 ${urgent ? 'border-danger bg-danger/10' : 'border-border bg-surface-muted'}`}>
        <p className="text-sm">
          Seats held for you · time left to pay:{' '}
          <strong className="text-lg tabular-nums">{left === null ? '--:--' : mmss(left)}</strong>
        </p>
        {urgent && <p className="mt-1 text-sm font-medium text-danger">Less than 2 minutes left. Complete your payment now or the seats will be released.</p>}
      </div>

      <Card className="flex justify-between text-sm">
        <span>Booking {booking.bookingReference}</span>
        <strong>{booking.currency} {booking.totalPrice.toFixed(2)}</strong>
      </Card>

      {stripePromise ? (
        <Elements stripe={stripePromise}>
          <PayForm booking={booking} policies={policies} flightId={id} />
        </Elements>
      ) : (
        <p className="text-danger">
          Stripe is not configured: set NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY (pk_test_...) in frontend/.env.local and restart the frontend.
        </p>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading" />}>
      <PaymentStep />
    </Suspense>
  );
}
