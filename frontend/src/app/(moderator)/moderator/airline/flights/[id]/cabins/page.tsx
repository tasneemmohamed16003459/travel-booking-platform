'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { moderatorAirlineApi } from '@/lib/api/moderator-airline';
import { findMyFlight } from '@/lib/moderator-flight';
import { errorText } from '@/lib/errors';
import type { MyFlight } from '@/types/moderator-airline';

// If the backend uses other cabin class values, change them here
const CABIN_CLASSES = [
  { value: 'economy', label: 'Economy' },
  { value: 'premium_economy', label: 'Premium economy' },
  { value: 'business', label: 'Business' },
  { value: 'first', label: 'First' },
];

// FLT-04: add cabins and change their seats / price
export default function FlightCabinsPage() {
  const { id } = useParams<{ id: string }>();
  const { show } = useToast();
  const [flight, setFlight] = useState<MyFlight | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [edits, setEdits] = useState<Record<string, { seats: string; price: string }>>({});
  const [newCabin, setNewCabin] = useState({ cabinClass: 'economy', totalSeats: '', adultPrice: '' });
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    try {
      const f = await findMyFlight(id);
      setFlight(f);
      const map: Record<string, { seats: string; price: string }> = {};
      f?.cabins.forEach((c) => {
        map[c._id] = { seats: String(c.totalSeats), price: String(c.adultPrice) };
      });
      setEdits(map);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const startLoading = async () => {
      await Promise.resolve();
      void load();
    };
    void startLoading();
  }, [load]);

  const addCabin = async (e: React.FormEvent) => {
    e.preventDefault();
    const seats = Number(newCabin.totalSeats);
    const price = Number(newCabin.adultPrice);
    if (!Number.isInteger(seats) || seats < 1) {
      show('error', 'Seats must be a whole number of at least 1.');
      return;
    }
    if (!(price > 0)) {
      show('error', 'Price must be greater than 0.');
      return;
    }
    setBusyId('new');
    try {
      await moderatorAirlineApi.addCabin(id, {
        cabinClass: newCabin.cabinClass,
        totalSeats: seats,
        adultPrice: price,
      });
      show('success', 'Cabin added.');
      setNewCabin({ cabinClass: 'economy', totalSeats: '', adultPrice: '' });
      await load();
    } catch (err) {
      show('error', errorText(err));
    } finally {
      setBusyId('');
    }
  };

  const saveCabin = async (cabinId: string) => {
    const e = edits[cabinId];
    const seats = Number(e.seats);
    const price = Number(e.price);
    if (!Number.isInteger(seats) || seats < 1) {
      show('error', 'Seats must be a whole number of at least 1.');
      return;
    }
    if (!(price > 0)) {
      show('error', 'Price must be greater than 0.');
      return;
    }
    setBusyId(cabinId);
    try {
      await moderatorAirlineApi.updateCabin(id, cabinId, { totalSeats: seats, adultPrice: price });
      show('success', 'Cabin updated.');
      await load();
    } catch (err) {
      show('error', errorText(err));
    } finally {
      setBusyId('');
    }
  };

  if (loading) return <PageSkeleton label="Loading" />;
  if (!flight) return <p className="text-danger">{error || 'Flight not found.'}</p>;

  const locked = flight.status !== 'scheduled';

  return (
    <div className="max-w-3xl">
      <Link
        href="/moderator/airline/flights"
        className="mb-4 inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" /> Back to flights
      </Link>
      <h1 className="text-2xl font-semibold text-text">Cabins of {flight.flightNumber}</h1>
      <p className="mb-5 text-text-muted">
        {flight.originIata} → {flight.destinationIata}
      </p>

      <div className="flex flex-col gap-4">
        {flight.cabins.length === 0 && (
          <Card>
            <p className="text-text-muted">This flight has no cabins yet. Add the first one below.</p>
          </Card>
        )}
        {flight.cabins.map((c) => (
          <Card key={c._id}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold capitalize text-text">{c.cabinClass.replace('_', ' ')}</h2>
              <span className="text-sm text-text-muted">
                {c.availableSeats} of {c.totalSeats} seats available
              </span>
            </div>
            <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
              <Input
                label="Total seats"
                name={`seats-${c._id}`}
                type="number"
                min={1}
                value={edits[c._id]?.seats ?? ''}
                onChange={(e) =>
                  setEdits((m) => ({ ...m, [c._id]: { ...m[c._id], seats: e.target.value } }))
                }
                disabled={locked}
              />
              <Input
                label="Adult price"
                name={`price-${c._id}`}
                type="number"
                min={0}
                step="0.01"
                value={edits[c._id]?.price ?? ''}
                onChange={(e) =>
                  setEdits((m) => ({ ...m, [c._id]: { ...m[c._id], price: e.target.value } }))
                }
                disabled={locked}
              />
              <Button onClick={() => saveCabin(c._id)} disabled={locked || busyId === c._id}>
                {busyId === c._id ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </Card>
        ))}

        {!locked && (
          <Card>
            <h2 className="mb-3 font-semibold text-text">Add a cabin</h2>
            <form onSubmit={addCabin} className="grid gap-4 sm:grid-cols-4 sm:items-end">
              <Select
                label="Class"
                name="cabinClass"
                value={newCabin.cabinClass}
                onChange={(e) => setNewCabin((n) => ({ ...n, cabinClass: e.target.value }))}
              >
                {CABIN_CLASSES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
              <Input
                label="Total seats"
                name="newSeats"
                type="number"
                min={1}
                value={newCabin.totalSeats}
                onChange={(e) => setNewCabin((n) => ({ ...n, totalSeats: e.target.value }))}
              />
              <Input
                label="Adult price"
                name="newPrice"
                type="number"
                min={0}
                step="0.01"
                value={newCabin.adultPrice}
                onChange={(e) => setNewCabin((n) => ({ ...n, adultPrice: e.target.value }))}
              />
              <Button type="submit" disabled={busyId === 'new'}>
                {busyId === 'new' ? 'Adding...' : 'Add cabin'}
              </Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
