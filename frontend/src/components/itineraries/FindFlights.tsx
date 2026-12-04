'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { Plane } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { useReferenceData } from '@/hooks/useReferenceData';
import { formatDate, type TripEnds } from '@/lib/itineraryFormat';

/**
 * ITN-26: flights to the start of the trip, using Salma's flight search URL parameters.
 * - To: the airport of Day 1's city. From: picked here (the itinerary has no home city).
 * - Outbound = the start date; return = the last day's date (round trip back from the
 *   Day 1 airport, which is what the flight search supports). One day = one way.
 * Client Component only because of the origin picker; the link itself is a plain URL.
 */
export function flightSearchHref(p: { origin: string; destination: string; departureDate: string; returnDate?: string }) {
  const qs = new URLSearchParams({
    tripType: p.returnDate ? 'round_trip' : 'one_way',
    originIata: p.origin,
    destinationIata: p.destination,
    departureDate: p.departureDate,
  });
  if (p.returnDate) qs.set('returnDate', p.returnDate);
  return `/flights/search?${qs}`;
}

export function FindFlights({ trip }: { trip: TripEnds }) {
  const { data: ref, error } = useReferenceData();
  const uid = useId();
  const [origin, setOrigin] = useState('');
  const firstCityId = trip.firstCityId;
  if (!firstCityId) return null;

  const cityOf = (cityId: string) => ref?.cities.find((c) => c.city_id === cityId)?.name ?? cityId;
  const destination = ref?.airports.find((a) => a.city_id === firstCityId);
  const origins = (ref?.airports ?? []).filter((a) => a.city_id !== firstCityId);
  const departureDate = trip.startDate.slice(0, 10);
  const last = trip.dayCount > 1 ? trip.endDate?.slice(0, 10) : undefined;

  return (
    <Card className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-text">
        <Plane className="h-5 w-5 text-primary-500" /> Flights
      </h2>
      {error ? (
        <p className="text-sm text-danger">Airports could not be loaded. Please reload the page.</p>
      ) : ref && !destination ? (
        <p className="text-sm text-text-muted">There is no airport for {cityOf(firstCityId)} (Day 1) in our data yet.</p>
      ) : (
        <>
          <p className="text-sm text-text-muted">
            To <strong className="text-text">{destination ? `${cityOf(firstCityId)} (${destination.iata_code})` : '…'}</strong>{' '}
            on {formatDate(departureDate, false)}
            {last ? `, back on ${formatDate(last, false)}` : ' (one way)'}.
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-full sm:w-72">
              <Select id={`${uid}-origin`} name="originIata" label="Flying from" value={origin} onChange={(e) => setOrigin(e.target.value)}>
                <option value="">Choose your airport</option>
                {origins.map((a) => (
                  <option key={a.iata_code} value={a.iata_code}>
                    {cityOf(a.city_id)} · {a.iata_code} – {a.name}
                  </option>
                ))}
              </Select>
            </div>
            {origin && destination ? (
              <Link href={flightSearchHref({ origin, destination: destination.iata_code, departureDate, returnDate: last })}>
                <Button><Plane className="h-4 w-4" /> Find flights</Button>
              </Link>
            ) : (
              <Button disabled title="Choose the airport you fly from first">
                <Plane className="h-4 w-4" /> Find flights
              </Button>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
