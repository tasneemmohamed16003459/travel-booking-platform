import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, BedDouble } from 'lucide-react';
import { BookingSteps } from '@/components/hotel-booking/BookingSteps';
import { GuestForm } from '@/components/hotel-booking/GuestForm';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ApiError } from '@/lib/api/client';
import { plural, qs, stayDate } from '@/lib/hotelBookingFormat';
import {
  bookingRoomsAsPickable,
  loadAllAvailable,
  loadOwnHold,
  sameStay,
} from '@/lib/hotelBookingServer';
import type { HotelRoom } from '@/types/hotels';

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}

const ID_RE = /^[a-f0-9]{24}$/i;

/**
 * Step 2, HTL-16: assign adults and children to each chosen room.
 * The server re-checks that the chosen rooms are still free (dynamic SSR); the form is a
 * client component because it is interactive and validates as the guest types.
 */
export default async function GuestsPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const sp = await searchParams;
  if (!ID_RE.test(id)) notFound();
  const checkIn = sp.checkIn ?? '';
  const checkOut = sp.checkOut ?? '';
  const guests = Math.min(50, Math.max(1, Number(sp.guests) || 1));
  const ids = [...new Set((sp.rooms ?? '').split(',').filter((r) => ID_RE.test(r)))];
  const roomsHref = `/hotels/${id}/book?${qs({ checkIn, checkOut, guests, rooms: ids.join(',') })}`;

  if (ids.length === 0) redirect(roomsHref);

  let available: Awaited<ReturnType<typeof loadAllAvailable>>;
  try {
    available = await loadAllAvailable(id, checkIn, checkOut);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    if (e instanceof ApiError && e.status === 400) redirect(roomsHref);
    throw e;
  }

  const hold = await loadOwnHold(id);
  const heldHere = hold && sameStay(hold, checkIn, checkOut) ? hold : null;
  const pool: HotelRoom[] = [...available.all, ...(heldHere ? bookingRoomsAsPickable(heldHere) : [])];
  const rooms = ids.map((rid) => pool.find((r) => r._id === rid)).filter((r): r is HotelRoom => !!r);
  const missing = ids.length - rooms.length;
  const { hotelName, nights, currency } = available.info;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href={roomsHref} className="inline-flex items-center gap-2 text-sm font-medium text-primary-700 hover:text-primary-900">
        <ArrowLeft className="h-4 w-4" /> Back to rooms
      </Link>
      <BookingSteps current="Guests" />
      <div>
        <h1 className="text-2xl font-semibold">Who is staying?</h1>
        <p className="text-sm text-text-muted">
          {hotelName} · {stayDate(checkIn)} → {stayDate(checkOut)} · {plural(nights, 'night')}
        </p>
      </div>

      {missing > 0 ? (
        <EmptyState
          icon={BedDouble}
          title={missing === 1 ? 'One of your rooms was just taken' : `${missing} of your rooms were just taken`}
          description="Another guest reserved it for these dates. Please choose your rooms again."
          action={<Link href={roomsHref}><Button>Choose rooms again</Button></Link>}
        />
      ) : (
        <GuestForm
          hotelId={id}
          checkIn={checkIn}
          checkOut={checkOut}
          nights={nights}
          currency={currency}
          rooms={rooms}
          guests={guests}
          initial={heldHere?.rooms.map((r) => ({
            roomId: typeof r.roomId === 'object' ? r.roomId._id : r.roomId,
            adults: r.adults,
            childrenAges: r.childrenAges,
          }))}
        />
      )}
    </div>
  );
}
