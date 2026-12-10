import Link from 'next/link';
import { ArrowLeft, CreditCard, RotateCcw, Star } from 'lucide-react';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { CancelBooking } from '@/components/hotel-booking/CancelBooking';
import { PolicyList } from '@/components/hotel-booking/PolicyList';
import { StaySummary } from '@/components/hotel-booking/StaySummary';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { hotelBookingsApi } from '@/lib/api/hotel-bookings';
import { serverAuth } from '@/lib/api/server';
import { canCancelNow, holdIsLive, price, resumeHref } from '@/lib/hotelBookingFormat';
import { loadBooking } from '@/lib/hotelBookingServer';
import { formatDate } from '@/lib/utils';
import type { HotelRefund } from '@/types/hotel-bookings';

interface PageProps {
  params: Promise<{ id: string }>;
}

const paymentTone = (s: string) =>
  s === 'Succeeded' ? 'success' : s === 'Failed' || s === 'Cancelled' ? 'danger' : s.includes('Refunded') ? 'primary' : 'warning';
const refundTone = (s: HotelRefund['status']) => (s === 'Refunded' ? 'success' : s === 'Failed' ? 'danger' : 'warning');

/**
 * HTL-20 details + PAY-01/PAY-03 payment and refund status + HTL-21 cancel.
 * Dynamic SSR with the owner's cookie (the backend answers 404 for anyone else, shown as a
 * friendly not-found page). Only the cancel button and its modal are a client component.
 */
export default async function HotelBookingDetailsPage({ params }: PageProps) {
  const { id } = await params;
  const booking = await loadBooking(id, `/bookings/hotels/${id}`);

  // The backend checks Stripe again for a refund that is still Pending (PAY-03)
  let refund = booking.refund ?? null;
  if (refund?.status === 'Pending') {
    refund = await hotelBookingsApi.getRefund(refund._id, await serverAuth()).catch(() => refund);
  }
  const payment = booking.payments?.find((p) => p.status !== 'Cancelled') ?? booking.payments?.[0];
  const canCancel = canCancelNow(booking);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/bookings/hotels" className="inline-flex items-center gap-1 text-sm text-primary-700 hover:text-primary-900">
            <ArrowLeft className="h-4 w-4" /> My hotel bookings
          </Link>
          <h1 className="mt-1 text-2xl font-semibold">Booking {booking.reference}</h1>
          <p className="text-xs text-text-muted">Booked on {formatDate(booking.createdAt)}</p>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <StaySummary booking={booking} paidLabel={booking.status === 'Pending Payment' ? 'Total to pay' : 'Total'} />

        <div className="space-y-6">
          <Card className="space-y-2 text-sm">
            <h2 className="flex items-center gap-2 font-semibold"><CreditCard className="h-4 w-4" /> Payment</h2>
            {payment ? (
              <>
                <p className="flex items-center justify-between gap-2">
                  <span className="text-text-muted">Status</span>
                  <Badge tone={paymentTone(payment.status)}>{payment.status}</Badge>
                </p>
                <p className="flex justify-between gap-2">
                  <span className="text-text-muted">Amount</span>
                  <span>{price(payment.amount, payment.currency)}</span>
                </p>
                {payment.failureReason && payment.status === 'Failed' && (
                  <p className="text-xs text-danger">{payment.failureReason}</p>
                )}
              </>
            ) : (
              <p className="text-text-muted">No payment yet.</p>
            )}
            {holdIsLive(booking) && (
              <Link href={resumeHref(booking)}><Button size="sm" className="mt-2 w-full">Continue to payment</Button></Link>
            )}
          </Card>

          {(refund || booking.status === 'Cancelled') && (
            <Card className="space-y-2 text-sm">
              <h2 className="flex items-center gap-2 font-semibold"><RotateCcw className="h-4 w-4" /> Refund</h2>
              {refund ? (
                <>
                  <p className="flex items-center justify-between gap-2">
                    <span className="text-text-muted">Status</span>
                    <Badge tone={refundTone(refund.status)}>{refund.status}</Badge>
                  </p>
                  <p className="flex justify-between gap-2">
                    <span className="text-text-muted">Amount</span>
                    <span className="font-medium">{price(refund.amount, refund.currency)} ({refund.percentage}%)</span>
                  </p>
                  {refund.reason && <p className="text-xs text-text-muted">{refund.reason}</p>}
                  {refund.status === 'Failed' && (
                    <p className="text-xs text-danger">The refund failed{refund.failureReason ? `: ${refund.failureReason}` : ''}. Please contact support.</p>
                  )}
                </>
              ) : (
                <p className="text-text-muted">
                  No refund: this booking was cancelled {booking.refundPercentage === 0 ? 'too close to check-in for a refund' : 'without a payment'}.
                </p>
              )}
            </Card>
          )}

          <PolicyList policies={booking.policySnapshot} title="Policy you accepted" />

          {/* HTL-23: reviews are only for Completed stays */}
          {booking.status === 'Completed' && (
            <Card className="space-y-3 text-sm">
              <h2 className="flex items-center gap-2 font-semibold"><Star className="h-4 w-4" /> Your review</h2>
              {booking.review ? (
                <>
                  <p className="text-accent-500" aria-label={`You rated ${booking.review.rating} out of 5`}>
                    {'★'.repeat(booking.review.rating)}{'☆'.repeat(5 - booking.review.rating)}
                  </p>
                  {booking.review.comment && <p className="text-text-muted">{booking.review.comment}</p>}
                </>
              ) : (
                <p className="text-text-muted">How was your stay? Your rating helps other travellers.</p>
              )}
              <Link href={`/bookings/hotels/${booking._id}/review`}>
                <Button size="sm" className="w-full">{booking.review ? 'Edit review' : 'Write review'}</Button>
              </Link>
            </Card>
          )}

          {canCancel && (
            <Card className="space-y-3 text-sm">
              <h2 className="font-semibold">Cancel booking</h2>
              <p className="text-text-muted">You can cancel the whole reservation before check-in. We show your refund before you confirm.</p>
              <CancelBooking booking={booking} />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
