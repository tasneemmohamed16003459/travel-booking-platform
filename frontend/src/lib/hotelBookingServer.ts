import 'server-only';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { ApiError } from '@/lib/api/client';
import { hotelBookingsApi } from '@/lib/api/hotel-bookings';
import { serverAuth } from '@/lib/api/server';
import { HOLD_COOKIE, parseHoldCookie } from '@/lib/hotelBookingFormat';
import type { HotelBooking } from '@/types/hotel-bookings';

const OBJECT_ID = /^[a-f0-9]{24}$/i;

/**
 * Runs a backend call for a Server Component.
 * - 404 / 400 (not ours, or a bad id): the friendly not-found page. The backend answers 404
 *   for other users' bookings so ids cannot be probed (owner-only access).
 * - 401 (session expired): back to login, then return here (ACC-10).
 * Anything else bubbles up to error.tsx, which offers a retry (GEN-16).
 */
export async function orNotFound<T>(call: () => Promise<T>, returnTo: string): Promise<T> {
  try {
    return await call();
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) notFound();
    if (e instanceof ApiError && e.status === 401) {
      redirect(`/login?next=${encodeURIComponent(returnTo)}`);
    }
    throw e;
  }
}

export async function loadBooking(id: string, returnTo: string) {
  if (!OBJECT_ID.test(id)) notFound();
  const auth = await serverAuth();
  return orNotFound(() => hotelBookingsApi.get(id, auth), returnTo);
}

export async function loadBookingWithPolicies(id: string, returnTo: string) {
  if (!OBJECT_ID.test(id)) notFound();
  const auth = await serverAuth();
  return orNotFound(
    () => Promise.all([hotelBookingsApi.get(id, auth), hotelBookingsApi.policies(id, auth)]),
    returnTo,
  );
}

/**
 * Every room that can be booked for the stay (HTL-15), walking the paginated endpoint.
 * Used to price selections that sit on another page and to re-check the chosen rooms.
 */
export async function loadAllAvailable(hotelId: string, checkIn: string, checkOut: string, guests?: number) {
  const first = await hotelBookingsApi.availableRooms(hotelId, { checkIn, checkOut, guests, page: 1, limit: 10 });
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.rooms.totalPages - 1) }, (_, i) =>
      hotelBookingsApi.availableRooms(hotelId, { checkIn, checkOut, page: i + 2, limit: 10 }),
    ),
  );
  return { info: first, all: [first, ...rest].flatMap((r) => r.rooms.items) };
}

export function bookingRoomsAsPickable(b: HotelBooking) {
  return b.rooms.flatMap((r) =>
    typeof r.roomId === 'object'
      ? [{ ...r.roomId, pricePerNight: r.pricePerNight, heldByYou: true as const }]
      : [],
  );
}

export const sameStay = (b: HotelBooking, checkIn: string, checkOut: string) =>
  b.checkIn.slice(0, 10) === checkIn && b.checkOut.slice(0, 10) === checkOut;

/**
 * The guest's own unpaid hold at this hotel, if the flow left one behind (they went back
 * from the summary). Its rooms are still reserved for them, so the room and guest steps
 * show them as selectable, and the next Continue releases it before holding again.
 */
export async function loadOwnHold(hotelId: string): Promise<HotelBooking | null> {
  const hold = parseHoldCookie((await cookies()).get(HOLD_COOKIE)?.value);
  if (!hold || hold.hotelId !== hotelId || !OBJECT_ID.test(hold.bookingId)) return null;
  try {
    const b = await hotelBookingsApi.get(hold.bookingId, await serverAuth());
    const live =
      b.status === 'Pending Payment' &&
      !!b.holdExpiresAt &&
      new Date(b.holdExpiresAt).getTime() > Date.now();
    return live ? b : null;
  } catch {
    return null;
  }
}
