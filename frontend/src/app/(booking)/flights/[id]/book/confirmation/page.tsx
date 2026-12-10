'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { saveBlob } from '@/lib/api/download';
import { flightBookingsApi } from '@/lib/api/flight-bookings';
import { formatLocal } from '@/lib/format';
import { errorText } from '@/lib/errors';
import type { FlightBooking } from '@/types/flight-bookings';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function ConfirmationStep() {
  const bookingId = useSearchParams().get('booking') ?? '';
  const [booking, setBooking] = useState<FlightBooking | null>(null);
  const [error, setError] = useState(bookingId ? '' : 'No booking was selected.');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!bookingId) return;
    let cancelled = false;
    (async () => {
      try {
        // Confirmation can lag the payment by a moment, so check a few times
        for (let i = 0; i < 6; i++) {
          const b = await flightBookingsApi.get(bookingId);
          if (cancelled) return;
          setBooking(b);
          if (b.status !== 'Pending Payment') return;
          await sleep(1500);
        }
      } catch (e) {
        if (!cancelled) setError(errorText(e));
      }
    })();
    return () => { cancelled = true; };
  }, [bookingId]);

  const download = async () => {
    if (!booking) return;
    setDownloading(true);
    setError('');
    try {
      saveBlob(await flightBookingsApi.eTicket(booking._id), `${booking.bookingReference}-e-ticket.pdf`);
    } catch (e) {
      setError(errorText(e));
    }
    setDownloading(false);
  };

  if (error && !booking) return <p className="text-danger">{error}</p>;
  if (!booking) return <PageSkeleton label="Loading your booking" />;

  if (booking.status === 'Pending Payment') {
    return <p className="text-text-muted">We are still waiting for your payment to be confirmed. Please check <Link className="underline" href="/bookings/flights">My flight bookings</Link> in a minute.</p>;
  }

  if (booking.status !== 'Confirmed') {
    return (
      <Card className="mx-auto max-w-2xl space-y-2">
        <p>This booking is <strong>{booking.status}</strong>. If you were charged, the payment is refunded automatically.</p>
        <Link className="text-sm text-primary-700 underline" href="/bookings/flights">Go to my flight bookings</Link>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <CheckCircle2 className="h-8 w-8 text-success" />
        <div>
          <h1 className="text-2xl font-semibold">Booking confirmed</h1>
          <p className="text-sm text-text-muted">Your payment was received. Have a great trip!</p>
        </div>
      </div>

      <Card className="text-center">
        <p className="text-sm text-text-muted">Booking reference</p>
        <p className="text-3xl font-bold tracking-wider">{booking.bookingReference}</p>
      </Card>

      {booking.segments.map((s) => (
        <Card key={s.flight} className="space-y-1">
          <p className="font-medium">{s.airlineName} · {s.flightNumber} · <span className="capitalize">{s.cabinClass.replace('_', ' ')}</span></p>
          <p className="text-lg">{s.origin.iataCode} → {s.destination.iataCode}</p>
          <p className="text-sm text-text-muted">
            Departs {formatLocal(s.departureTime, s.origin.timezone)} ({s.origin.timezone}) · Arrives {formatLocal(s.arrivalTime, s.destination.timezone)} ({s.destination.timezone})
          </p>
        </Card>
      ))}

      <Card className="space-y-2 text-sm">
        <h2 className="font-medium">Passengers</h2>
        {booking.passengers.map((p, i) => (
          <p key={i}>{i + 1}. {p.name} <span className="text-text-muted">({p.type})</span></p>
        ))}
        <p className="border-t border-border-subtle pt-2 font-semibold">
          Total paid: {booking.currency} {booking.totalPrice.toFixed(2)}
        </p>
      </Card>

      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <Button size="lg" loading={downloading} onClick={download}>Download e-ticket (PDF)</Button>
        <Link href={`/bookings/flights/${booking._id}/e-ticket`}><Button size="lg" variant="secondary">View e-ticket</Button></Link>
        <Link href="/bookings/flights"><Button size="lg" variant="ghost">My flight bookings</Button></Link>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading" />}>
      <ConfirmationStep />
    </Suspense>
  );
}
