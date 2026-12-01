import Link from 'next/link';
import { TimerOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import type { HotelBooking } from '@/types/hotel-bookings';

// Shown on the summary and payment steps when the booking can no longer be paid
export function HoldEnded({ booking, restartHref }: { booking: HotelBooking; restartHref: string }) {
  if (booking.status === 'Expired') {
    return (
      <EmptyState
        icon={TimerOff}
        title="Your 10-minute hold has expired"
        description="The rooms were released and you have not been charged. Choose your rooms again to make a new booking."
        action={<Link href={restartHref}><Button>Choose rooms again</Button></Link>}
      />
    );
  }
  return (
    <EmptyState
      title={`This booking is ${booking.status}`}
      description="It can no longer be paid. You can see it in your hotel bookings."
      action={<Link href={`/bookings/hotels/${booking._id}`}><Button variant="secondary">View booking</Button></Link>}
    />
  );
}
