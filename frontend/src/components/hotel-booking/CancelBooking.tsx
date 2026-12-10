'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { hotelBookingsApi } from '@/lib/api/hotel-bookings';
import { errorText } from '@/lib/errors';
import { plural, price, refundEstimate } from '@/lib/hotelBookingFormat';
import type { HotelBooking } from '@/types/hotel-bookings';

/**
 * HTL-21 + GEN-03: cancel the whole reservation after seeing the refund.
 * The preview uses the same rule as the backend (whole days before check-in, the matching
 * tier of the policy accepted at booking, applied to the full amount paid). The backend
 * computes the final refund when the cancellation is sent, and we show its answer.
 */
export function CancelBooking({ booking }: { booking: HotelBooking }) {
  const router = useRouter();
  const { show } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(() => refundEstimate(booking));

  const openModal = () => {
    setPreview(refundEstimate(booking)); // recompute at the moment the guest asks
    setOpen(true);
  };

  async function confirm() {
    setBusy(true);
    try {
      const result = await hotelBookingsApi.cancel(booking._id);
      setOpen(false);
      show('success', result.message);
      router.refresh();
    } catch (e) {
      show('error', errorText(e));
    }
    setBusy(false);
  }

  return (
    <>
      <Button variant="danger" onClick={openModal}>Cancel booking</Button>
      <Modal
        open={open}
        danger
        title="Cancel this booking?"
        description="The whole reservation is cancelled and all its rooms are released. This cannot be undone."
        confirmLabel="Yes, cancel booking"
        cancelLabel="Keep booking"
        loading={busy}
        onConfirm={confirm}
        onCancel={() => setOpen(false)}
      >
        <dl className="space-y-2 rounded border border-border bg-surface-muted p-4 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-text-muted">Days before check-in</dt>
            <dd className="font-medium">{plural(Math.max(0, preview.daysBeforeCheckIn), 'day')}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-text-muted">Refund under the hotel policy</dt>
            <dd className="font-medium">{preview.percentage}%</dd>
          </div>
          <div className="flex justify-between gap-2 border-t border-border pt-2">
            <dt className="font-medium">You will get back</dt>
            <dd className="text-lg font-bold text-primary-700">{price(preview.amount, booking.currency)}</dd>
          </div>
        </dl>
        {preview.percentage === 0 && (
          <p className="mt-3 text-sm text-danger">You are too close to check-in for a refund under this hotel&apos;s policy.</p>
        )}
        <p className="mt-3 text-xs text-text-muted">
          Refunds go back to your card through Stripe and usually arrive within 5–10 business days.
        </p>
      </Modal>
    </>
  );
}
