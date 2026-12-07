import Link from 'next/link';
import { BedDouble, Plane } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { formatDate, money } from '@/lib/itineraryFormat';
import type { Itinerary, LinkedBooking } from '@/types/itineraries';

// ITN-27: one attached booking. No hooks, so the detail page renders it on the server.
export function LinkedBookingItem({
  booking,
  days,
  action,
}: {
  booking: LinkedBooking;
  days: Itinerary['days'];
  action?: React.ReactNode;
}) {
  const Icon = booking.bookingType === 'flight' ? Plane : BedDouble;
  const day = days.find((d) => d._id === booking.dayId);
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
      <div className="flex min-w-0 flex-1 basis-56 gap-2">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary-700" aria-hidden />
        <div className="min-w-0 space-y-0.5">
          <p className="break-words">
            <Link
              href={`/bookings/${booking.bookingType}s/${booking.bookingId}`}
              className="font-medium text-primary-700 underline hover:text-primary-900"
            >
              {booking.title}
            </Link>
            {day && <span className="text-text-muted"> · Day {day.dayNumber}, {formatDate(day.date, false)}</span>}
          </p>
          {booking.details.map((detail) => (
            <p key={detail} className="break-words text-text-muted">{detail}</p>
          ))}
          <p className="break-words text-xs text-text-muted">Reference {booking.reference}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge tone={booking.inBudget ? 'success' : 'danger'}>
          {booking.status}{booking.inBudget ? '' : ', not in budget'}
        </Badge>
        <span className={booking.inBudget ? 'font-medium text-text' : 'text-text-muted line-through'}>
          {money(booking.price, booking.currency)}
        </span>
        {action}
      </div>
    </li>
  );
}
