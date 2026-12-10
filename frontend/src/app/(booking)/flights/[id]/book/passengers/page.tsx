'use client';

import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { flightsApi } from '@/lib/api/booking-flights';
import { useBooking } from '@/components/booking/BookingContext';
import type { FlightDetails } from '@/types/booking-flights';
import type { PassengerInput, PassengerType } from '@/types/flight-bookings';

function ageOn(dob: string, onDate: string) {
  const [y, m, d] = dob.split('-').map(Number);
  const [Y, M, D] = onDate.split('-').map(Number);
  let age = Y - y;
  if (M < m || (M === m && D < d)) age--;
  return age;
}

const ageMatches = (type: PassengerType, age: number) =>
  type === 'adult' ? age >= 12 : type === 'child' ? age >= 2 && age < 12 : age >= 0 && age < 2;

const blank = (type: PassengerType): PassengerInput => ({
  name: '', type, dateOfBirth: '', passportNumber: '', extraBags: 0, extraBagWeights: [],
});

function PassengersStep() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const sp = useSearchParams();
  const { passengers, setPassengers } = useBooking();

  const cabin = sp.get('cabin') ?? '';
  const adults = Number(sp.get('adults') ?? 1);
  const children = Number(sp.get('children') ?? 0);
  const infants = Number(sp.get('infants') ?? 0);

  const types = useMemo(
    () => [
      ...Array(adults).fill('adult'),
      ...Array(children).fill('child'),
      ...Array(infants).fill('infant'),
    ] as PassengerType[],
    [adults, children, infants],
  );

  const [flight, setFlight] = useState<FlightDetails | null>(null);
  const [loadError, setLoadError] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [forms, setForms] = useState<PassengerInput[]>(() =>
    types.map((t, i) => (passengers[i] && passengers[i].type === t ? passengers[i] : blank(t))),
  );

  useEffect(() => {
    flightsApi.get(id).then(setFlight).catch((e) => setLoadError(e.message));
  }, [id]);

  if (!cabin) {
    return (
      <p className="text-text-muted">
        Please <Link className="text-primary-700 underline" href={`/flights/${id}/book`}>choose a cabin first</Link>.
      </p>
    );
  }
  if (loadError) return <p className="text-danger">{loadError}</p>;
  if (!flight) return <PageSkeleton label="Loading" />;

  const policy = flight.airline.baggagePolicy;
  const maxBags = policy?.maxExtraBags ?? 0;
  const travelDate = flight.departureLocal.slice(0, 10);

  const patch = (i: number, p: Partial<PassengerInput>) =>
    setForms((f) => f.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const setBags = (i: number, n: number) =>
    patch(i, {
      extraBags: n,
      extraBagWeights: Array.from({ length: n }, (_, k) => forms[i].extraBagWeights[k] ?? 20),
    });

  const errorsFor = (p: PassengerInput): string[] => {
    const e: string[] = [];
    if (!p.name.trim()) e.push('Full name is required (as on the passport)');
    if (!p.dateOfBirth) e.push('Date of birth is required');
    else {
      const age = ageOn(p.dateOfBirth, travelDate);
      if (age < 0) e.push('Date of birth cannot be after the departure date');
      else if (!ageMatches(p.type, age)) e.push(`Age on the flight date does not match a ${p.type}`);
    }
    if (!p.passportNumber.trim()) e.push('Passport or ID number is required');
    if (p.extraBagWeights.some((w) => !(w > 0))) e.push('Enter a weight for every extra bag');
        const maxKg = policy?.freeCheckedMaxKg;
    if (maxKg && p.extraBagWeights.some((w) => w > maxKg)) e.push(`An extra bag can weigh at most ${maxKg} kg`);
    return e;
  };

  const submit = () => {
    setShowErrors(true);
    if (forms.some((f) => errorsFor(f).length > 0)) return;
    setPassengers(forms);
    router.push(`/flights/${id}/book/summary?${sp.toString()}`);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold">Passenger details</h1>
      <p className="text-sm text-text-muted">
        {flight.origin.iataCode} → {flight.destination.iataCode} · {flight.flightNumber} · {cabin.replace('_', ' ')}
      </p>

      {forms.map((p, i) => {
        const errs = showErrors ? errorsFor(p) : [];
        return (
          <Card key={i} className="space-y-4">
            <h2 className="font-medium capitalize">Passenger {i + 1} · {p.type}</h2>
            <Input label="Full name" value={p.name} onChange={(e) => patch(i, { name: e.target.value })} />
            <Input label="Date of birth" type="date" value={p.dateOfBirth}
              onChange={(e) => patch(i, { dateOfBirth: e.target.value })} />
            <Input label="Passport or ID number" value={p.passportNumber}
              onChange={(e) => patch(i, { passportNumber: e.target.value })} />

            {p.type !== 'infant' && maxBags > 0 && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Extra checked bags</label>
                <select
                  className="h-11 w-full rounded border border-border-strong bg-surface px-3 text-sm"
                  value={p.extraBags}
                  onChange={(e) => setBags(i, Number(e.target.value))}
                >
                  {Array.from({ length: maxBags + 1 }, (_, n) => (
                    <option key={n} value={n}>
                      {n === 0 ? 'None' : `${n} extra bag${n > 1 ? 's' : ''}`}
                    </option>
                  ))}
                </select>
                {policy && p.extraBags > 0 && (
                  <p className="text-xs text-text-muted">
                    Each extra bag costs {flight.currency} {policy.extraBagFee}. The total is shown on the next page.
                  </p>
                )}
                {p.extraBagWeights.map((w, k) => (
                  <Input key={k} label={`Bag ${k + 1} weight (kg)`} type="number" min="1" step="0.5" value={w}
                    onChange={(e) =>
                      patch(i, {
                        extraBagWeights: p.extraBagWeights.map((x, j) => (j === k ? Number(e.target.value) : x)),
                      })
                    } />
                ))}
              </div>
            )}

            {errs.length > 0 && (
              <ul className="list-disc pl-5 text-sm text-danger">
                {errs.map((m) => <li key={m}>{m}</li>)}
              </ul>
            )}
          </Card>
        );
      })}

      <div className="flex gap-3">
        <Link href={`/flights/${id}/book?${sp.toString()}`}><Button variant="secondary">Back</Button></Link>
        <Button size="lg" onClick={submit}>Continue to summary</Button>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading" />}>
      <PassengersStep />
    </Suspense>
  );
}