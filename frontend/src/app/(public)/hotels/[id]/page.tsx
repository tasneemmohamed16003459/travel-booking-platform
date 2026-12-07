import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BedDouble, Clock, Hotel, MapPin, Star } from 'lucide-react';

import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ApiError } from '@/lib/api/client';
import { hotelsApi } from '@/lib/api/hotels';
import {
  cityLabel,
  nightsBetween,
  photoUrl,
  ratingText,
  reviewerName,
  stars,
} from '@/lib/hotelFormat';
import type { HotelDetails } from '@/types/hotels';
import { StayForm } from '../components/StayForm';
import { RoomSelector } from '../components/RoomSelector';
import { HotelReply } from '@/components/hotel-booking/HotelReply';
import { ReviewsPager } from '../components/ReviewsPager';

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    checkIn?: string;
    checkOut?: string;
    guests?: string;
    rooms?: string;
    reviewPage?: string;
  }>;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function HotelDetailsPage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const sp = await searchParams;

  const reviewPage = Math.max(1, Number(sp.reviewPage) || 1);
  const hasStay =
    !!sp.checkIn &&
    !!sp.checkOut &&
    DATE_RE.test(sp.checkIn) &&
    DATE_RE.test(sp.checkOut);
  const guests = Math.max(1, Number(sp.guests) || 1);
  const roomsWanted = Math.max(1, Number(sp.rooms) || 1);

  let hotel: HotelDetails | null = null;
  let stayError = '';
  try {
    try {
      hotel = await hotelsApi.get(id, {
        page: reviewPage,
        ...(hasStay ? { checkIn: sp.checkIn, checkOut: sp.checkOut } : {}),
      });
    } catch (e) {
      // Bad dates (e.g. in the past) should not hide the hotel: show it without rooms
      if (!(hasStay && e instanceof ApiError && e.status === 400)) throw e;
      stayError = e.message;
      hotel = await hotelsApi.get(id, { page: reviewPage });
    }
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) {
      notFound();
    }
    return (
      <EmptyState
        icon={Hotel}
        title="Unable to load this hotel"
        description="Please check your connection and try again."
      />
    );
  }
  if (!hotel) notFound();

  const photos = hotel.photos ?? [];
  const nights = nightsBetween(sp.checkIn, sp.checkOut);
  const rooms = hotel.availableRooms;
  const reviews = hotel.reviews;
  const backQs = new URLSearchParams({
    cityId: hotel.cityId,
    ...(hasStay ? { checkIn: sp.checkIn!, checkOut: sp.checkOut! } : {}),
    guests: String(guests),
    rooms: String(roomsWanted),
  }).toString();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        href={`/hotels/search?${backQs}`}
        className="inline-flex items-center gap-2 text-sm font-medium text-primary-700 hover:text-primary-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to search
      </Link>

      {/* Header */}
      <Card className="space-y-4">
        {photos.length > 0 && (
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {photos.map((p, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={p}
                src={photoUrl(p)}
                alt={`${hotel.name} photo ${i + 1}`}
                className={
                  i === 0
                    ? 'col-span-2 row-span-2 h-64 w-full rounded object-cover'
                    : 'h-[7.75rem] w-full rounded object-cover'
                }
              />
            ))}
          </div>
        )}
        <div className="space-y-1">
          <p
            className="text-sm text-accent-500"
            aria-label={`${hotel.starClass} star hotel`}
          >
            {stars(hotel.starClass)}
          </p>
          <h1 className="text-2xl font-bold text-text">{hotel.name}</h1>
          <p className="flex items-center gap-1 text-sm text-text-muted">
            <MapPin className="h-4 w-4" />
            {hotel.address} · {cityLabel(hotel.cityId, hotel.countryCode)}
          </p>
          <p className="flex items-center gap-1 text-sm text-text-muted">
            <Star className="h-4 w-4" />
            {ratingText(hotel.averageRating, hotel.reviewCount)}
          </p>
        </div>
        <p className="text-sm leading-relaxed text-text">
          {hotel.description}
        </p>
        {hotel.amenities && hotel.amenities.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {hotel.amenities.map((a) => (
              <Badge key={a} tone="primary">
                {a}
              </Badge>
            ))}
          </div>
        )}
      </Card>

      {/* Policies */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="space-y-2">
          <h2 className="flex items-center gap-2 font-semibold text-text">
            <Clock className="h-4 w-4" /> Check-in and check-out
          </h2>
          <ul className="space-y-1 text-sm text-text-muted">
            <li>Check-in from {hotel.checkInTime ?? '14:00'}</li>
            <li>Check-out by {hotel.checkOutTime ?? '12:00'}</li>
          </ul>
        </Card>
        <Card className="space-y-2">
          <h2 className="font-semibold text-text">Cancellation policy</h2>
          {hotel.cancellationPolicy?.length ? (
            <ul className="space-y-1 text-sm text-text-muted">
              {[...hotel.cancellationPolicy]
                .sort((a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn)
                .map((t) => (
                  <li key={t.daysBeforeCheckIn}>
                    {t.daysBeforeCheckIn}+ days before check-in:{' '}
                    {t.refundPercentage}% refund
                  </li>
                ))}
              <li>Closer to check-in: no refund.</li>
            </ul>
          ) : (
            <p className="text-sm text-text-muted">No refund tiers set.</p>
          )}
        </Card>
      </section>

      {/* Rooms */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-text">Rooms</h2>
        <Card>
          <StayForm
            hotelId={hotel._id}
            checkIn={sp.checkIn}
            checkOut={sp.checkOut}
            guests={sp.guests}
            rooms={sp.rooms}
          />
          {stayError && (
            <p className="mt-3 text-sm text-danger">{stayError}</p>
          )}
        </Card>

        {!rooms ? (
          <EmptyState
            icon={BedDouble}
            title="Choose your dates"
            description="Pick check-in and check-out dates to see which rooms are available."
          />
        ) : rooms.length === 0 ? (
          <EmptyState
            icon={BedDouble}
            title="No rooms available"
            description="This hotel is fully booked for these dates. Try other dates."
          />
        ) : (
          <RoomSelector
            key={`${sp.checkIn}-${sp.checkOut}`}
            hotelId={hotel._id}
            rooms={rooms}
            checkIn={sp.checkIn!}
            checkOut={sp.checkOut!}
            nights={nights}
            guests={guests}
            roomsWanted={roomsWanted}
          />
        )}
      </section>

      {/* Reviews (HTL-24) */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-text">
          Guest reviews ({hotel.reviewCount})
        </h2>
        {reviews.items.length === 0 ? (
          <EmptyState
            icon={Star}
            title="No reviews yet"
            description="Reviews appear here after guests complete their stay."
          />
        ) : (
          <>
            <div className="space-y-3">
              {reviews.items.map((r) => (
                <Card key={r._id} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-text">{reviewerName(r)}</p>
                    <p
                      className="text-sm text-accent-500"
                      aria-label={`Rated ${r.rating} out of 5`}
                    >
                      {stars(r.rating)}
                    </p>
                  </div>
                  {r.createdAt && (
                    <p className="text-xs text-text-subtle">
                      {r.createdAt.slice(0, 10)}
                    </p>
                  )}
                  {r.comment && (
                    <p className="text-sm text-text-muted">{r.comment}</p>
                  )}
                  {r.reply && <HotelReply reply={r.reply} />}
                </Card>
              ))}
            </div>
            <Suspense fallback={null}>
              <ReviewsPager
                page={reviews.page}
                totalPages={reviews.totalPages}
              />
            </Suspense>
          </>
        )}
      </section>
    </div>
  );
}
