'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { StaySummary } from '@/components/hotel-booking/StaySummary';
import { hotelBookingsApi } from '@/lib/api/hotel-bookings';
import { forgetHold } from '@/lib/hotelBookingFormat';
import type { HotelBooking } from '@/types/hotel-bookings';

const POLL_MS = 1500;
const MAX_POLLS = 20; // about 30 seconds

/**
 * HTL-17: the backend confirms the booking only after it has verified the payment with
 * Stripe, which can take a moment. Starting from the server-rendered booking, keep asking
 * GET /api/hotel-bookings/:id until it is no longer Pending Payment.
 */
export function ConfirmationView({ initial }: { initial: HotelBooking }) {
  const [booking, setBooking] = useState(initial);
  const [gaveUp, setGaveUp] = useState(false);
  const pending = booking.status === 'Pending Payment';

  useEffect(() => {
    if (!pending) {
      forgetHold();
      return;
    }
    let cancelled = false;
    let polls = 0;
    const timer = setInterval(async () => {
      polls++;
      try {
        const b = await hotelBookingsApi.get(initial._id);
        if (cancelled) return;
        setBooking(b);
        if (b.status !== 'Pending Payment') clearInterval(timer);
      } catch {
        // A network blip: keep trying until the limit
      }
      if (polls >= MAX_POLLS && !cancelled) {
        clearInterval(timer);
        setGaveUp(true);
      }
    }, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [pending, initial._id]);

  if (pending) {
    return (
      <Card className="flex flex-col items-center gap-3 py-10 text-center" role="status">
        {gaveUp ? (
          <>
            <p className="font-medium">We are still waiting for your payment to be confirmed.</p>
            <p className="text-sm text-text-muted">
              You will get a notification when it is. You can also check{' '}
              <Link className="text-primary-700 underline" href="/bookings/hotels">My hotel bookings</Link> in a minute.
            </p>
          </>
        ) : (
          <>
            <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
            <p className="font-medium">Confirming your payment…</p>
            <p className="text-sm text-text-muted">This usually takes a few seconds. Please keep this page open.</p>
          </>
        )}
      </Card>
    );
  }

  if (booking.status !== 'Confirmed' && booking.status !== 'Completed') {
    return (
      <Card className="space-y-2">
        <p>
          This booking is <strong>{booking.status}</strong>. If you were charged, the payment is refunded automatically.
        </p>
        <Link className="text-sm text-primary-700 underline" href="/bookings/hotels">Go to my hotel bookings</Link>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <CheckCircle2 className="h-9 w-9 shrink-0 text-success" />
        <div>
          <h1 className="text-2xl font-semibold">Booking confirmed</h1>
          <p className="text-sm text-text-muted">Your payment was received and your rooms are reserved. Enjoy your stay!</p>
        </div>
      </div>
      <Card className="text-center">
        <p className="text-sm text-text-muted">Booking reference</p>
        <p className="text-3xl font-bold tracking-wider">{booking.reference}</p>
        <p className="mt-1 text-xs text-text-muted">Keep this reference for check-in. We also sent you a notification.</p>
      </Card>
      <StaySummary booking={booking} paidLabel="Total paid" />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href={`/bookings/hotels/${booking._id}`}><Button size="lg" className="w-full">View booking</Button></Link>
        <Link href="/bookings/hotels"><Button size="lg" variant="secondary" className="w-full">My hotel bookings</Button></Link>
      </div>
    </div>
  );
}
