/**
 * ITN-03: one of my itineraries, read-only, grouped by city (ITN-09).
 * Rendering: Dynamic SSR. The itinerary is private: it is loaded on the server with the
 * user's httpOnly cookie on every request (never cached), and the backend returns 404 to
 * anyone who is not the owner. Only the Delete button and the budget panel (currency
 * selector) need client JavaScript.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, CalendarPlus, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { BudgetSummaryPanel } from '@/components/itineraries/BudgetSummaryPanel';
import { EmptyState } from '@/components/ui/EmptyState';
import { DeleteItineraryButton } from '@/components/itineraries/DeleteItineraryButton';
import { ItineraryDaysView } from '@/components/itineraries/ItineraryDaysView';
import { FindFlights } from '@/components/itineraries/FindFlights';
import { tripEnds } from '@/lib/itineraryFormat';
import { HotelSearchLink } from '@/components/itineraries/HotelSearchLink';
import { ItineraryHeader } from '@/components/itineraries/ItineraryHeader';
import { loadMyItinerary } from '@/lib/itineraryServer';

interface PageProps {
  params: Promise<{ id: string }>;
}

// Private page: keep it out of search engines
export const metadata: Metadata = { title: 'Itinerary', robots: { index: false } };

export default async function ItineraryDetailPage({ params }: PageProps) {
  const { id } = await params;
  const itinerary = await loadMyItinerary(id, `/itineraries/${id}`);
  const editHref = `/itineraries/${id}/edit`;

  return (
    <div className="space-y-6">
      <Link href="/itineraries" className="inline-flex items-center gap-2 text-sm font-medium text-primary-700 hover:text-primary-900">
        <ArrowLeft className="h-4 w-4" /> My itineraries
      </Link>

      <ItineraryHeader
        itinerary={itinerary}
        actions={
          <>
            <Link href={editHref}><Button size="sm"><Pencil className="h-4 w-4" /> Edit</Button></Link>
            <DeleteItineraryButton id={itinerary._id} title={itinerary.title} />
          </>
        }
      />

      {itinerary.days.length === 0 ? (
        <EmptyState
          icon={CalendarPlus}
          title="No days yet"
          description="Add Day 1 and choose its city. Dates are calculated from the start date."
          action={<Link href={editHref}><Button>Add days</Button></Link>}
        />
      ) : (
        <>
          {/* ITN-25 per city, ITN-26 to Day 1 */}
          <ItineraryDaysView itinerary={itinerary} groupExtras={(g) => <HotelSearchLink group={g} />} />
          <FindFlights trip={tripEnds(itinerary)} />
        </>
      )}

      {/* Client Component: display-currency switching needs the browser (ITN-18) */}
      <BudgetSummaryPanel source="private" itineraryId={itinerary._id} version={itinerary.updatedAt} />
    </div>
  );
}
