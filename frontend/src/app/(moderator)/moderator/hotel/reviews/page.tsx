'use client';

import { useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { ReviewReplyForm } from '@/components/moderator-hotel/ReviewReplyForm';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { moderatorHotelApi } from '@/lib/api/moderator-hotel';
import { ratingText, reviewerName, stars } from '@/lib/hotelFormat';
import { formatDay, useKeyedLoad, useMyHotel } from '@/lib/moderator-hotel';
import type { HotelDetails } from '@/types/hotels';

// HTL-26: the reviews of the moderator's hotel, each with the hotel's reply or a form to write it
export default function HotelReviewsPage() {
  const { hotel, loading: hotelLoading, error: hotelError } = useMyHotel();
  const [page, setPage] = useState(1);
  const { data, loading, error } = useKeyedLoad<HotelDetails>(hotel ? `${hotel._id}:${page}` : null, () =>
    moderatorHotelApi.listReviews(hotel!._id, page),
  );
  const failed = hotelError || error;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">Reviews</h1>
        <p className="text-sm text-text-muted">
          {data && data.reviewCount > 0
            ? `${ratingText(data.averageRating, data.reviewCount)}, newest first.`
            : 'What guests say about your hotel.'}
        </p>
      </div>

      {failed ? (
        <Card className="text-sm text-danger" role="alert">
          {failed}
        </Card>
      ) : (hotelLoading || loading) && !data ? (
        <div className="space-y-3" role="status" aria-label="Loading reviews">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : data && data.reviews.items.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No reviews yet"
          description="Guests can review your hotel after they complete their stay."
        />
      ) : data ? (
        <>
          <ul className={loading ? 'space-y-3 opacity-60' : 'space-y-3'}>
            {data.reviews.items.map((review) => (
              <li key={review._id}>
                <Card className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-text">
                      {reviewerName(review)}
                      {review.createdAt && (
                        <span className="ml-2 text-xs font-normal text-text-muted">{formatDay(review.createdAt)}</span>
                      )}
                    </p>
                    <p className="text-sm text-accent-500" role="img" aria-label={`Rated ${review.rating} out of 5`}>
                      {stars(review.rating)}
                    </p>
                  </div>
                  <p className="whitespace-pre-line break-words text-sm text-text-muted">
                    {review.comment || 'This guest left a rating without a comment.'}
                  </p>
                  <ReviewReplyForm review={review} />
                </Card>
              </li>
            ))}
          </ul>
          <Pagination page={data.reviews.page} totalPages={data.reviews.totalPages} onChange={setPage} />
        </>
      ) : null}
    </div>
  );
}
