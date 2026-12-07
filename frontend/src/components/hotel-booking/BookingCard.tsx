import Link from 'next/link';
import { BedDouble, CalendarDays, Users } from 'lucide-react';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { Button } from '@/components/ui/Button';
import { Ticket } from '@/components/ui/Ticket';
import { holdIsLive, hotelOf, plural, price, resumeHref, roomOf, stayDate } from '@/lib/hotelBookingFormat';
import type { HotelBooking } from '@/types/hotel-bookings';

/**
 * One reservation in My hotel bookings (HTL-20): reference, hotel, rooms, dates, guests,
 * total and status, with a link to the full details.
 */
export function BookingCard({ booking: b, actions }: { booking: HotelBooking; actions?: React.ReactNode }) {
  const hotel = hotelOf(b);
  const rooms = b.rooms.map((r) => roomOf(r)).filter(Boolean);

  return (
    <Ticket
      stub={
        <>
          <div>
            <p className="text-xs text-text-muted">Total</p>
            <p className="text-xl font-bold">{price(b.totalPrice, b.currency)}</p>
          </div>
          <div className="flex flex-wrap gap-2 @2xl:flex-col">
            {holdIsLive(b) && (
              <Link href={resumeHref(b)}><Button size="sm" className="w-full">Continue to payment</Button></Link>
            )}
            {actions}
            <Link href={`/bookings/hotels/${b._id}`}>
              <Button size="sm" variant="secondary" className="w-full">View details</Button>
            </Link>
          </div>
        </>
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words font-display text-xl font-bold text-text">{hotel?.name ?? 'Hotel'}</p>
          <p className="text-sm text-text-muted">Reference {b.reference}</p>
        </div>
        <StatusBadge status={b.status} />
      </div>
      <div className="space-y-1.5 text-sm text-text-muted">
        <p className="flex items-start gap-2 text-base font-semibold text-text">
          <CalendarDays className="mt-1 h-4 w-4 shrink-0 text-primary-500" aria-hidden />
          {/* A date never breaks in the middle on a phone */}
          <span>
            <span className="whitespace-nowrap">{stayDate(b.checkIn)} →</span>{' '}
            <span className="whitespace-nowrap">{stayDate(b.checkOut)}</span>
          </span>
        </p>
        <p className="flex items-center gap-2 capitalize">
          <BedDouble className="h-4 w-4 shrink-0 text-primary-500" aria-hidden />
          {plural(b.rooms.length, 'room')}
          {rooms.length > 0 && ` · ${rooms.map((r) => r!.type).join(', ')}`}
        </p>
        <p className="flex items-center gap-2">
          <Users className="h-4 w-4 shrink-0 text-primary-500" aria-hidden /> {plural(b.guests, 'guest')} · {plural(b.nights, 'night')}
        </p>
      </div>
    </Ticket>
  );
}
