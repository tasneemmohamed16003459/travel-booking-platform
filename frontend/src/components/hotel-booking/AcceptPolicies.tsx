'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { hotelBookingsApi } from '@/lib/api/hotel-bookings';
import { errorText } from '@/lib/errors';
import { forgetHold } from '@/lib/hotelBookingFormat';

interface AcceptPoliciesProps {
  bookingId: string;
  hotelId: string;
  alreadyAccepted: boolean;
  /** Guest step with the same rooms and dates, used by "Change guests". */
  guestsHref: string;
}

/**
 * PAY-02: payment is blocked until the guest ticks the box. Ticking alone records nothing;
 * "Continue to payment" sends the acceptance, and the backend stores its time.
 */
export function AcceptPolicies({ bookingId, hotelId, alreadyAccepted, guestsHref }: AcceptPoliciesProps) {
  const router = useRouter();
  const [accepted, setAccepted] = useState(alreadyAccepted);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmChange, setConfirmChange] = useState(false);
  const [releasing, setReleasing] = useState(false);

  async function continueToPayment() {
    setBusy(true);
    setError('');
    try {
      if (!alreadyAccepted) await hotelBookingsApi.acceptPolicies(bookingId);
      router.push(`/hotels/${hotelId}/book/payment?booking=${bookingId}`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  // Going back to change guests ends this hold first, so the rooms are free to hold again
  async function changeGuests() {
    setReleasing(true);
    try {
      await hotelBookingsApi.release(bookingId);
    } catch {
      // Already expired or released: nothing is held, so going back is still fine
    }
    forgetHold();
    router.push(guestsHref);
  }

  return (
    <Card className="space-y-4">
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 accent-primary-600"
          checked={accepted}
          disabled={alreadyAccepted || busy}
          onChange={(e) => setAccepted(e.target.checked)}
        />
        <span>
          I have read and accept the hotel&apos;s check-in/check-out times and cancellation policy above.
          {alreadyAccepted && <span className="block text-xs text-success">Accepted.</span>}
        </span>
      </label>
      {!accepted && <p className="text-xs text-text-muted">Tick the box to continue to payment.</p>}
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <Button variant="secondary" disabled={busy} onClick={() => setConfirmChange(true)}>
          Change guests
        </Button>
        <Button size="lg" loading={busy} disabled={!accepted} onClick={continueToPayment}>
          Continue to payment
        </Button>
      </div>

      <Modal
        open={confirmChange}
        title="Change guests?"
        description="Your current 10-minute hold will be released. You can hold the rooms again after changing the guests, if they are still free."
        confirmLabel="Release hold and change"
        cancelLabel="Keep my hold"
        loading={releasing}
        onConfirm={changeGuests}
        onCancel={() => setConfirmChange(false)}
      />
    </Card>
  );
}
