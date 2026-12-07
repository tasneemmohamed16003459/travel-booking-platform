'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/hooks/useAuth';
import { blogApi, type AttachedItinerary } from '@/lib/api/blog';

/**
 * BLG-13: choose which of my public itineraries goes with a blog post.
 * The options come from my public author profile, which already leaves out private and
 * admin-hidden itineraries: exactly the ones the backend accepts.
 * '' means no itinerary.
 */
export function ItineraryPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (itineraryId: string) => void;
}) {
  const { user } = useAuth();
  const userId = user?.id;
  const [itineraries, setItineraries] = useState<AttachedItinerary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    blogApi
      .getPublicItineraries(userId)
      .then((items) => {
        if (active) setItineraries(items);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [userId, attempt]);

  if (failed) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-text">
        <p>Could not load your itineraries. You can still save the post.</p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (!itineraries) {
    return (
      <div role="status" aria-label="Loading your itineraries">
        <Skeleton className="mb-2 h-4 w-40" />
        <Skeleton className="h-11" />
      </div>
    );
  }

  // Attached earlier, then made private or hidden: readers no longer see it
  const unavailable = value !== '' && !itineraries.some((item) => item._id === value);

  return (
    <div>
      <Select
        id="post-itinerary"
        label="Attached itinerary (optional)"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={itineraries.length === 0 && !unavailable}
        aria-describedby="post-itinerary-help"
      >
        <option value="">No itinerary</option>
        {unavailable && <option value={value}>Current itinerary (no longer public)</option>}
        {itineraries.map((item) => (
          <option key={item._id} value={item._id}>
            {item.title}
          </option>
        ))}
      </Select>
      <p id="post-itinerary-help" className="mt-1 text-xs text-text-muted">
        {unavailable ? (
          'Readers cannot see this itinerary until you make it public again.'
        ) : itineraries.length === 0 ? (
          <>
            You have no public itineraries yet. Make one public in{' '}
            <Link href="/itineraries" className="text-primary-700 underline">
              My itineraries
            </Link>{' '}
            to attach it.
          </>
        ) : (
          'Only your public itineraries are listed. Readers see it as a card under your post.'
        )}
      </p>
    </div>
  );
}
