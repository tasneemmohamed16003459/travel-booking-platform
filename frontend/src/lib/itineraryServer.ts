import 'server-only';
import { notFound } from 'next/navigation';
import { itinerariesApi } from '@/lib/api/itineraries';
import { serverAuth } from '@/lib/api/server';
import { orNotFound } from '@/lib/hotelBookingServer';

const OBJECT_ID = /^[a-f0-9]{24}$/i;

/**
 * Loads one of MY itineraries in a Server Component (Dynamic SSR).
 * serverAuth() reads the httpOnly cookie, so the page renders per request (never cached).
 * 404 (not mine, or does not exist: the backend hides others' itineraries) -> not-found page;
 * 401 -> login and back here. Anything else goes to error.tsx.
 */
export async function loadMyItinerary(id: string, returnTo: string) {
  if (!OBJECT_ID.test(id)) notFound();
  const auth = await serverAuth();
  return orNotFound(() => itinerariesApi.get(id, auth), returnTo);
}

// ITN-27: the bookings attached to my itinerary. null = could not be loaded, so the page can
// say so and still show the rest of the itinerary.
export async function loadLinkedBookings(id: string) {
  const auth = await serverAuth();
  return itinerariesApi.bookings(id, auth).then((res) => res.linked, () => null);
}

export async function loadMyItineraries(page: number) {
  const auth = await serverAuth();
  return orNotFound(() => itinerariesApi.listMine(page, auth), `/itineraries?page=${page}`);
}
