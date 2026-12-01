import Link from 'next/link';
import { BedDouble, CalendarDays, Users } from 'lucide-react';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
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
    <Card className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-text">{hotel?.name ?? 'Hotel'}</p>
          <p className="text-xs text-text-muted">Reference {b.reference}</p>
        </div>
        <StatusBadge status={b.status} />
      </div>
      <div className="grid gap-2 text-sm text-text-muted sm:grid-cols-3">
        <p className="flex items-center gap-1">
          <CalendarDays className="h-4 w-4 shrink-0" /> {stayDate(b.checkIn)} → {stayDate(b.checkOut)}
        </p>
        <p className="flex items-center gap-1 capitalize">
          <BedDouble className="h-4 w-4 shrink-0" />
          {plural(b.rooms.length, 'room')}
          {rooms.length > 0 && ` · ${rooms.map((r) => r!.type).join(', ')}`}
        </p>
        <p className="flex items-center gap-1">
          <Users className="h-4 w-4 shrink-0" /> {plural(b.guests, 'guest')} · {plural(b.nights, 'night')}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
        <p className="font-semibold">{price(b.totalPrice, b.currency)}</p>
        <div className="flex flex-wrap gap-2">
          {holdIsLive(b) && (
            <Link href={resumeHref(b)}><Button size="sm">Continue to payment</Button></Link>
          )}
          {actions}
          <Link href={`/bookings/hotels/${b._id}`}><Button size="sm" variant="secondary">View details</Button></Link>
        </div>
      </div>
    </Card>
  );
}
