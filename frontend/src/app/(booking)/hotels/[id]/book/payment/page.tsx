import { redirect } from 'next/navigation';
import { BookingSteps } from '@/components/hotel-booking/BookingSteps';
import { HoldEnded } from '@/components/hotel-booking/HoldEnded';
import { HoldGuard } from '@/components/hotel-booking/HoldGuard';
import { HotelPayForm } from '@/components/hotel-booking/HotelPayForm';
import { StaySummary } from '@/components/hotel-booking/StaySummary';
import { hotelIdOf, stayLinks } from '@/lib/hotelBookingFormat';
import { loadBookingWithPolicies } from '@/lib/hotelBookingServer';

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ booking?: string }>;
}

/**
 * Step 4, PAY-01: Stripe Elements in a client component (Stripe.js only runs in the browser).
 * The server checks the booking first: policies must be accepted (PAY-02), and a booking
 * that is no longer awaiting payment is never shown a card form.
 */
export default async function PaymentPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { booking: bookingId = '' } = await searchParams;
  const [booking, policies] = await loadBookingWithPolicies(
    bookingId,
    `/hotels/${id}/book/payment?booking=${bookingId}`,
  );

  const hotelId = hotelIdOf(booking);
  if (hotelId !== id) redirect(`/hotels/${hotelId}/book/payment?booking=${bookingId}`);
  if (booking.status === 'Confirmed' || booking.status === 'Completed') {
    redirect(`/hotels/${id}/book/confirmation?booking=${bookingId}`);
  }
  const pending = booking.status === 'Pending Payment' && !!booking.holdExpiresAt;
  if (pending && !policies.accepted) redirect(`/hotels/${id}/book/summary?booking=${bookingId}`);
  const { restartHref } = stayLinks(id, booking);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <BookingSteps current="Payment" />
      <h1 className="text-2xl font-semibold">Payment</h1>

      {!pending ? (
        <HoldEnded booking={booking} restartHref={restartHref} />
      ) : (
        <HoldGuard holdExpiresAt={booking.holdExpiresAt!} restartHref={restartHref}>
          <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
            <div className="order-2 lg:order-1">
              <StaySummary booking={booking} />
            </div>
            <div className="order-1 lg:order-2">
              <HotelPayForm
                bookingId={booking._id}
                hotelId={id}
                amount={booking.totalPrice}
                currency={booking.currency}
              />
            </div>
          </div>
        </HoldGuard>
      )}
    </div>
  );
}
