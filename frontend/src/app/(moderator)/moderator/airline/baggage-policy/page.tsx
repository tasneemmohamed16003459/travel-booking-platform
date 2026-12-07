'use client';

import { useEffect, useState } from 'react';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { moderatorAirlineApi } from '@/lib/api/moderator-airline';
import { errorText } from '@/lib/errors';
import type { BaggagePolicy } from '@/types/moderator-airline';

const FIELDS: { key: keyof BaggagePolicy; label: string; step?: string }[] = [
  { key: 'carryOnPieces', label: 'Carry-on pieces' },
  { key: 'carryOnMaxKg', label: 'Carry-on max weight (kg)', step: '0.1' },
  { key: 'freeCheckedPieces', label: 'Free checked pieces' },
  { key: 'freeCheckedMaxKg', label: 'Free checked max weight (kg)', step: '0.1' },
  { key: 'extraBagFee', label: 'Extra bag fee', step: '0.01' },
  { key: 'maxExtraBags', label: 'Max extra bags' },
  { key: 'overweightFeePerKg', label: 'Overweight fee per kg', step: '0.01' },
];

// FLT-08: the whole baggage policy is replaced on save, so every field is required
export default function BaggagePolicyPage() {
  const { show } = useToast();
  const [airlineId, setAirlineId] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    moderatorAirlineApi
      .myAirline()
      .then((a) => {
        setAirlineId(a._id);
        const v: Record<string, string> = {};
        FIELDS.forEach((f) => {
          v[f.key] = String(a.baggagePolicy?.[f.key] ?? 0);
        });
        setValues(v);
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = {} as BaggagePolicy;
    for (const f of FIELDS) {
      const n = Number(values[f.key]);
      if (values[f.key] === '' || !Number.isFinite(n) || n < 0) {
        show('error', `${f.label} must be a number, 0 or more.`);
        return;
      }
      body[f.key] = n;
    }
    setBusy(true);
    try {
      await moderatorAirlineApi.saveBaggagePolicy(airlineId, body as BaggagePolicy);
      show('success', 'Baggage policy saved.');
    } catch (err) {
      show('error', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <PageSkeleton label="Loading" />;
  if (error) return <p className="text-danger">{error}</p>;

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold text-text">Baggage policy</h1>
      <p className="mb-5 text-text-muted">What passengers of your airline may bring and what extra bags cost.</p>
      <Card>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          {FIELDS.map((f) => (
            <Input
              key={f.key}
              label={f.label}
              name={f.key}
              type="number"
              min={0}
              step={f.step ?? '1'}
              value={values[f.key] ?? ''}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
            />
          ))}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving...' : 'Save baggage policy'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
