'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Plane, Search } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/EmptyState';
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
import type { FlightItem, FlightSearchResult } from '@/types/flights';

const initial = {
  tripType: 'one_way',
  originIata: '',
  destinationIata: '',
  departureDate: '',
  returnDate: '',
  adults: '1',
  children: '0',
  infants: '0',
  cabinClass: '',
  minPrice: '',
  maxPrice: '',
  sortBy: 'departureTime',
  sortOrder: 'asc',
};

// Pre-fill the form from the URL, e.g. the "Find flights" link on an itinerary (ITN-26):
// /flights/search?tripType=round_trip&originIata=CAI&destinationIata=FRA&departureDate=...&returnDate=...
const URL_FIELDS = ['tripType', 'originIata', 'destinationIata', 'departureDate', 'returnDate', 'adults'] as const;
function fromUrl(sp: URLSearchParams) {
  const f = { ...initial };
  for (const k of URL_FIELDS) {
    const v = sp.get(k);
    if (v) f[k] = k.endsWith('Iata') ? v.toUpperCase().slice(0, 3) : v;
  }
  return f;
}

function FlightCard({ flight }: { flight: FlightItem }) {
  const cabins = flight.cabins ?? [];
  const prices = cabins
    .map(cabinPrice)
    .filter((p): p is number => typeof p === 'number');
  const from = Math.min(...prices);

  return (
    <Card className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div className="space-y-1">
        <p className="text-sm text-text-muted">
          {flight.airline?.name ?? 'Airline'} · {flight.flightNumber}
        </p>
        <p className="text-lg font-semibold text-text">
          {localTime(flight.departureLocal)}{' '}
          {iata(flight.origin, flight.originIata)} →{' '}
          {localTime(flight.arrivalLocal)}{' '}
          {iata(flight.destination, flight.destinationIata)}
        </p>
        <p className="text-xs text-text-muted">
          {localDate(flight.departureLocal)} · {durationText(flight)} (local
          airport times)
        </p>
        <div className="flex flex-wrap gap-2 pt-1 text-xs text-text-muted">
          {cabins.map((c) => (
            <span key={c.cabinClass}>
              {cabinLabel(c.cabinClass)} {money(cabinPrice(c))}
              {c.availableSeats !== undefined &&
                ` (${c.availableSeats} left)`}
            </span>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-4">
        {prices.length > 0 && (
          <p className="text-xl font-bold text-primary-700">
            from {money(from)}
          </p>
        )}
        <Link href={`/flights/${flight._id}`}>
          <Button size="sm">View details</Button>
        </Link>
      </div>
    </Card>
  );
}

function FlightSearch() {
  const searchParams = useSearchParams();
  const [form, setForm] = useState(() => fromUrl(searchParams));
  const [result, setResult] = useState<FlightSearchResult | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k: keyof typeof initial) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function run(p: number) {
    setError('');
    if (
      !form.originIata ||
      !form.destinationIata ||
      !form.departureDate ||
      (form.tripType === 'round_trip' && !form.returnDate)
    ) {
      setError(
        'Please fill origin, destination, departure date and, for round trips, return date.',
      );
      return;
    }
    setLoading(true);
    try {
      const res = await flightsApi.search({
        ...form,
        returnDate:
          form.tripType === 'round_trip' ? form.returnDate : undefined,
        page: p,
      });
      setResult(res);
      setPage(p);
    } catch (e: unknown) {
      setResult(null);
      setError(e instanceof Error ? e.message : 'Search failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  // Search straight away when the URL already has a route and a date (runs once)
  useEffect(() => {
    if (!form.originIata || !form.destinationIata || !form.departureDate) return;
    const t = setTimeout(() => run(1), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const noOutbound = result && result.outbound.items.length === 0;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <h1 className="text-3xl font-bold text-text">Search flights</h1>

      <Card>
        <form
          className="grid grid-cols-1 gap-4 md:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(1);
          }}
        >
          <Select
            label="Trip"
            name="tripType"
            value={form.tripType}
            onChange={set('tripType')}
          >
            <option value="one_way">One way</option>
            <option value="round_trip">Round trip</option>
          </Select>
          <Input
            label="From (IATA)"
            name="originIata"
            placeholder="CAI"
            maxLength={3}
            value={form.originIata}
            onChange={set('originIata')}
          />
          <Input
            label="To (IATA)"
            name="destinationIata"
            placeholder="FRA"
            maxLength={3}
            value={form.destinationIata}
            onChange={set('destinationIata')}
          />
          <Input
            label="Departure"
            name="departureDate"
            type="date"
            value={form.departureDate}
            onChange={set('departureDate')}
          />
          {form.tripType === 'round_trip' && (
            <Input
              label="Return"
              name="returnDate"
              type="date"
              value={form.returnDate}
              onChange={set('returnDate')}
            />
          )}
          <Input
            label="Adults"
            name="adults"
            type="number"
            min={1}
            value={form.adults}
            onChange={set('adults')}
          />
          <Input
            label="Children (2-11)"
            name="children"
            type="number"
            min={0}
            value={form.children}
            onChange={set('children')}
          />
          <Input
            label="Infants (<2)"
            name="infants"
            type="number"
            min={0}
            value={form.infants}
            onChange={set('infants')}
          />
          <Select
            label="Cabin"
            name="cabinClass"
            value={form.cabinClass}
            onChange={set('cabinClass')}
          >
            <option value="">Any</option>
            <option value="economy">Economy</option>
            <option value="premium_economy">Premium economy</option>
            <option value="business">Business</option>
            <option value="first">First</option>
          </Select>
          <Input
            label="Min price"
            name="minPrice"
            type="number"
            min={0}
            value={form.minPrice}
            onChange={set('minPrice')}
          />
          <Input
            label="Max price"
            name="maxPrice"
            type="number"
            min={0}
            value={form.maxPrice}
            onChange={set('maxPrice')}
          />
          <Select
            label="Sort by"
            name="sortBy"
            value={form.sortBy}
            onChange={set('sortBy')}
          >
            <option value="departureTime">Departure time</option>
            <option value="price">Price</option>
            <option value="duration">Duration</option>
          </Select>
          <Select
            label="Order"
            name="sortOrder"
            value={form.sortOrder}
            onChange={set('sortOrder')}
          >
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </Select>
          <div className="flex items-end md:col-span-4">
            <Button type="submit" loading={loading}>
              <Search className="h-4 w-4" />
              Search
            </Button>
          </div>
        </form>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      </Card>

      {!result && !error && (
        <EmptyState
          icon={Plane}
          title="Find your flight"
          description="Enter your route and dates to see available flights."
        />
      )}

      {result && noOutbound && (
        <EmptyState
          icon={Plane}
          title="No flights found"
          description="Try different dates, cabins or price limits."
        />
      )}

      {result && !noOutbound && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-text">
            {result.inbound ? 'Outbound flights' : 'Results'} (
            {result.outbound.total})
          </h2>
          {result.outbound.items.map((f) => (
            <FlightCard key={f._id} flight={f} />
          ))}
          <Pagination
            page={page}
            totalPages={result.outbound.totalPages}
            onChange={(p) => run(p)}
          />
        </section>
      )}

      {result?.inbound && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-text">
            Return flights ({result.inbound.total})
          </h2>
          {result.inbound.items.length === 0 ? (
            <p className="text-sm text-text-muted">
              No return flights found.
            </p>
          ) : (
            result.inbound.items.map((f) => (
              <FlightCard key={f._id} flight={f} />
            ))
          )}
        </section>
      )}
    </div>
  );
}

// useSearchParams needs a Suspense boundary
export default function FlightSearchPage() {
  return (
    <Suspense fallback={null}>
      <FlightSearch />
    </Suspense>
  );
}
