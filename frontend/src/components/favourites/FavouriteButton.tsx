'use client';

import { Heart } from 'lucide-react';
import type { FavouriteType } from '@/lib/api/favourites';
import { cn } from '@/lib/utils';
import { useFavourites } from './FavouritesProvider';

// BON-02: heart button of a hotel or public itinerary card. Place it inside a FavouritesProvider
// and next to the card's link, not inside it: a button in a link is not valid HTML.
export function FavouriteButton({
  type,
  id,
  name,
  className,
}: {
  type: FavouriteType;
  id: string;
  name: string;
  className?: string;
}) {
  const { status, isSaved, toggle } = useFavourites();
  if (status === 'unavailable') return null;
  const saved = isSaved(type, id);

  return (
    <button
      type="button"
      onClick={() => void toggle(type, id)}
      disabled={status === 'loading'}
      aria-pressed={saved}
      aria-label={`Save ${name} to favourites`}
      title={saved ? 'Remove from favourites' : 'Save to favourites'}
      className={cn(
        'flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface shadow-card transition-colors hover:bg-primary-50',
        className,
      )}
    >
      <Heart className={cn('h-5 w-5', saved ? 'fill-danger text-danger' : 'text-text-muted')} aria-hidden="true" />
    </button>
  );
}
