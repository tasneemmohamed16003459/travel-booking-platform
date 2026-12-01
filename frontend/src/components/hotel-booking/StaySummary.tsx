import { BedDouble, CalendarDays, MapPin } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import {
  guestText,
  hotelOf,
  plural,
  price,
  roomOf,
  stayDate,
} from '@/lib/hotelBookingFormat';
import type { HotelBooking } from '@/types/hotel-bookings';

/**
 * Hotel, dates, rooms with their guests and the price breakdown of one booking.
 * Used by the summary, payment, confirmation and booking details pages, so they all match.
 */
export function StaySummary({ booking, paidLabel = 'Total' }: { booking: HotelBooking; paidLabel?: string }) {
  const hotel = hotelOf(booking);
  const times = booking.policySnapshot;
  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-text">{hotel?.name ?? 'Hotel'}</h2>
        {hotel?.address && (
          <p className="flex items-center gap-1 text-sm text-text-muted">
            <MapPin className="h-4 w-4 shrink-0" /> {hotel.address}
          </p>
        )}
      </div>

      <div className="grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <p className="text-text-muted">Check-in</p>
          <p className="font-medium">{stayDate(booking.checkIn)}</p>
          {times?.checkInTime && <p className="text-xs text-text-muted">from {times.checkInTime}</p>}
        </div>
        <div>
          <p className="text-text-muted">Check-out</p>
          <p className="font-medium">{stayDate(booking.checkOut)}</p>
          {times?.checkOutTime && <p className="text-xs text-text-muted">by {times.checkOutTime}</p>}
        </div>
        <div>
          <p className="text-text-muted">Length of stay</p>
          <p className="flex items-center gap-1 font-medium">
            <CalendarDays className="h-4 w-4" /> {plural(booking.nights, 'night')}
          </p>
          <p className="text-xs text-text-muted">{plural(booking.guests, 'guest')}</p>
        </div>
      </div>

      <div className="divide-y divide-border-subtle border-y border-border-subtle">
        {booking.rooms.map((r, i) => {
          const room = roomOf(r);
          return (
            <div key={room?._id ?? i} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
              <div>
                <p className="flex items-center gap-1 font-medium capitalize">
                  <BedDouble className="h-4 w-4" />
                  {room ? `${room.type} · Room ${room.roomNumber}` : `Room ${i + 1}`}
                </p>
                <p className="text-text-muted">{guestText(r.adults, r.childrenAges)}</p>
              </div>
              <p className="text-right">
                <span className="text-text-muted">
                  {price(r.pricePerNight, booking.currency)} × {plural(booking.nights, 'night')}
                </span>
                <br />
                <span className="font-medium">{price(r.pricePerNight * booking.nights, booking.currency)}</span>
              </p>
            </div>
          );
        })}
      </div>

      <div className="flex items-baseline justify-between">
        <span className="font-semibold">{paidLabel}</span>
        <span className="text-xl font-bold text-primary-700">{price(booking.totalPrice, booking.currency)}</span>
      </div>
      <p className="text-xs text-text-muted">
        All prices are in {booking.currency}, the platform currency, and were fixed when the rooms were held.
      </p>
    </Card>
  );
}
