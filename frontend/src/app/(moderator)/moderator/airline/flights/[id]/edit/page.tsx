'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { moderatorAirlineApi } from '@/lib/api/moderator-airline';
import { findMyFlight, toInputValue } from '@/lib/moderator-flight';
import { errorText } from '@/lib/errors';
import type { MyFlight } from '@/types/moderator-airline';

// FLT-05: change the departure / arrival time (airport-local time)
export default function EditFlightPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { show } = useToast();
  const [flight, setFlight] = useState<MyFlight | null>(null);
  const [loading, setLoading] = useState(true);
  const [departure, setDeparture] = useState('');
  const [arrival, setArrival] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    findMyFlight(id)
      .then((f) => {
        setFlight(f);
        if (f) {
          setDeparture(toInputValue(f.departureLocal));
          setArrival(toInputValue(f.arrivalLocal));
        }
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!departure || !arrival) {
      setError('Please enter the departure and arrival times.');
      return;
    }
    setBusy(true);
    try {
      await moderatorAirlineApi.updateFlight(id, {
        departureTime: departure,
        arrivalTime: arrival,
      });
      show('success', 'Flight updated.');
      router.push('/moderator/airline/flights');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <PageSkeleton label="Loading" />;
  if (!flight) return <p className="text-danger">{error || 'Flight not found.'}</p>;

  const locked = flight.status !== 'scheduled';

  return (
    <div className="max-w-xl">
      <Link
        href="/moderator/airline/flights"
        className="mb-4 inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" /> Back to flights
      </Link>
      <h1 className="text-2xl font-semibold text-text">Edit {flight.flightNumber}</h1>
      <p className="mb-5 text-text-muted">
        {flight.originIata} → {flight.destinationIata}. Times are in each airport&apos;s local time.
      </p>
      <Card>
        {locked && (
          <p className="mb-4 rounded bg-warning/10 p-3 text-sm text-text">
            This flight is {flight.status}, so its times can no longer be changed.
          </p>
        )}
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Input
            label={`Departure (${flight.originIata ?? 'origin'} local time)`}
            name="departureTime"
            type="datetime-local"
            value={departure}
            onChange={(e) => setDeparture(e.target.value)}
            disabled={locked}
          />
          <Input
            label={`Arrival (${flight.destinationIata ?? 'destination'} local time)`}
            name="arrivalTime"
            type="datetime-local"
            value={arrival}
            onChange={(e) => setArrival(e.target.value)}
            disabled={locked}
          />
          {error && <p className="text-sm text-danger">{error}</p>}
          <div className="flex gap-3">
            <Button type="submit" disabled={busy || locked}>
              {busy ? 'Saving...' : 'Save changes'}
            </Button>
            <Link href="/moderator/airline/flights">
              <Button type="button" variant="secondary">Cancel</Button>
            </Link>
          </div>
        </form>
      </Card>
    </div>
  );
}