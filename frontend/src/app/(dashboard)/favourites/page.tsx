'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Heart, Hotel, Map, MapPin, UserRound } from 'lucide-react';
import { FavouriteButton } from '@/components/favourites/FavouriteButton';
import { FavouritesProvider } from '@/components/favourites/FavouritesProvider';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { favouritesApi, type FavouriteItem, type FavouriteType } from '@/lib/api/favourites';
import { cityLabel, photoUrl, stars } from '@/lib/hotelFormat';
import { countryName, plural } from '@/lib/itineraryFormat';
import { useKeyedLoad } from '@/lib/moderator-hotel';
import type { Paginated } from '@/types/hotels';

const TABS = [
  { type: 'hotel', label: 'Hotels', icon: Hotel },
  { type: 'itinerary', label: 'Itineraries', icon: Map },
] as const;

const EMPTY = {
  hotel: {
    title: 'No favourite hotels yet',
    description: 'Press the heart on a hotel in the search results to save it here.',
    href: '/hotels/search',
    action: 'Search hotels',
  },
  itinerary: {
    title: 'No favourite itineraries yet',
    description: 'Press the heart on a public itinerary to save it here.',
    href: '/itineraries/public',
    action: 'Browse itineraries',
  },
};

// BON-02: the hotels and public itineraries the user saved.
// A removed card stays with an empty heart until the page reloads, so a wrong click is easy to undo.
export default function FavouritesPage() {
  const [type, setType] = useState<FavouriteType>('hotel');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">My favourites</h1>
        <p className="text-sm text-text-muted">Hotels and public itineraries you saved, newest first.</p>
      </div>

      <div className="flex gap-2" role="group" aria-label="Show favourites">
        {TABS.map(({ type: tab, label, icon: Icon }) => (
          <Button
            key={tab}
            size="sm"
            variant="secondary"
            aria-pressed={type === tab}
            className={type === tab ? 'border-primary-700 bg-primary-100' : undefined}
            onClick={() => setType(tab)}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </Button>
        ))}
      </div>

      <FavouritesProvider>
        <FavouriteList key={type} type={type} />
      </FavouritesProvider>
    </div>
  );
}

function FavouriteList({ type }: { type: FavouriteType }) {
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const { data, loading, error } = useKeyedLoad<Paginated<FavouriteItem>>(`${page}:${attempt}`, () =>
    favouritesApi.list(type, page),
  );

  if (error) {
    return (
      <Card className="space-y-3 text-sm text-text" role="alert">
        <p>Could not load your favourites. {error}</p>
        <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </Button>
      </Card>
    );
  }
  if (!data) {
    return (
      <div className="space-y-3" role="status" aria-label="Loading favourites">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }
  if (data.total === 0) {
    const empty = EMPTY[type];
    return (
      <EmptyState
        icon={Heart}
        title={empty.title}
        description={empty.description}
        action={
          <Link href={empty.href}>
            <Button>{empty.action}</Button>
          </Link>
        }
      />
    );
  }

  return (
    <>
      <ul className={loading ? 'grid gap-4 opacity-60 lg:grid-cols-2' : 'grid gap-4 lg:grid-cols-2'}>
        {data.items.map((favourite) => (
          <li key={favourite.item._id} className="relative">
            {favourite.type === 'hotel' ? <HotelCard hotel={favourite.item} /> : <ItineraryCard itinerary={favourite.item} />}
            <FavouriteButton
              type={favourite.type}
              id={favourite.item._id}
              name={favourite.type === 'hotel' ? favourite.item.name : favourite.item.title}
              className="absolute right-3 top-3"
            />
          </li>
        ))}
      </ul>
      {/* Removing the last items of the last page can leave it empty after a reload */}
      <Pagination page={page} totalPages={Math.max(page, data.totalPages)} onChange={setPage} />
    </>
  );
}

const CARD = 'flex h-full gap-4 pr-16 transition-shadow hover:shadow-elevated';

function HotelCard({ hotel }: { hotel: Extract<FavouriteItem, { type: 'hotel' }>['item'] }) {
  const photo = hotel.photos?.[0];
  return (
    <Link href={`/hotels/${hotel._id}`} className="block h-full">
      <Card className={CARD}>
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded bg-surface-muted">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoUrl(photo)} alt="" className="h-full w-full object-cover" />
          ) : (
            <Hotel className="h-8 w-8 text-primary-400" strokeWidth={1.5} aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 space-y-1">
          <p className="break-words font-semibold text-text">{hotel.name}</p>
          <p className="text-sm text-warning" role="img" aria-label={`${hotel.starClass} star hotel`}>
            {stars(hotel.starClass)}
          </p>
          <p className="flex items-center gap-1 text-sm text-text-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {cityLabel(hotel.cityId, hotel.countryCode)}
          </p>
        </div>
      </Card>
    </Link>
  );
}

function ItineraryCard({ itinerary }: { itinerary: Extract<FavouriteItem, { type: 'itinerary' }>['item'] }) {
  return (
    <Link href={`/itineraries/public/${itinerary._id}`} className="block h-full">
      <Card className={CARD}>
        <div className="min-w-0 space-y-1">
          <p className="break-words font-semibold text-text">{itinerary.title}</p>
          {itinerary.author && (
            <p className="flex items-center gap-1 text-sm text-text-muted">
              <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> by {itinerary.author.name}
            </p>
          )}
          <p className="text-sm text-text-muted">{itinerary.countries.map(countryName).join(' · ')}</p>
          <p className="flex items-center gap-1 text-xs text-text-muted">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {plural(itinerary.dayCount, 'day')}
          </p>
        </div>
      </Card>
    </Link>
  );
}
