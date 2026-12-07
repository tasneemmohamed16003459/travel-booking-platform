'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/client';
import { favouritesApi, type FavouriteType } from '@/lib/api/favourites';
import { errorText } from '@/lib/errors';

// unavailable = logged in as an admin or moderator: they have no favourites, so no hearts
type Status = 'loading' | 'ready' | 'guest' | 'unavailable';

interface FavouritesState {
  status: Status;
  isSaved: (type: FavouriteType, id: string) => boolean;
  toggle: (type: FavouriteType, id: string) => Promise<void>;
}

const FavouritesContext = createContext<FavouritesState | null>(null);
const keyOf = (type: FavouriteType, id: string) => `${type}:${id}`;

/**
 * BON-02: wraps a list of cards that have a FavouriteButton. One request loads everything the
 * user saved, instead of one request per heart.
 */
export function FavouritesProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { show } = useToast();
  const [status, setStatus] = useState<Status>('loading');
  const [saved, setSaved] = useState<ReadonlySet<string>>(new Set());
  const busy = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    favouritesApi
      .ids()
      .then((ids) => {
        if (!active) return;
        setSaved(
          new Set([
            ...ids.hotel.map((id) => keyOf('hotel', id)),
            ...ids.itinerary.map((id) => keyOf('itinerary', id)),
          ]),
        );
        setStatus('ready');
      })
      .catch((error) => {
        if (!active) return;
        const code = error instanceof ApiError ? error.status : 0;
        // Any other failure: hearts still work, because saving something twice is harmless
        setStatus(code === 401 ? 'guest' : code === 403 ? 'unavailable' : 'ready');
      });
    return () => {
      active = false;
    };
  }, []);

  const toggle = useCallback(
    async (type: FavouriteType, id: string) => {
      const toLogin = () => {
        // Come back to the same search after logging in (ACC-10)
        const here = window.location.pathname + window.location.search;
        router.push(`/login?next=${encodeURIComponent(here)}`);
      };
      if (status === 'guest') return toLogin();

      const key = keyOf(type, id);
      if (status !== 'ready' || busy.current.has(key)) return;
      const wasSaved = saved.has(key);
      const mark = (on: boolean) =>
        setSaved((current) => {
          const next = new Set(current);
          if (on) next.add(key);
          else next.delete(key);
          return next;
        });

      // Optimistic: the heart changes at once, and changes back if the request fails
      busy.current.add(key);
      mark(!wasSaved);
      try {
        if (wasSaved) await favouritesApi.remove(type, id);
        else await favouritesApi.add(type, id);
      } catch (error) {
        mark(wasSaved);
        if (error instanceof ApiError && error.status === 401) toLogin();
        else show('error', errorText(error));
      } finally {
        busy.current.delete(key);
      }
    },
    [router, saved, show, status],
  );

  const value = useMemo<FavouritesState>(
    () => ({ status, isSaved: (type, id) => saved.has(keyOf(type, id)), toggle }),
    [saved, status, toggle],
  );
  return <FavouritesContext.Provider value={value}>{children}</FavouritesContext.Provider>;
}

export function useFavourites() {
  const context = useContext(FavouritesContext);
  if (!context) throw new Error('FavouriteButton must be inside FavouritesProvider');
  return context;
}
