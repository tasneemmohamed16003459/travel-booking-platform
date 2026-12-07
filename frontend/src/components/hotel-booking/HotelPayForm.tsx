'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { loadStripe } from '@stripe/stripe-js';
import { CardElement, Elements, useElements, useStripe } from '@stripe/react-stripe-js';
import { CreditCard, Lock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ApiError } from '@/lib/api/client';
import { hotelBookingsApi } from '@/lib/api/hotel-bookings';
import { errorText } from '@/lib/errors';
import { price } from '@/lib/hotelBookingFormat';

// Same Stripe setup as the flight payment page: only a test publishable key is used
const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';
const stripePromise =
  /^pk_test_/.test(stripeKey) && !stripeKey.includes('REPLACE') ? loadStripe(stripeKey) : null;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface HotelPayFormProps {
  bookingId: string;
  hotelId: string;
  amount: number;
  currency: string;
}

/**
 * PAY-01, following Valen's flight PayForm:
 * 1. POST /api/payments without a card -> the backend creates a PaymentIntent and returns its clientSecret
 * 2. Stripe.js confirms the card straight with Stripe (the card number never reaches our backend)
 * 3. Poll GET /api/payments/:id until the backend has verified the result with Stripe
 * A declined card shows Stripe's message and the guest can retry with another card while the hold lasts.
 */
function PayForm({ bookingId, hotelId, amount, currency }: HotelPayFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [failedOnce, setFailedOnce] = useState(false);
  const [cardComplete, setCardComplete] = useState(false);

  const fail = (message: string) => {
    setError(message);
    setFailedOnce(true);
    setBusy(false);
  };

  async function pay() {
    if (!stripe || !elements) return;
    setBusy(true);
    setError('');
    try {
      const attempt = await hotelBookingsApi.pay(bookingId);
      const paymentId = attempt.payment._id;

      if (attempt.payment.status !== 'Succeeded' && attempt.clientSecret) {
        const card = elements.getElement(CardElement);
        if (!card) throw new Error('The card form is not ready yet.');
        const result = await stripe.confirmCardPayment(attempt.clientSecret, { payment_method: { card } });
        if (result.error) {
          // Let the backend record the failure, then let the guest try again
          await hotelBookingsApi.getPayment(paymentId).catch(() => undefined);
          return fail(`${result.error.message ?? 'Your card was declined.'} Check the details or use another card.`);
        }
      }

      // The backend verifies the PaymentIntent with Stripe; wait until the status is final
      let status = 'Pending';
      for (let i = 0; i < 10 && status === 'Pending'; i++) {
        status = (await hotelBookingsApi.getPayment(paymentId)).status;
        if (status === 'Pending') await sleep(1500);
      }
      if (status === 'Succeeded') {
        router.push(`/hotels/${hotelId}/book/confirmation?booking=${bookingId}`);
        return;
      }
      fail(
        status === 'Pending'
          ? 'Your payment is still processing. Check My hotel bookings in a minute.'
          : 'The payment did not go through. You can try again.',
      );
    } catch (e) {
      fail(e instanceof ApiError || !(e instanceof Error) ? errorText(e) : e.message);
    }
  }

  return (
    <Card className="space-y-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <CreditCard className="h-5 w-5" /> Card details
      </h2>
      <div className="rounded border border-border-strong bg-surface p-3">
        <CardElement
          onChange={(e) => {
            setCardComplete(e.complete);
            if (e.error) setError(e.error.message);
            else if (!busy) setError('');
          }}
          options={{ hidePostalCode: true, style: { base: { fontSize: '16px', color: '#10303B' } } }}
        />
      </div>
      <p className="text-xs text-text-muted">
        Test mode: use card 4242 4242 4242 4242, any future date and any CVC.
      </p>
      {error && (
        <p className="rounded border border-danger/40 bg-danger/10 p-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <Button size="lg" className="w-full" loading={busy} disabled={!stripe || !cardComplete} onClick={pay}>
        {failedOnce ? 'Try again' : 'Pay'} {price(amount, currency)}
      </Button>
      <p className="flex items-center justify-center gap-1 text-xs text-text-muted">
        <Lock className="h-3.5 w-3.5" /> Your card details go straight to Stripe and are never stored by us.
      </p>
    </Card>
  );
}

export function HotelPayForm(props: HotelPayFormProps) {
  if (!stripePromise) {
    return (
      <Card className="text-sm text-danger">
        Payments are not available right now: the Stripe test key is not configured. Please try again later.
      </Card>
    );
  }
  return (
    <Elements stripe={stripePromise}>
      <PayForm {...props} />
    </Elements>
  );
}
