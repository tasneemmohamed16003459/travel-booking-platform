import Link from 'next/link';
import { BedDouble } from 'lucide-react';
import { addDays } from '@/lib/itineraryFormat';
import type { CityGroup } from '@/types/itineraries';

/**
 * ITN-25: hotels for one city group, using Layla's hotel search URL parameters.
 * Check-in = the group's first date; check-out = the day AFTER its last date (a group of
 * days 3–4 needs the nights of day 3 and day 4). No hooks, so it works on server pages.
 */
export function hotelSearchHref(group: Pick<CityGroup, 'cityId' | 'startDate' | 'endDate'>) {
  const qs = new URLSearchParams({
    cityId: group.cityId,
    checkIn: group.startDate.slice(0, 10),
    checkOut: addDays(group.endDate, 1),
    guests: '2',
    rooms: '1',
  });
  return `/hotels/search?${qs}`;
}

export function HotelSearchLink({ group }: { group: CityGroup }) {
  return (
    <Link
      href={hotelSearchHref(group)}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-700 hover:text-primary-900"
    >
      <BedDouble className="h-4 w-4" /> Find hotels
    </Link>
  );
}
