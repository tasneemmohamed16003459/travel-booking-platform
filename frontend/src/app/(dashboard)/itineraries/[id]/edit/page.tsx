/**
 * Itinerary editor (ITN-01 edit, ITN-05/07/08 days, ITN-10/12 activities, ITN-14/16/18
 * budget, ITN-20 visibility).
 * Rendering: Dynamic SSR + Client Components. The server loads the private itinerary with
 * the user's cookie on every request, so the editor opens with real data (no loading
 * spinner, no stale cache). Everything interactive (forms, drag-and-drop, uploads) needs
 * the browser, so it lives in Client Components under <ItineraryEditor>.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ItineraryEditor } from '@/components/itineraries/editor/ItineraryEditor';
import { loadMyItinerary } from '@/lib/itineraryServer';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = { title: 'Edit itinerary', robots: { index: false } };

export default async function EditItineraryPage({ params }: PageProps) {
  const { id } = await params;
  const itinerary = await loadMyItinerary(id, `/itineraries/${id}/edit`);

  return (
    <div className="space-y-6">
      <Link href={`/itineraries/${id}`} className="inline-flex items-center gap-2 text-sm font-medium text-primary-700 hover:text-primary-900">
        <ArrowLeft className="h-4 w-4" /> Back to itinerary
      </Link>
      {/* `initial` seeds the editor once; after that every API response replaces its state.
          No key on purpose: router.refresh() after a save must not remount the editor. */}
      <ItineraryEditor initial={itinerary} />
    </div>
  );
}
