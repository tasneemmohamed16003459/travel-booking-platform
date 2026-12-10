import { redirect } from 'next/navigation';
import { AcceptPolicies } from '@/components/hotel-booking/AcceptPolicies';
import { BookingSteps } from '@/components/hotel-booking/BookingSteps';
import { HoldEnded } from '@/components/hotel-booking/HoldEnded';
import { HoldGuard } from '@/components/hotel-booking/HoldGuard';
import { PolicyList } from '@/components/hotel-booking/PolicyList';
import { StaySummary } from '@/components/hotel-booking/StaySummary';
import { hotelIdOf, stayLinks } from '@/lib/hotelBookingFormat';
import { loadBookingWithPolicies } from '@/lib/hotelBookingServer';

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ booking?: string }>;
}

/**
 * Step 3, HTL-18 + PAY-02 + PAY-04: the hold already exists (it was created by the guest
 * step's button), so this page only READS it by ?booking=<id>. Refreshing never creates a
 * second hold. Rendered on the server with the booking and policies; only the countdown
 * and the acceptance checkbox are client components.
 */
export default async function SummaryPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { booking: bookingId = '' } = await searchParams;
  const [booking, policies] = await loadBookingWithPolicies(
    bookingId,
    `/hotels/${id}/book/summary?booking=${bookingId}`,
  );

  const hotelId = hotelIdOf(booking);
  if (hotelId !== id) redirect(`/hotels/${hotelId}/book/summary?booking=${bookingId}`);
  if (booking.status === 'Confirmed' || booking.status === 'Completed') {
    redirect(`/hotels/${id}/book/confirmation?booking=${bookingId}`);
  }
  const links = stayLinks(id, booking);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <BookingSteps current="Review" />
      <div>
        <h1 className="text-2xl font-semibold">Review your booking</h1>
        <p className="text-sm text-text-muted">Reference {booking.reference} · awaiting payment</p>
      </div>

      {booking.status !== 'Pending Payment' || !booking.holdExpiresAt ? (
        <HoldEnded booking={booking} restartHref={links.restartHref} />
      ) : (
        <HoldGuard holdExpiresAt={booking.holdExpiresAt} restartHref={links.restartHref}>
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <StaySummary booking={booking} />
            <div className="space-y-6">
              <PolicyList policies={policies.policies} />
              <AcceptPolicies
                bookingId={booking._id}
                hotelId={id}
                alreadyAccepted={policies.accepted}
                guestsHref={links.guestsHref}
              />
            </div>
          </div>
        </HoldGuard>
      )}
    </div>
  );
}
