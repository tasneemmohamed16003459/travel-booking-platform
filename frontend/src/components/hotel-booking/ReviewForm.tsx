'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { hotelBookingsApi } from '@/lib/api/hotel-bookings';
import { errorText } from '@/lib/errors';
import { cn } from '@/lib/utils';
import type { MyReview } from '@/types/hotel-bookings';

const MAX_COMMENT = 1000; // HTL-23
const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/**
 * HTL-23: one rating (1-5) and an optional comment (max 1000 characters) per Completed stay.
 * Creates the review, or edits/deletes the existing one (delete asks first, GEN-03).
 */
export function ReviewForm({ bookingId, existing }: { bookingId: string; existing: MyReview | null }) {
  const router = useRouter();
  const { show } = useToast();
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const detailsHref = `/bookings/hotels/${bookingId}`;

  const tooLong = comment.length > MAX_COMMENT;
  const unchanged = !!existing && existing.rating === rating && (existing.comment ?? '') === comment;
  const problem = rating < 1 ? 'Choose a rating from 1 to 5 stars.' : tooLong ? `Keep your review under ${MAX_COMMENT} characters.` : '';

  async function save() {
    if (problem) return setError(problem);
    setBusy(true);
    setError('');
    try {
      const body = { rating, comment: comment.trim() };
      if (existing) await hotelBookingsApi.updateReview(existing._id, body);
      else await hotelBookingsApi.createReview(bookingId, body);
      show('success', existing ? 'Your review was updated.' : 'Thank you! Your review was posted.');
      router.push(detailsHref);
      router.refresh();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing) return;
    setBusy(true);
    try {
      await hotelBookingsApi.deleteReview(existing._id);
      show('success', 'Your review was deleted.');
      router.push(detailsHref);
      router.refresh();
    } catch (e) {
      show('error', errorText(e));
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  const shown = hover || rating;
  return (
    <Card className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Your rating</legend>
        <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} star${n === 1 ? '' : 's'}`}
              onClick={() => setRating(n)}
              onMouseEnter={() => setHover(n)}
              className="rounded p-1 hover:bg-primary-50"
            >
              <Star className={cn('h-8 w-8', n <= shown ? 'fill-accent-500 text-accent-500' : 'text-border-strong')} />
            </button>
          ))}
          <span className="ml-2 text-sm text-text-muted">{LABELS[shown]}</span>
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <label htmlFor="review-comment" className="text-sm font-medium">
          Your review <span className="font-normal text-text-muted">(optional)</span>
        </label>
        <textarea
          id="review-comment"
          rows={6}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="What did you like? What could be better?"
          aria-invalid={tooLong}
          className={cn(
            'w-full rounded border border-border-strong bg-surface p-3 text-sm text-text placeholder:text-text-subtle focus:border-primary-500',
            tooLong && 'border-danger',
          )}
        />
        <p className={cn('text-right text-xs', tooLong ? 'text-danger' : 'text-text-muted')}>
          {comment.length} / {MAX_COMMENT}
        </p>
      </div>

      {existing?.isHidden && (
        <p className="rounded border border-warning/40 bg-warning/10 p-3 text-sm">
          An administrator has hidden this review, so only you can see it. Editing it keeps it hidden.
        </p>
      )}
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        {existing ? (
          <Button variant="ghost" className="text-danger" disabled={busy} onClick={() => setConfirmDelete(true)}>
            Delete review
          </Button>
        ) : (
          <span />
        )}
        <Button size="lg" loading={busy && !confirmDelete} disabled={!!problem || unchanged} onClick={save}>
          {existing ? 'Save changes' : 'Post review'}
        </Button>
      </div>

      <Modal
        open={confirmDelete}
        danger
        title="Delete your review?"
        description="Your rating and review will be removed from the hotel page. You can write a new one afterwards."
        confirmLabel="Delete review"
        cancelLabel="Keep it"
        loading={busy}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </Card>
  );
}
