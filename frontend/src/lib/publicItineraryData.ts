import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { ApiError } from '@/lib/api/client';
import { itinerariesApi } from '@/lib/api/itineraries';
import type { PublicItinerary, ReferenceData } from '@/types/itineraries';

export const OBJECT_ID = /^[a-f0-9]{24}$/i;
export const publicItineraryTag = (id: string) => `itinerary-${id}`;

/**
 * ITN-21 public detail data, cached ('use cache') so the page is static (ISR).
 * - No cookies are read here: the public endpoint is anonymous, so one cached copy is
 *   correct for every visitor.
 * - cacheLife('hours'): even with no edits, the page refreshes at most every hour, so the
 *   embedded budget picks up newer exchange rates.
 * - cacheTag: the owner's edits call updateTag(itinerary-<id>) (lib/itineraryActions.ts),
 *   so a change, or making it private, shows on the next request.
 * - null = not found or not public (cached too, and expired the same way when it becomes
 *   public). Other errors (backend down) throw and are NOT cached.
 */
export async function getPublicItinerary(id: string): Promise<PublicItinerary | null> {
  'use cache';
  cacheLife('hours');
  cacheTag(publicItineraryTag(id));

  if (!OBJECT_ID.test(id)) return null;
  try {
    return await itinerariesApi.getPublic(id);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

/**
 * Ids prerendered at build time (the newest public itineraries). With Cache Components,
 * generateStaticParams must return at least one entry, so if the backend is unreachable
 * during the build or nothing is public yet, a placeholder is returned; the page answers
 * it with notFound(). Every other id is rendered on its first visit and then cached.
 */
export async function prerenderedPublicIds(): Promise<{ id: string }[]> {
  try {
    const { items } = await itinerariesApi.searchPublic({ page: 1, limit: 10 });
    if (items.length) return items.map((it) => ({ id: it._id }));
  } catch {
    // backend not running during `next build`: fall through to the placeholder
  }
  return [{ id: 'placeholder' }];
}

/**
 * Countries, cities, airports and currencies for server-rendered pages (city names, the
 * search filters). Seed data that almost never changes, so it is cached for days.
 */
export async function getReferenceData(): Promise<ReferenceData> {
  'use cache';
  cacheLife('days');
  cacheTag('itinerary-reference');
  return itinerariesApi.reference();
}
