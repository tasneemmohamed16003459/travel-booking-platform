import Link from 'next/link';
import { ArrowLeft, BedDouble, CalendarX2, TimerOff } from 'lucide-react';
import { BookingSteps } from '@/components/hotel-booking/BookingSteps';
import { RoomPicker, type PickableRoom } from '@/components/hotel-booking/RoomPicker';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { ApiError } from '@/lib/api/client';
import { hotelBookingsApi } from '@/lib/api/hotel-bookings';
import { plural, qs, stayDate } from '@/lib/hotelBookingFormat';
import { notFound } from 'next/navigation';
import {
  bookingRoomsAsPickable,
  loadAllAvailable,
  loadOwnHold,
  sameStay,
} from '@/lib/hotelBookingServer';

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[a-f0-9]{24}$/i;

/**
 * Step 1, HTL-15: rooms free for the whole stay, prefilled from the hotel details page
 * (?checkIn&checkOut&guests&rooms). `rooms` is the room ids Layla's selector picked,
 * or just a count. Dynamic server rendering: the list depends on dates and live availability.
 */
export default async function ChooseRoomsPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const sp = await searchParams;
  if (!ID_RE.test(id)) notFound();
  const checkIn = sp.checkIn ?? '';
  const checkOut = sp.checkOut ?? '';
  const guests = Math.min(50, Math.max(1, Number(sp.guests) || 1));
  const page = Math.max(1, Number(sp.page) || 1);
  const preselected = (sp.rooms ?? '').split(',').filter((r) => ID_RE.test(r));
  const hotelHref = `/hotels/${id}?${qs({ checkIn, checkOut, guests })}`;

  if (!DATE_RE.test(checkIn) || !DATE_RE.test(checkOut)) {
    return (
      <EmptyState
        icon={CalendarX2}
        title="Choose your dates first"
        description="Pick check-in and check-out dates on the hotel page to see which rooms are free."
        action={<Link href={hotelHref}><Button>Back to the hotel</Button></Link>}
      />
    );
  }

  let data: Awaited<ReturnType<typeof hotelBookingsApi.availableRooms>>;
  let all: PickableRoom[];
  try {
    const [current, everything] = await Promise.all([
      hotelBookingsApi.availableRooms(id, { checkIn, checkOut, guests, page, limit: 10 }),
      loadAllAvailable(id, checkIn, checkOut),
    ]);
    data = current;
    all = everything.all;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    // Dates in the past, check-out before check-in, too long a stay: explain and go back
    if (e instanceof ApiError && e.status === 400) {
      return (
        <EmptyState
          icon={CalendarX2}
          title="These dates cannot be booked"
          description={e.message}
          action={<Link href={hotelHref}><Button>Change dates</Button></Link>}
        />
      );
    }
    throw e;
  }

  // Rooms the guest is still holding from a moment ago are theirs to pick again
  const hold = await loadOwnHold(id);
  const held = hold && sameStay(hold, checkIn, checkOut) ? bookingRoomsAsPickable(hold) : [];
  const allRooms: Record<string, PickableRoom> = Object.fromEntries(
    [...all, ...held].map((r) => [r._id, r]),
  );
  const pageRooms: PickableRoom[] = [
    ...(page === 1 ? held.filter((h) => !data.rooms.items.some((r) => r._id === h._id)) : []),
    ...data.rooms.items,
  ];
  const lost = preselected.filter((r) => !allRooms[r]).length;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href={hotelHref} className="inline-flex items-center gap-2 text-sm font-medium text-primary-700 hover:text-primary-900">
        <ArrowLeft className="h-4 w-4" /> Back to {data.hotelName}
      </Link>
      <BookingSteps current="Rooms" />
      <div>
        <h1 className="text-2xl font-semibold">Choose your rooms</h1>
        <p className="text-sm text-text-muted">
          {data.hotelName} · {stayDate(checkIn)} → {stayDate(checkOut)} · {plural(data.nights, 'night')} · {plural(guests, 'guest')}{' '}
          · <Link className="text-primary-700 underline" href={hotelHref}>change dates</Link>
        </p>
      </div>

      {sp.expired === '1' && (
        <p className="flex items-center gap-2 rounded border border-danger/40 bg-danger/10 p-3 text-sm text-danger" role="alert">
          <TimerOff className="h-4 w-4 shrink-0" />
          Your 10-minute hold expired before payment, so the rooms were released and you were not charged. Choose your rooms again.
        </p>
      )}
      {lost > 0 && (
        <p className="rounded border border-warning/40 bg-warning/10 p-3 text-sm" role="status">
          {lost === 1 ? 'One room you picked is' : `${lost} rooms you picked are`} no longer available for these dates.
        </p>
      )}

      {pageRooms.length === 0 ? (
        <EmptyState
          icon={BedDouble}
          title="No rooms available"
          description="This hotel is fully booked for these dates. Try other dates."
          action={<Link href={hotelHref}><Button>Change dates</Button></Link>}
        />
      ) : (
        <RoomPicker
          hotelId={id}
          checkIn={checkIn}
          checkOut={checkOut}
          guests={guests}
          nights={data.nights}
          currency={data.currency}
          rooms={pageRooms}
          allRooms={allRooms}
          initialSelected={preselected}
          page={data.rooms.page}
          totalPages={data.rooms.totalPages}
        />
      )}
    </div>
  );
}
