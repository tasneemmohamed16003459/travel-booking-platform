'use server';

import { cookies } from 'next/headers';
import { updateTag } from 'next/cache';
import { OBJECT_ID, publicItineraryTag } from '@/lib/publicItineraryData';

/**
 * ITN-20 / ITN-21: expire the cached (ISR) public page of one itinerary.
 * Called by the editor after a successful change to an itinerary that is, or just stopped
 * being, public, and after a delete. updateTag (Server Actions only) makes the next visit
 * wait for fresh data, so the owner never sees their old version, and a private or
 * deleted itinerary disappears from the public page straight away.
 * It only expires a cache entry: the data still comes from the backend, which decides
 * what is public. A logged-in cookie is required so anonymous callers can't spam it.
 */
export async function expirePublicItinerary(id: string): Promise<void> {
  if (!OBJECT_ID.test(id)) return;
  if (!(await cookies()).get('access_token')) return;
  updateTag(publicItineraryTag(id));
}
