import Link from 'next/link';
import { ArrowLeft, CalendarClock } from 'lucide-react';
import { ReviewForm } from '@/components/hotel-booking/ReviewForm';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { hotelOf, stayDate } from '@/lib/hotelBookingFormat';
import { loadBooking } from '@/lib/hotelBookingServer';

interface PageProps {
  params: Promise<{ id: string }>;
}

/**
 * HTL-23: write or edit the review of a Completed stay. Dynamic SSR loads the booking and
 * the guest's existing review (owner only); the star picker and text box are a client form.
 */
export default async function ReviewPage({ params }: PageProps) {
  const { id } = await params;
  const booking = await loadBooking(id, `/bookings/hotels/${id}/review`);
  const hotel = hotelOf(booking);
  const detailsHref = `/bookings/hotels/${id}`;
  const existing = booking.review ?? null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href={detailsHref} className="inline-flex items-center gap-1 text-sm text-primary-700 hover:text-primary-900">
          <ArrowLeft className="h-4 w-4" /> Back to booking {booking.reference}
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">{existing ? 'Edit your review' : 'Review your stay'}</h1>
        <p className="text-sm text-text-muted">
          {hotel?.name ?? 'Hotel'} · {stayDate(booking.checkIn)} → {stayDate(booking.checkOut)}
        </p>
      </div>

      {booking.status !== 'Completed' ? (
        <EmptyState
          icon={CalendarClock}
          title="You can review this stay after check-out"
          description={`Reviews open once a stay is Completed. This booking is ${booking.status}.`}
          action={<Link href={detailsHref}><Button variant="secondary">Back to booking</Button></Link>}
        />
      ) : (
        <ReviewForm bookingId={booking._id} existing={existing} />
      )}
    </div>
  );
}
