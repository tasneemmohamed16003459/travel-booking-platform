'use client';

import { useEffect, useState } from 'react';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { moderatorAirlineApi } from '@/lib/api/moderator-airline';
import { errorText } from '@/lib/errors';

// FLT-01: the moderator edits the name and contact email of their own airline
export default function AirlineProfilePage() {
  const { show } = useToast();
  const [airlineId, setAirlineId] = useState('');
  const [iata, setIata] = useState('');
  const [status, setStatus] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    moderatorAirlineApi
      .myAirline()
      .then((a) => {
        setAirlineId(a._id);
        setIata(a.iataCode);
        setStatus(a.status);
        setName(a.name);
        setEmail(a.contactEmail ?? '');
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      show('error', 'Please enter the airline name.');
      return;
    }
    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
      show('error', 'Please enter a valid contact email.');
      return;
    }
    setBusy(true);
    try {
      await moderatorAirlineApi.updateAirline(airlineId, {
        name: name.trim(),
        ...(email ? { contactEmail: email.trim() } : {}),
      });
      show('success', 'Airline profile saved.');
    } catch (err) {
      show('error', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <PageSkeleton label="Loading" />;
  if (error) return <p className="text-danger">{error}</p>;

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold text-text">Airline profile</h1>
      <p className="mb-5 text-text-muted">The details passengers see for your airline.</p>
      <Card>
        <div className="mb-4 flex items-center gap-3">
          <span className="text-sm text-text-muted">IATA code</span>
          <span className="font-semibold text-text">{iata}</span>
          <Badge tone={status === 'active' ? 'success' : 'neutral'}>{status}</Badge>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Input label="Airline name" name="name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input
            label="Contact email"
            name="contactEmail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <div>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving...' : 'Save profile'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}