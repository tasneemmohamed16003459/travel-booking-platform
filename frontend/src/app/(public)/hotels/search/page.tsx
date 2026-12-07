'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { BedDouble, ChevronDown, Hotel, MapPin, Search, SlidersHorizontal, Star } from 'lucide-react';

import { FavouriteButton } from '@/components/favourites/FavouriteButton';
import { FavouritesProvider } from '@/components/favourites/FavouritesProvider';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { HotelPhoto } from '@/components/ui/HotelPhoto';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { hotelsApi } from '@/lib/api/hotels';
import {
  HOTEL_CITIES,
  MAX_ROOMS_PER_BOOKING,
  cityLabel,
  money,
  nightsBetween,
  ratingText,
  stars,
  todayIso,
} from '@/lib/hotelFormat';
import { cn } from '@/lib/utils';
import type {
  HotelSearchItem,
  HotelSearchParams,
  Paginated,
} from '@/types/hotels';

const initial = {
  country: '',
  cityId: '',
  checkIn: '',
  checkOut: '',
  guests: '2',
  rooms: '1',
  minPrice: '',
  maxPrice: '',
  minRating: '',
  sortBy: 'price',
  sortOrder: 'asc',
};
type Form = typeof initial;

// country and rooms are UI only: the API rejects unknown query keys
const COUNTRIES = [...new Set(HOTEL_CITIES.map((c) => c.country))].sort();

function formFromUrl(sp: URLSearchParams): Form {
  const f = { ...initial };
  for (const k of Object.keys(initial) as (keyof Form)[]) {
    const v = sp.get(k);
    if (v !== null) f[k] = v;
  }
  if (!f.country && f.cityId) {
    f.country = HOTEL_CITIES.find((c) => c.cityId === f.cityId)?.country ?? '';
  }
  return f;
}

function validate(f: Form): string {
  if (!f.cityId || !f.checkIn || !f.checkOut) {
    return 'Please choose a city, check-in and check-out dates.';
  }
  if (f.checkIn < todayIso()) return 'Check-in cannot be in the past.';
  if (f.checkOut <= f.checkIn) return 'Check-out must be after check-in.';
  const guests = Number(f.guests);
  const rooms = Number(f.rooms);
  if (!Number.isInteger(guests) || guests < 1) {
    return 'Guests must be at least 1.';
  }
  if (!Number.isInteger(rooms) || rooms < 1 || rooms > MAX_ROOMS_PER_BOOKING) {
    return `Rooms must be between 1 and ${MAX_ROOMS_PER_BOOKING}.`;
  }
  if (rooms > guests) return 'Each room needs at least one guest.';
  if (f.minPrice && f.maxPrice && Number(f.minPrice) > Number(f.maxPrice)) {
    return 'Min price cannot be higher than max price.';
  }
  return '';
}

function HotelCard({ hotel, stay }: { hotel: HotelSearchItem; stay: string }) {
  return (
    <Card className="flex flex-col overflow-hidden p-0 transition-shadow hover:shadow-elevated md:flex-row">
      <div className="relative h-44 w-full shrink-0 overflow-hidden bg-primary-100 md:h-auto md:min-h-44 md:w-64">
        <FavouriteButton type="hotel" id={hotel._id} name={hotel.name} className="absolute right-2 top-2 z-10" />
        {/* Absolute, so a tall photo is cropped instead of stretching the card */}
        <div className="absolute inset-0">
          <HotelPhoto name={hotel.name} photo={hotel.photos?.[0]} alt={hotel.name} />
        </div>
      </div>

      <div className="flex flex-1 flex-col md:flex-row">
        <div className="flex-1 space-y-1.5 p-5">
          <p className="text-base leading-none text-accent-500" aria-label={`${hotel.starClass} star hotel`}>
            {stars(hotel.starClass)}
          </p>
          <p className="font-display text-xl font-bold text-text">{hotel.name}</p>
          <p className="flex items-center gap-1 text-sm text-text-muted">
            <MapPin className="h-3.5 w-3.5" />
            {cityLabel(hotel.cityId, hotel.countryCode)}
          </p>
          <p className="flex items-center gap-1 text-xs text-text-muted">
            <Star className="h-3.5 w-3.5" />
            {ratingText(hotel.averageRating, hotel.reviewCount)}
          </p>
          {hotel.amenities && hotel.amenities.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {hotel.amenities.slice(0, 4).map((a) => (
                <Badge key={a}>{a}</Badge>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-col items-start justify-center gap-2 border-t border-border-subtle p-5 md:w-52 md:items-end md:border-l md:border-t-0">
          <p className="text-2xl font-bold text-text">
            <span className="text-sm font-normal text-text-muted">from </span>
            {money(hotel.lowestPricePerNight)}
            <span className="text-sm font-normal text-text-muted"> / night</span>
          </p>
          <p className="flex items-center gap-1 text-xs text-text-muted">
            <BedDouble className="h-3.5 w-3.5" />
            {hotel.availableRoomCount} room
            {hotel.availableRoomCount === 1 ? '' : 's'} available
          </p>
          <Link href={`/hotels/${hotel._id}?${stay}`}>
            <Button size="sm">View details</Button>
          </Link>
        </div>
      </div>
    </Card>
  );
}

type FetchState =
  | { status: 'loading' }
  | { status: 'done'; result: Paginated<HotelSearchItem> }
  | { status: 'error'; message: string };

// Remounted (via key) whenever the URL changes, so the form and results always match the URL
function HotelSearch({ spKey }: { spKey: string }) {
  const router = useRouter();
  const sp = new URLSearchParams(spKey);
  const searched = formFromUrl(sp);
  const page = Number(sp.get('page') ?? '1') || 1;

  // A search runs only when the URL holds a complete, valid query
  const urlError = searched.cityId ? validate(searched) : '';
  const shouldFetch = !!searched.cityId && !urlError;

  const [form, setForm] = useState<Form>(searched);
  // Phones only: the form folds away once there is a search, so results come first
  const [filtersOpen, setFiltersOpen] = useState(!shouldFetch);
  const [formError, setFormError] = useState('');
  const [fetched, setFetched] = useState<FetchState>({ status: 'loading' });

  const set = (k: keyof Form) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) =>
    setForm((f) => ({
      ...f,
      [k]: e.target.value,
      // Changing country clears a city that is not in it
      ...(k === 'country' &&
      !HOTEL_CITIES.some(
        (c) => c.cityId === f.cityId && c.country === e.target.value,
      )
        ? { cityId: '' }
        : {}),
    }));

  useEffect(() => {
    if (!shouldFetch) return;
    let cancelled = false;
    const q = formFromUrl(new URLSearchParams(spKey));
    const params: HotelSearchParams = {
      cityId: q.cityId,
      checkIn: q.checkIn,
      checkOut: q.checkOut,
      guests: q.guests,
      minPrice: q.minPrice,
      maxPrice: q.maxPrice,
      minRating: q.minRating,
      sortBy: q.sortBy,
      sortOrder: q.sortOrder,
      page,
    };
    hotelsApi
      .search(params)
      .then((result) => !cancelled && setFetched({ status: 'done', result }))
      .catch((e: unknown) => {
        if (cancelled) return;
        setFetched({
          status: 'error',
          message:
            e instanceof Error ? e.message : 'Search failed. Please try again.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [spKey, page, shouldFetch]);

  const loading = shouldFetch && fetched.status === 'loading';
  const result = shouldFetch && fetched.status === 'done' ? fetched.result : null;
  const error =
    formError ||
    urlError ||
    (shouldFetch && fetched.status === 'error' ? fetched.message : '');

  function go(f: Form, p: number) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v) qs.set(k, v);
    if (p > 1) qs.set('page', String(p));
    router.push(`/hotels/search?${qs.toString()}`);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const msg = validate(form);
    setFormError(msg);
    if (!msg) go(form, 1);
  }

  const cities = HOTEL_CITIES.filter(
    (c) => !form.country || c.country === form.country,
  );
  const nights = nightsBetween(searched.checkIn, searched.checkOut);
  const stay = new URLSearchParams({
    checkIn: searched.checkIn,
    checkOut: searched.checkOut,
    guests: searched.guests,
    rooms: searched.rooms,
  }).toString();

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <h1 className="text-3xl font-bold text-text">Search hotels</h1>

      <Card>
        {shouldFetch && (
          <Button
            type="button"
            variant="secondary"
            className={cn('w-full md:hidden', filtersOpen && 'mb-4')}
            aria-expanded={filtersOpen}
            aria-controls="hotel-filters"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden />
            Filters
            <ChevronDown className={cn('h-4 w-4 transition-transform', filtersOpen && 'rotate-180')} aria-hidden />
          </Button>
        )}
        <form
          id="hotel-filters"
          className={cn('grid-cols-1 gap-4 md:grid md:grid-cols-4', filtersOpen ? 'grid' : 'hidden')}
          onSubmit={onSubmit}
          noValidate
        >
          <Select
            label="Country"
            name="country"
            value={form.country}
            onChange={set('country')}
          >
            <option value="">Any country</option>
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select
            label="City"
            name="cityId"
            value={form.cityId}
            onChange={set('cityId')}
          >
            <option value="">Choose a city</option>
            {cities.map((c) => (
              <option key={c.cityId} value={c.cityId}>
                {c.name}
              </option>
            ))}
          </Select>
          <Input
            label="Check-in"
            name="checkIn"
            type="date"
            min={todayIso()}
            value={form.checkIn}
            onChange={set('checkIn')}
          />
          <Input
            label="Check-out"
            name="checkOut"
            type="date"
            min={form.checkIn || todayIso()}
            value={form.checkOut}
            onChange={set('checkOut')}
          />
          <Input
            label="Guests"
            name="guests"
            type="number"
            min={1}
            value={form.guests}
            onChange={set('guests')}
          />
          <Input
            label="Rooms"
            name="rooms"
            type="number"
            min={1}
            max={MAX_ROOMS_PER_BOOKING}
            value={form.rooms}
            onChange={set('rooms')}
          />
          <Input
            label="Min price / night"
            name="minPrice"
            type="number"
            min={0}
            value={form.minPrice}
            onChange={set('minPrice')}
          />
          <Input
            label="Max price / night"
            name="maxPrice"
            type="number"
            min={0}
            value={form.maxPrice}
            onChange={set('maxPrice')}
          />
          <Select
            label="Minimum rating"
            name="minRating"
            value={form.minRating}
            onChange={set('minRating')}
          >
            <option value="">Any</option>
            <option value="3">3+</option>
            <option value="4">4+</option>
            <option value="4.5">4.5+</option>
          </Select>
          <Select
            label="Sort by"
            name="sortBy"
            value={form.sortBy}
            onChange={set('sortBy')}
          >
            <option value="price">Price per night</option>
            <option value="rating">Rating</option>
          </Select>
          <Select
            label="Order"
            name="sortOrder"
            value={form.sortOrder}
            onChange={set('sortOrder')}
          >
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </Select>
          <div className="flex items-end">
            <Button type="submit" loading={loading} className="w-full">
              <Search className="h-4 w-4" />
              Search
            </Button>
          </div>
        </form>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      </Card>

      {loading && (
        <div className="space-y-4" aria-busy="true">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {!loading && !result && !error && (
        <EmptyState
          icon={Hotel}
          title="Find your stay"
          description="Choose a city, your dates and number of guests to see available hotels."
        />
      )}

      {!loading && result && result.items.length === 0 && (
        <EmptyState
          icon={Hotel}
          title="No hotels found"
          description="Try different dates, fewer guests or wider price and rating filters."
        />
      )}

      {!loading && result && result.items.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-text">
            {result.total} hotel{result.total === 1 ? '' : 's'} in{' '}
            {cityLabel(searched.cityId)}
            <span className="block font-sans text-sm font-normal tracking-normal text-text-muted sm:ml-2 sm:inline">
              {nights} night{nights === 1 ? '' : 's'} · {searched.guests} guest
              {searched.guests === '1' ? '' : 's'} · {searched.rooms} room
              {searched.rooms === '1' ? '' : 's'}
            </span>
          </h2>
          <FavouritesProvider>
            {result.items.map((h) => (
              <HotelCard key={h._id} hotel={h} stay={stay} />
            ))}
          </FavouritesProvider>
          <Pagination
            page={page}
            totalPages={result.totalPages}
            onChange={(p) => go(searched, p)}
          />
        </section>
      )}
    </div>
  );
}

function HotelSearchFromUrl() {
  const spKey = useSearchParams().toString();
  return <HotelSearch key={spKey} spKey={spKey} />;
}

export default function HotelSearchPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      }
    >
      <HotelSearchFromUrl />
    </Suspense>
  );
}
