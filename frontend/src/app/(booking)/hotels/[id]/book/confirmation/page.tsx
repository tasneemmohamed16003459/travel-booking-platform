import { BookingSteps } from '@/components/hotel-booking/BookingSteps';
import { ConfirmationView } from '@/components/hotel-booking/ConfirmationView';
import { loadBooking } from '@/lib/hotelBookingServer';

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ booking?: string }>;
}

/**
 * Step 5, HTL-17: the first state of the booking is rendered on the server; a small client
 * component then polls until the backend has confirmed it after verifying the payment.
 */
export default async function ConfirmationPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { booking: bookingId = '' } = await searchParams;
  const booking = await loadBooking(bookingId, `/hotels/${id}/book/confirmation?booking=${bookingId}`);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <BookingSteps current="Confirmed" />
      <ConfirmationView initial={booking} />
    </div>
  );
}
