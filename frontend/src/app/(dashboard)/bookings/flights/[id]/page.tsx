'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { saveBlob } from '@/lib/api/download';
import { flightBookingsApi } from '@/lib/api/flight-bookings';
import { formatLocal } from '@/lib/format';
import { errorText } from '@/lib/errors';
import type { CancellationPreview, FlightBooking } from '@/types/flight-bookings';

export default function BookingDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { show } = useToast();
  const [booking, setBooking] = useState<FlightBooking | null>(null);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<CancellationPreview | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => flightBookingsApi.get(id).then(setBooking).catch((e) => setError(errorText(e))),
    [id],
  );
  useEffect(() => { load(); }, [load]);

  const startCancel = async () => {
    setBusy(true);
    try {
      setPreview(await flightBookingsApi.cancellationPreview(id));
    } catch (e) {
      show('error', errorText(e));
    }
    setBusy(false);
  };

  const confirmCancel = async () => {
    setBusy(true);
    try {
      await flightBookingsApi.cancel(id);
      setPreview(null);
      await load();
      show('success', 'Your booking was cancelled.');
    } catch (e) {
      show('error', errorText(e));
    }
    setBusy(false);
  };

  const download = async () => {
    if (!booking) return;
    try {
      saveBlob(await flightBookingsApi.eTicket(id), `${booking.bookingReference}-e-ticket.pdf`);
    } catch (e) {
      show('error', errorText(e));
    }
  };

  if (error) {
    return (
      <div className="space-y-3">
        <p className="text-danger">{error}</p>
        <Link className="text-sm text-primary-700 underline" href="/bookings/flights">Back to my bookings</Link>
      </div>
    );
  }
  if (!booking) return <PageSkeleton label="Loading booking" />;

  const ticketReady = booking.status === 'Confirmed' || booking.status === 'Completed';
  const payment = booking.payments?.[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link className="text-sm text-primary-700 underline" href="/bookings/flights">← My flight bookings</Link>
          <h1 className="mt-1 text-2xl font-semibold">{booking.bookingReference}</h1>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      {booking.segments.map((s) => (
        <Card key={s.flight} className="space-y-1">
          <p className="font-medium">{s.airlineName} · {s.flightNumber} · <span className="capitalize">{s.cabinClass.replace('_', ' ')}</span></p>
          <p className="text-lg">{s.origin.iataCode} → {s.destination.iataCode}</p>
          <p className="text-sm text-text-muted">
            Departs {formatLocal(s.departureTime, s.origin.timezone)} ({s.origin.timezone}) · Arrives {formatLocal(s.arrivalTime, s.destination.timezone)} ({s.destination.timezone})
          </p>
        </Card>
      ))}

      <Card className="space-y-1 text-sm">
        <h2 className="font-medium">Passengers</h2>
        {booking.passengers.map((p, i) => (
          <p key={i}>{i + 1}. {p.name} <span className="text-text-muted">({p.type}){p.extraBags > 0 ? ` · ${p.extraBags} extra bag(s)` : ''}</span></p>
        ))}
      </Card>

      <Card className="space-y-1 text-sm">
        <h2 className="font-medium">Payment</h2>
        <p>Total: {booking.currency} {booking.totalPrice.toFixed(2)}</p>
        <p className="text-text-muted">Payment status: {payment?.status ?? 'No payment yet'}</p>
        {booking.refund && (
          <p className="text-text-muted">
            Refund: {booking.currency} {booking.refund.amount.toFixed(2)} ({booking.refund.percentage}%) · {booking.refund.status}
          </p>
        )}
      </Card>

      {preview && (
        <Card className="space-y-3 border-danger">
          <h2 className="font-medium text-danger">Cancel this booking?</h2>
          <p className="text-sm">
            You will be refunded <strong>{preview.currency} {preview.refundAmount.toFixed(2)}</strong> ({preview.refundPercentage}% of what you paid).
          </p>
          {/* FLT-26: preview.message is written for API callers ("Confirm with { confirmed: true }"), so it is not shown here */}
          <p className="text-xs text-text-muted">This cancels the entire booking, including any return flight. It cannot be undone.</p>
          <div className="flex gap-2">
            <Button variant="danger" loading={busy} onClick={confirmCancel}>Yes, cancel booking</Button>
            <Button variant="secondary" disabled={busy} onClick={() => setPreview(null)}>Keep booking</Button>
          </div>
        </Card>
      )}

      <div className="flex flex-wrap gap-3">
        {ticketReady && <Button onClick={download}>Download e-ticket</Button>}
        {ticketReady && <Link href={`/bookings/flights/${id}/e-ticket`}><Button variant="secondary">View e-ticket</Button></Link>}
        {booking.status === 'Confirmed' && !preview && (
          <Button variant="danger" loading={busy} onClick={startCancel}>Cancel booking</Button>
        )}
      </div>
    </div>
  );
}