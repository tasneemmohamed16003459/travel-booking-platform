'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { flightsApi } from '@/lib/api/booking-flights';
import type { FlightDetails } from '@/types/booking-flights';

const fmt = (iso: string) => iso.slice(0, 16).replace('T', ' ');
const label = (c: string) => c.replace('_', ' ');

function CabinStep() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const sp = useSearchParams();

  const [flight, setFlight] = useState<FlightDetails | null>(null);
  const [error, setError] = useState('');
  const [cabin, setCabin] = useState(sp.get('cabin') ?? '');
  const [adults, setAdults] = useState(Number(sp.get('adults') ?? 1));
  const [children, setChildren] = useState(Number(sp.get('children') ?? 0));
  const [infants, setInfants] = useState(Number(sp.get('infants') ?? 0));

  useEffect(() => {
    flightsApi.get(id).then(setFlight).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="text-danger">{error}</p>;
  if (!flight) return <PageSkeleton label="Loading flight" />;

  const seatsNeeded = adults + children;
  const problem =
    adults < 1 ? 'At least one adult is required'
    : infants > adults ? 'There can be at most one infant per adult'
    : seatsNeeded + infants > 9 ? 'A booking can have at most 9 travellers'
    : !cabin ? 'Choose a cabin'
    : '';

  const next = () => {
    const q = new URLSearchParams({
      cabin, adults: String(adults), children: String(children), infants: String(infants),
    });
    router.push(`/flights/${id}/book/passengers?${q}`);
  };

  const counter = (name: string, value: number, set: (n: number) => void, min = 0) => (
    <div className="flex items-center justify-between">
      <span className="text-sm">{name}</span>
      <div className="flex items-center gap-3">
        <Button size="sm" variant="secondary" onClick={() => set(Math.max(min, value - 1))}>−</Button>
        <span className="w-6 text-center">{value}</span>
        <Button size="sm" variant="secondary" onClick={() => set(Math.min(9, value + 1))}>+</Button>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold">Book your flight</h1>

      <Card>
        <p className="font-medium">{flight.airline.name} · {flight.flightNumber}</p>
        <p className="text-lg">{flight.origin.iataCode} → {flight.destination.iataCode}</p>
        <p className="text-sm text-text-muted">
          Departs {fmt(flight.departureLocal)} ({flight.origin.timezone}) · Arrives {fmt(flight.arrivalLocal)} ({flight.destination.timezone}) · {Math.floor(flight.durationMinutes / 60)}h {flight.durationMinutes % 60}m
        </p>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-medium">Travellers</h2>
        {counter('Adults (12+)', adults, setAdults, 1)}
        {counter('Children (2–11)', children, setChildren)}
        {counter('Infants (under 2)', infants, setInfants)}
      </Card>

      <div className="space-y-3">
        <h2 className="font-medium">Cabin</h2>
        {flight.cabins.length === 0 && <p className="text-text-muted">No cabins are available on this flight.</p>}
        {flight.cabins.map((c) => {
          const full = c.availableSeats < seatsNeeded;
          return (
            <label key={c._id} className={`block ${full ? 'opacity-50' : 'cursor-pointer'}`}>
              <Card className={cabin === c.cabinClass ? 'border-primary-500' : ''}>
                <div className="flex items-center gap-3">
                  <input type="radio" name="cabin" disabled={full} checked={cabin === c.cabinClass}
                    onChange={() => setCabin(c.cabinClass)} />
                  <div className="flex-1">
                    <p className="font-medium capitalize">{label(c.cabinClass)}</p>
                    <p className="text-xs text-text-muted">
                      {c.availableSeats} seats left · {c.baggageAllowance.bags} free bag(s) up to {c.baggageAllowance.maxWeightKg} kg
                    </p>
                  </div>
                  <p className="font-semibold">{flight.currency} {c.adultPrice}</p>
                </div>
                {full && <p className="mt-1 text-xs text-danger">Not enough seats for your group</p>}
              </Card>
            </label>
          );
        })}
      </div>

      {problem && <p className="text-sm text-danger">{problem}</p>}
      <Button size="lg" disabled={!!problem} onClick={next}>Continue to passengers</Button>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading" />}>
      <CabinStep />
    </Suspense>
  );
}