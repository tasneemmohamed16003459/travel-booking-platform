'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { itinerariesApi } from '@/lib/api/itineraries';
import { cityLabel, formatDate, money } from '@/lib/itineraryFormat';
import { useKeyedLoad } from '@/lib/moderator-hotel';
import type { BookingSummary, LinkedBooking } from '@/types/itineraries';
import { LinkedBookingItem } from '../LinkedBookingItem';
import { useEditor } from './EditorContext';

// ITN-27: attach my Confirmed flight and hotel bookings to days. Their prices count in my
// budget; other people never see them.
export function BookingsSection() {
  const { itinerary } = useEditor();
  const [adding, setAdding] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Every edit changes updatedAt, e.g. deleting a day also removes its attached bookings
  const { data, error, loading } = useKeyedLoad(`${itinerary.updatedAt}-${attempt}`, () =>
    itinerariesApi.bookings(itinerary._id),
  );
  const hasDays = itinerary.days.length > 0;

  return (
    <section className="space-y-3" aria-labelledby="bookings-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="bookings-heading" className="text-xl font-semibold text-text">Booked flights and hotels</h2>
        {!adding && hasDays && data && !error && (
          <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Attach booking
          </Button>
        )}
      </div>
      <Card className="space-y-3">
        <p className="text-sm text-text-muted">
          Only you can see these. Their prices are added to your budget, so don&apos;t enter the same cost by hand.
        </p>
        {error ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-text">
            <p>Could not load your bookings: {error}</p>
            <Button size="sm" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
          </div>
        ) : !data ? (
          <div role="status" aria-label="Loading bookings"><Skeleton className="h-12 w-full" /></div>
        ) : (
          <>
            {!hasDays ? (
              <p className="text-sm text-text-muted">Add days first: each booking is attached to one day.</p>
            ) : data.linked.length === 0 && !adding ? (
              <p className="text-sm text-text-muted">No bookings attached yet.</p>
            ) : null}
            {data.linked.length > 0 && (
              <ul className="divide-y divide-border-subtle" aria-busy={loading}>
                {data.linked.map((b) => (
                  <LinkedBookingItem key={b._id} booking={b} days={itinerary.days} action={<RemoveButton booking={b} />} />
                ))}
              </ul>
            )}
            {adding && hasDays && <AttachForm available={data.available} onClose={() => setAdding(false)} />}
          </>
        )}
      </Card>
    </section>
  );
}

function AttachForm({ available, onClose }: { available: BookingSummary[]; onClose: () => void }) {
  const { itinerary, apply } = useEditor();
  const uid = useId();
  const [bookingId, setBookingId] = useState('');
  const [dayId, setDayId] = useState('');
  const [errors, setErrors] = useState<{ booking?: string; day?: string }>({});
  const [saving, setSaving] = useState(false);

  if (available.length === 0) {
    return (
      <div className="space-y-3 rounded border border-primary-100 bg-primary-50/40 p-3 text-sm text-text">
        <p>
          You have no other Confirmed bookings to attach. Book a{' '}
          <Link href="/flights" className="text-primary-700 underline">flight</Link> or a{' '}
          <Link href="/hotels" className="text-primary-700 underline">hotel</Link> first.
        </p>
        <Button size="sm" variant="secondary" onClick={onClose}>Close</Button>
      </div>
    );
  }

  function pickBooking(id: string) {
    setBookingId(id);
    // Suggest the day the flight leaves or the hotel stay starts
    const date = available.find((b) => b.bookingId === id)?.startDate;
    setDayId(itinerary.days.find((d) => d.date === date)?._id ?? '');
    setErrors({});
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const booking = available.find((b) => b.bookingId === bookingId);
    if (!booking || !dayId) {
      setErrors({
        booking: booking ? undefined : 'Choose a booking.',
        day: dayId ? undefined : 'Choose a day.',
      });
      return;
    }
    setSaving(true);
    const ok = await apply(
      () => itinerariesApi.linkBooking(itinerary._id, { dayId, bookingType: booking.bookingType, bookingId }),
      'Booking attached.',
    );
    setSaving(false);
    if (ok) onClose();
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-3 rounded border border-primary-100 bg-primary-50/40 p-3 sm:grid-cols-2">
      <Select
        id={`${uid}-booking`}
        label="Confirmed booking"
        value={bookingId}
        onChange={(e) => pickBooking(e.target.value)}
        error={errors.booking}
      >
        <option value="">Choose a booking</option>
        {available.map((b) => (
          <option key={b.bookingId} value={b.bookingId}>
            {b.title} · {formatDate(b.startDate, false)} · {money(b.price, b.currency)}
          </option>
        ))}
      </Select>
      <Select
        id={`${uid}-day`}
        label="Day"
        value={dayId}
        onChange={(e) => {
          setDayId(e.target.value);
          setErrors((x) => ({ ...x, day: undefined }));
        }}
        error={errors.day}
      >
        <option value="">Choose a day</option>
        {itinerary.days.map((d) => (
          <option key={d._id} value={d._id}>
            Day {d.dayNumber} · {cityLabel(d.cityId, d.cityName)} · {formatDate(d.date, false)}
          </option>
        ))}
      </Select>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" size="sm" loading={saving}>Attach</Button>
        <Button type="button" size="sm" variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
      </div>
    </form>
  );
}

function RemoveButton({ booking }: { booking: LinkedBooking }) {
  const { itinerary, apply } = useEditor();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setConfirming(true)} aria-label={`Remove ${booking.title} from itinerary`}>
        <Trash2 className="h-4 w-4 text-danger" />
      </Button>
      <Modal
        open={confirming}
        danger
        title="Remove this booking from the itinerary?"
        description={`${booking.title} will no longer show here or count in the budget. The booking itself is not cancelled.`}
        confirmLabel="Remove"
        loading={busy}
        onConfirm={async () => {
          setBusy(true);
          await apply(() => itinerariesApi.unlinkBooking(itinerary._id, booking._id), 'Booking removed from the itinerary.');
          setBusy(false);
          setConfirming(false);
        }}
        onCancel={() => !busy && setConfirming(false)}
      />
    </>
  );
}
