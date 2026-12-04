'use client';

import type { Itinerary } from '@/types/itineraries';
import { DeleteItineraryButton } from '../DeleteItineraryButton';
import { DaysSection } from './DaysSection';
import { DetailsSection } from './DetailsSection';
import { EditorProvider, useEditor } from './EditorContext';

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
      <DaysSection />
      <div className="flex justify-end border-t border-border-subtle pt-6">
        <DeleteItineraryButton id={itinerary._id} title={itinerary.title} />
      </div>
    </div>
  );
}
