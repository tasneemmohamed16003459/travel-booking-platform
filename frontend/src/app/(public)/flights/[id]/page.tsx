import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Luggage, Plane } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ApiError } from '@/lib/api/client';
import { flightsApi } from '@/lib/api/flights';
import {
  cabinLabel,
  cabinPrice,
  durationText,
  iata,
  localDate,
  localTime,
  money,
} from '@/lib/flightFormat';
import type { FlightItem } from '@/types/flights';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function FlightDetailsPage({ params }: PageProps) {
  const { id } = await params;

  let flight: FlightItem | null = null;
  try {
    flight = await flightsApi.get(id);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) {
      notFound();
    }
    return (
      <EmptyState
        icon={Plane}
        title="Unable to load this flight"
        description="Please check your connection and try again."
      />
    );
  }
  if (!flight) notFound();

  const bag = flight.airline?.baggagePolicy;
  const policy = flight.airline?.cancellationPolicy;
  const cabins = flight.cabins ?? [];
  const bookable = flight.status === 'scheduled';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        href="/flights/search"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary-700 hover:text-primary-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to search
      </Link>

      <Card className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm text-text-muted">
            {flight.airline?.name} · {flight.flightNumber}
          </p>
          <Badge tone="primary">{flight.status ?? 'scheduled'}</Badge>
        </div>
        <p className="text-2xl font-bold text-text">
          {iata(flight.origin, flight.originIata)} →{' '}
          {iata(flight.destination, flight.destinationIata)}
        </p>
        <p className="text-sm text-text">
          Departs {localDate(flight.departureLocal)}{' '}
          {localTime(flight.departureLocal)} · Arrives{' '}
          {localDate(flight.arrivalLocal)} {localTime(flight.arrivalLocal)}{' '}
          · {durationText(flight)}
        </p>
        <p className="text-xs text-text-muted">
          Times are shown in each airport&apos;s local time.
        </p>
      </Card>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-text">Cabins and prices</h2>
        {cabins.length === 0 ? (
          <p className="text-sm text-text-muted">
            No cabins are available for this flight.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {cabins.map((c) => (
              <Card key={c.cabinClass} className="space-y-1">
                <p className="font-semibold text-text">
                  {cabinLabel(c.cabinClass)}
                </p>
                <p className="text-2xl font-bold text-primary-700">
                  {money(cabinPrice(c))}
                </p>
                <p className="text-xs text-text-muted">
                  per adult ·{' '}
                  {c.availableSeats !== undefined
                    ? `${c.availableSeats} seats left`
                    : ''}
                </p>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="space-y-2">
          <h2 className="flex items-center gap-2 font-semibold text-text">
            <Luggage className="h-4 w-4" /> Baggage policy
          </h2>
          {bag ? (
            <ul className="space-y-1 text-sm text-text-muted">
              <li>
                Carry-on: {bag.carryOnPieces} piece(s), up to{' '}
                {bag.carryOnMaxKg} kg
              </li>
              <li>
                Checked: {bag.freeCheckedPieces} free piece(s), up to{' '}
                {bag.freeCheckedMaxKg} kg
              </li>
              <li>
                Extra bags: up to {bag.maxExtraBags}, {money(bag.extraBagFee)}{' '}
                each
              </li>
              <li>
                Overweight: {money(bag.overweightFeePerKg)} per kg
              </li>
            </ul>
          ) : (
            <p className="text-sm text-text-muted">Not specified.</p>
          )}
        </Card>

        <Card className="space-y-2">
          <h2 className="font-semibold text-text">Cancellation policy</h2>
          {policy?.nonRefundable ? (
            <p className="text-sm text-text-muted">Non-refundable.</p>
          ) : policy?.tiers?.length ? (
            <ul className="space-y-1 text-sm text-text-muted">
              {policy.tiers.map((t) => (
                <li key={t.daysBeforeDeparture}>
                  {t.daysBeforeDeparture}+ days before departure:{' '}
                  {t.refundPercent}% refund
                </li>
              ))}
              <li>Closer to departure: no refund.</li>
            </ul>
          ) : (
            <p className="text-sm text-text-muted">No refund tiers set.</p>
          )}
        </Card>
      </section>

      {bookable ? (
        <Link href={`/flights/${flight._id}/book`}>
          <Button size="lg">Book this flight</Button>
        </Link>
      ) : (
        <p className="text-sm text-danger">
          This flight is {flight.status} and cannot be booked.
        </p>
      )}
    </div>
  );
}