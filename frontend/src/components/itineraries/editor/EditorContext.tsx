'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';
import { expirePublicItinerary } from '@/lib/itineraryActions';
import { errorText } from '@/lib/errors';
import type { Itinerary } from '@/types/itineraries';

/**
 * One source of truth for the editor. Every mutation goes through `apply`:
 *   1. call the API (every write endpoint returns the FULL updated itinerary view),
 *   2. replace local state with that response (server-derived day numbers, dates, groups),
 *   3. router.refresh() so the server-rendered detail/list pages are never stale,
 *   4. show a toast. On error, local state is left untouched and the error is shown.
 * `apply` resolves to true on success, so forms know whether to close.
 */
interface EditorValue {
  itinerary: Itinerary;
  setItinerary: (it: Itinerary) => void;
  apply: (call: () => Promise<Itinerary>, success?: string) => Promise<boolean>;
}

const EditorContext = createContext<EditorValue | null>(null);

export function EditorProvider({ initial, children }: { initial: Itinerary; children: React.ReactNode }) {
  const [itinerary, setItinerary] = useState(initial);
  const current = useRef(itinerary);
  useEffect(() => {
    current.current = itinerary;
  }, [itinerary]);
  const router = useRouter();
  const toast = useToast();

  const apply = useCallback(
    async (call: () => Promise<Itinerary>, success?: string) => {
      try {
        const updated = await call();
        const wasPublic = current.current.visibility === 'public';
        setItinerary(updated);
        // The public page is cached (ISR): expire it when it shows, or showed, this itinerary
        if (wasPublic || updated.visibility === 'public') {
          await expirePublicItinerary(updated._id).catch(() => undefined);
        }
        router.refresh();
        if (success) toast.show('success', success);
        return true;
      } catch (e) {
        toast.show('error', errorText(e));
        return false;
      }
    },
    [router, toast],
  );

  return (
    <EditorContext.Provider value={{ itinerary, setItinerary, apply }}>{children}</EditorContext.Provider>
  );
}

export function useEditor() {
  const ctx = useContext(EditorContext);
  if (!ctx) throw new Error('useEditor must be used inside <EditorProvider>');
  return ctx;
}
