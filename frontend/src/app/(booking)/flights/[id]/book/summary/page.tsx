'use client';

import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useBooking } from '@/components/booking/BookingContext';
import { flightBookingsApi } from '@/lib/api/flight-bookings';
import { errorText } from '@/lib/errors';
import type { BookingSummary } from '@/types/flight-bookings';
import { formatLocal } from '@/lib/format';



function SummaryStep() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const sp = useSearchParams();
  const qs = sp.toString();
  const cabin = sp.get('cabin') ?? '';
  const { passengers } = useBooking();

  const [summary, setSummary] = useState<BookingSummary | null>(null);
  const [error, setError] = useState('');
  const [holding, setHolding] = useState(false);

  const request = useMemo(
    () => ({ segments: [{ flightId: id, cabinClass: cabin }], passengers }),
    [id, cabin, passengers],
  );

  useEffect(() => {
    // After a page refresh the form data is gone, so go back to the form
    if (!cabin || passengers.length === 0) {
      router.replace(`/flights/${id}/book/passengers?${qs}`);
      return;
    }
    flightBookingsApi.quote(request).then(setSummary).catch((e) => setError(errorText(e)));
  }, [cabin, passengers, request, router, id, qs]);

  const money = (n: number) => `${summary?.currency ?? 'USD'} ${n.toFixed(2)}`;

  const hold = async () => {
    setHolding(true);
    setError('');
    try {
      const booking = await flightBookingsApi.hold(request);
      router.push(`/flights/${id}/book/payment?booking=${booking._id}`);
    } catch (e) {
      setError(errorText(e));
      setHolding(false);
    }
  };

  const back = (
    <Link href={`/flights/${id}/book/passengers?${qs}`}>
      <Button variant="secondary">Back</Button>
    </Link>
  );

  if (!summary) {
    return error ? (
      <div className="mx-auto max-w-2xl space-y-4">
        <p className="text-danger">{error}</p>
        {back}
      </div>
    ) : (
      <p className="text-text-muted">Calculating your price…</p>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold">Review your booking</h1>

      {summary.segments.map((s) => (
        <Card key={s.flight} className="space-y-1">
          <p className="font-medium">{s.airlineName} · {s.flightNumber} · <span className="capitalize">{s.cabinClass.replace('_', ' ')}</span></p>
          <p className="text-lg">{s.origin.iataCode} → {s.destination.iataCode}</p>
          <p className="text-sm text-text-muted">
                Departs {formatLocal(s.departureTime, s.origin.timezone)} ({s.origin.timezone}) · Arrives {formatLocal(s.arrivalTime, s.destination.timezone)} ({s.destination.timezone})
          </p>
        </Card>
      ))}

      <Card className="space-y-2">
        <h2 className="font-medium">Passengers</h2>
        {summary.passengers.map((p, i) => (
          <div key={i} className="flex justify-between text-sm">
            <span>{i + 1}. {p.name} <span className="text-text-muted">({p.type})</span></span>
            <span className="text-text-muted">
              {p.extraBags > 0 ? `${p.extraBags} extra bag(s)` : 'No extra bags'}
            </span>
          </div>
        ))}
      </Card>

      <Card className="space-y-2">
        <h2 className="font-medium">Price</h2>
        {summary.segments.map((s) => (
          <div key={s.flight} className="space-y-1 text-sm">
            <div className="flex justify-between"><span>Fare ({s.origin.iataCode} → {s.destination.iataCode})</span><span>{money(s.fareTotal)}</span></div>
            <div className="flex justify-between"><span>Extra baggage</span><span>{money(s.baggageTotal)}</span></div>
          </div>
        ))}
        <div className="flex justify-between border-t border-border-subtle pt-2 font-semibold">
          <span>Total</span><span>{money(summary.totalPrice)}</span>
        </div>
      </Card>

      <p className="rounded border border-border bg-surface-muted p-3 text-sm text-text-muted">
        When you continue, your {summary.seats} seat(s) are held for <strong>10 minutes</strong>.
        You must pay within that time, or the seats are released.
      </p>

      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
        {back}
        <Button size="lg" loading={holding} onClick={hold}>Hold seats and continue to payment</Button>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading" />}>
      <SummaryStep />
    </Suspense>
  );
}