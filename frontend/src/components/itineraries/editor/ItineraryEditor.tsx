'use client';

import type { Itinerary } from '@/types/itineraries';
import { BudgetSummaryPanel } from '../BudgetSummaryPanel';
import { DeleteItineraryButton } from '../DeleteItineraryButton';
import { FindFlights } from '../FindFlights';
import { tripEnds } from '@/lib/itineraryFormat';
import { HotelSearchLink } from '../HotelSearchLink';
import { BookingsSection } from './BookingsSection';
import { DaysSection } from './DaysSection';
import { DetailsSection } from './DetailsSection';
import { EditorProvider, useEditor } from './EditorContext';
import { TransportSection } from './TransportSection';

export function ItineraryEditor({ initial }: { initial: Itinerary }) {
  return (
    <EditorProvider initial={initial}>
      <EditorBody />
    </EditorProvider>
  );
}

function EditorBody() {
  const { itinerary } = useEditor();
  return (
    <div className="space-y-8">
      <DetailsSection />
      <DaysSection groupExtras={(g) => <div className="pt-1"><HotelSearchLink group={g} /></div>} />
      <TransportSection />
      <BookingsSection />
      <FindFlights trip={tripEnds(itinerary)} />
      <BudgetSummaryPanel source="private" itineraryId={itinerary._id} version={itinerary.updatedAt} />
      <div className="flex justify-end border-t border-border-subtle pt-6">
        <DeleteItineraryButton id={itinerary._id} title={itinerary.title} />
      </div>
    </div>
  );
}
