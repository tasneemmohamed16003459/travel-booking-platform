'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { moderatorAirlineApi } from '@/lib/api/moderator-airline';
import { errorText } from '@/lib/errors';

// FLT-03: times are typed in each airport's local time; the backend stores UTC
export default function NewFlightPage() {
  const router = useRouter();
  const { show } = useToast();
  const [form, setForm] = useState({
    flightNumber: '',
    originIata: '',
    destinationIata: '',
    departureTime: '',
    arrivalTime: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[A-Za-z0-9]{3,8}$/.test(form.flightNumber)) {
      setError('Flight number must be 3 to 8 letters or digits.');
      return;
    }
    if (!/^[A-Za-z]{3}$/.test(form.originIata) || !/^[A-Za-z]{3}$/.test(form.destinationIata)) {
      setError('Airport codes must be 3 letters, for example CAI.');
      return;
    }
    if (!form.departureTime || !form.arrivalTime) {
      setError('Please enter the departure and arrival times.');
      return;
    }
    setBusy(true);
    try {
      await moderatorAirlineApi.createFlight({
        flightNumber: form.flightNumber.trim(),
        originIata: form.originIata.trim().toUpperCase(),
        destinationIata: form.destinationIata.trim().toUpperCase(),
        departureTime: form.departureTime,
        arrivalTime: form.arrivalTime,
      });
      show('success', 'Flight created. Add its cabins next.');
      router.push('/moderator/airline/flights');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <Link
        href="/moderator/airline/flights"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary-700 hover:text-primary-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to flights
      </Link>
      <h1 className="text-2xl font-semibold text-text">New flight</h1>

      <Card>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          <Input
            label="Flight number"
            name="flightNumber"
            placeholder="MS777"
            value={form.flightNumber}
            onChange={set('flightNumber')}
          />
          <div />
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
            label="Departure (origin airport local time)"
            name="departureTime"
            type="datetime-local"
            hint="Local time at the departure airport"
            value={form.departureTime}
            onChange={set('departureTime')}
          />
          <Input
            label="Arrival (destination airport local time)"
            name="arrivalTime"
            type="datetime-local"
            hint="Local time at the arrival airport"
            value={form.arrivalTime}
            onChange={set('arrivalTime')}
          />
          {error && <p className="text-sm text-danger md:col-span-2">{error}</p>}
          <div className="md:col-span-2">
            <Button type="submit" loading={busy}>
              Create flight
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}