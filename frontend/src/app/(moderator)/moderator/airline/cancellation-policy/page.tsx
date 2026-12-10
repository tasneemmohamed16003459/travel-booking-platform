'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { moderatorAirlineApi } from '@/lib/api/moderator-airline';
import { errorText } from '@/lib/errors';

type Row = { days: string; percent: string };

// FLT-09: refund tiers. "7 days before departure -> 50% refund" and so on.
export default function CancellationPolicyPage() {
  const { show } = useToast();
  const [airlineId, setAirlineId] = useState('');
  const [nonRefundable, setNonRefundable] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    moderatorAirlineApi
      .myAirline()
      .then((a) => {
        setAirlineId(a._id);
        setNonRefundable(!!a.cancellationPolicy?.nonRefundable);
        setRows(
          (a.cancellationPolicy?.tiers ?? []).map((t) => ({
            days: String(t.daysBeforeDeparture),
            percent: String(t.refundPercent),
          })),
        );
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, []);

  const update = (i: number, key: keyof Row, value: string) =>
    setRows((r) => r.map((row, idx) => (idx === i ? { ...row, [key]: value } : row)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const tiers: { daysBeforeDeparture: number; refundPercent: number }[] = [];

    if (!nonRefundable) {
      for (const r of rows) {
        const days = Number(r.days);
        const percent = Number(r.percent);
        if (r.days === '' || !Number.isInteger(days) || days < 0) {
          show('error', 'Days before departure must be a whole number, 0 or more.');
          return;
        }
        if (r.percent === '' || !Number.isFinite(percent) || percent < 0 || percent > 100) {
          show('error', 'Refund percent must be between 0 and 100.');
          return;
        }
        tiers.push({ daysBeforeDeparture: days, refundPercent: percent });
      }
      // highest number of days first
      tiers.sort((a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture);
      const dup = tiers.some((t, i) => i > 0 && t.daysBeforeDeparture === tiers[i - 1].daysBeforeDeparture);
      if (dup) {
        show('error', 'Two tiers have the same number of days. Each tier needs its own day count.');
        return;
      }
      const rising = tiers.some((t, i) => i > 0 && t.refundPercent > tiers[i - 1].refundPercent);
      if (rising) {
        show('error', 'Refund percent cannot go up as the departure gets closer.');
        return;
      }
    }

    setBusy(true);
    try {
      await moderatorAirlineApi.saveCancellationPolicy(airlineId, { nonRefundable, tiers });
      setRows(tiers.map((t) => ({ days: String(t.daysBeforeDeparture), percent: String(t.refundPercent) })));
      show('success', 'Cancellation policy saved.');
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
      <h1 className="text-2xl font-semibold text-text">Cancellation policy</h1>
      <p className="mb-5 text-text-muted">How much passengers get back when they cancel a booking.</p>
      <Card>
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          <label className="flex items-center gap-3 text-sm font-medium text-text">
            <input
              type="checkbox"
              checked={nonRefundable}
              onChange={(e) => setNonRefundable(e.target.checked)}
              className="h-4 w-4"
            />
            All tickets are non-refundable
          </label>

          {!nonRefundable && (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-text-muted">
                Each tier says: if the passenger cancels at least this many days before departure, they get this
                percentage back. Tiers are sorted from the earliest cancellation to the latest when you save.
              </p>
              {rows.length === 0 && <p className="text-sm text-text-muted">No tiers yet. Add the first one.</p>}
              {rows.map((r, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
                  <Input
                    label="Days before departure"
                    name={`days-${i}`}
                    type="number"
                    min={0}
                    value={r.days}
                    onChange={(e) => update(i, 'days', e.target.value)}
                  />
                  <Input
                    label="Refund (%)"
                    name={`percent-${i}`}
                    type="number"
                    min={0}
                    max={100}
                    value={r.percent}
                    onChange={(e) => update(i, 'percent', e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    aria-label="Remove tier"
                    onClick={() => setRows((rs) => rs.filter((_, idx) => idx !== i))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setRows((rs) => [...rs, { days: '', percent: '' }])}
                >
                  <Plus className="mr-2 h-4 w-4" /> Add tier
                </Button>
              </div>
            </div>
          )}

          <div>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving...' : 'Save cancellation policy'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
