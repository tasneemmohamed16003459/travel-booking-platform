'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { moderatorHotelApi } from '@/lib/api/moderator-hotel';
import { errorText } from '@/lib/errors';
import { useMyHotel } from '@/lib/moderator-hotel';
import type { HotelCancellationTier, MyHotel } from '@/types/moderator-hotel';

type Row = { days: string; percent: string };

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// Plain-language summary of the tiers, shown under the editor
function describeTiers(tiers: HotelCancellationTier[]): string[] {
  if (tiers.length === 0) return ['No refund tiers: cancelled bookings are not refunded.'];
  const lines = tiers.map((t) =>
    t.daysBeforeCheckIn === 0
      ? `Cancel on the check-in day or earlier → ${t.refundPercentage}% refund`
      : `Cancel ${t.daysBeforeCheckIn}+ day${t.daysBeforeCheckIn === 1 ? '' : 's'} before check-in → ${t.refundPercentage}% refund`,
  );
  const lowest = tiers[tiers.length - 1];
  if (lowest.daysBeforeCheckIn > 0) {
    lines.push(`Cancel later than ${lowest.daysBeforeCheckIn} day${lowest.daysBeforeCheckIn === 1 ? '' : 's'} before → no refund`);
  }
  return lines;
}

function toTiers(rows: Row[]): { tiers?: HotelCancellationTier[]; error?: string } {
  const tiers: HotelCancellationTier[] = [];
  for (const r of rows) {
    const days = Number(r.days);
    const percent = Number(r.percent);
    if (r.days === '' || !Number.isInteger(days) || days < 0) {
      return { error: 'Days before check-in must be a whole number, 0 or more.' };
    }
    if (r.percent === '' || !Number.isFinite(percent) || percent < 0 || percent > 100) {
      return { error: 'Refund must be between 0 and 100%.' };
    }
    tiers.push({ daysBeforeCheckIn: days, refundPercentage: percent });
  }
  tiers.sort((a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn);
  if (tiers.some((t, i) => i > 0 && t.daysBeforeCheckIn === tiers[i - 1].daysBeforeCheckIn)) {
    return { error: 'Two tiers have the same number of days. Each tier needs its own day count.' };
  }
  if (tiers.some((t, i) => i > 0 && t.refundPercentage > tiers[i - 1].refundPercentage)) {
    return { error: 'The refund cannot go up as check-in gets closer.' };
  }
  return { tiers };
}

// HTL-09 check-in / check-out times, HTL-10 cancellation refund tiers
export default function HotelPoliciesPage() {
  const { hotel, setHotel, loading, error } = useMyHotel();
  if (loading) return <PageSkeleton label="Loading" />;
  if (error || !hotel) return <Card className="text-sm text-danger">{error || 'Hotel not found'}</Card>;
  return <PoliciesForm hotel={hotel} onSaved={setHotel} />;
}

function PoliciesForm({ hotel, onSaved }: { hotel: MyHotel; onSaved: (hotel: MyHotel) => void }) {
  const { show } = useToast();
  const [checkIn, setCheckIn] = useState(hotel.checkInTime || '14:00');
  const [checkOut, setCheckOut] = useState(hotel.checkOutTime || '12:00');
  const [rows, setRows] = useState<Row[]>(() =>
    (hotel.cancellationPolicy ?? [])
      .slice()
      .sort((a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn)
      .map((t) => ({ days: String(t.daysBeforeCheckIn), percent: String(t.refundPercentage) })),
  );
  const [busy, setBusy] = useState(false);

  const update = (i: number, key: keyof Row, value: string) =>
    setRows((r) => r.map((row, idx) => (idx === i ? { ...row, [key]: value } : row)));

  const preview = toTiers(rows);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!TIME.test(checkIn) || !TIME.test(checkOut)) {
      show('error', 'Times must be in 24-hour HH:mm format.');
      return;
    }
    if (preview.error || !preview.tiers) {
      show('error', preview.error ?? 'Please check the tiers.');
      return;
    }
    setBusy(true);
    try {
      const saved = await moderatorHotelApi.savePolicies(hotel._id, {
        checkInTime: checkIn,
        checkOutTime: checkOut,
        cancellationPolicy: preview.tiers,
      });
      onSaved({ ...hotel, ...saved });
      show('success', 'Policies saved. New bookings will use them; existing bookings keep the policy they accepted.');
    } catch (err) {
      show('error', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold text-text">Policies</h1>
      <p className="mb-5 text-text-muted">Guests accept these when they book.</p>
      <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <Card>
          <h2 className="mb-3 text-lg font-semibold text-text">Check-in and check-out</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Check-in from"
              name="checkInTime"
              type="time"
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              hint="Hotel local time"
            />
            <Input
              label="Check-out by"
              name="checkOutTime"
              type="time"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              hint="Hotel local time"
            />
          </div>
        </Card>

        <Card>
          <h2 className="mb-1 text-lg font-semibold text-text">Cancellation refunds</h2>
          <p className="mb-4 text-sm text-text-muted">
            Each tier says: if the guest cancels at least this many days before check-in, they get this percentage back.
            Tiers are sorted from the earliest cancellation to the latest when you save.
          </p>
          <div className="flex flex-col gap-3">
            {rows.length === 0 && <p className="text-sm text-text-muted">No tiers yet. Add the first one.</p>}
            {rows.map((r, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
                <Input
                  label="Days before check-in"
                  name={`days-${i}`}
                  type="number"
                  min={0}
                  step={1}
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
                  aria-label={`Remove tier ${i + 1}`}
                  onClick={() => setRows((rs) => rs.filter((_, idx) => idx !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <div>
              <Button type="button" variant="secondary" onClick={() => setRows((rs) => [...rs, { days: '', percent: '' }])}>
                <Plus className="h-4 w-4" /> Add tier
              </Button>
            </div>
          </div>

          <div className="mt-5 rounded bg-surface-muted p-3 text-sm">
            <p className="mb-1 font-medium text-text">What guests will see</p>
            {preview.error ? (
              <p className="text-danger">{preview.error}</p>
            ) : (
              <ul className="list-inside list-disc text-text-muted">
                {describeTiers(preview.tiers ?? []).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <div>
          <Button type="submit" loading={busy}>
            {busy ? 'Saving...' : 'Save policies'}
          </Button>
        </div>
      </form>
    </div>
  );
}
