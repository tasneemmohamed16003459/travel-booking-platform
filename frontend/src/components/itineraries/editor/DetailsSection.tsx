'use client';

import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { itinerariesApi } from '@/lib/api/itineraries';
import { ItineraryHeader } from '../ItineraryHeader';
import { ItineraryForm } from '../ItineraryForm';
import { useEditor } from './EditorContext';
import { VisibilityToggle } from './VisibilityToggle';

// ITN-01 edit: title, countries, start date. Changing the start date re-dates every day,
// because dates are derived from it (the server response already contains the new dates).
export function DetailsSection() {
  const { itinerary, apply } = useEditor();
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <ItineraryHeader
        itinerary={itinerary}
        actions={
          <>
            <VisibilityToggle />
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit details
            </Button>
          </>
        }
      />
    );
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold text-text">Edit details</h2>
      <ItineraryForm
        submitLabel="Save details"
        initial={{
          title: itinerary.title,
          countries: itinerary.countries,
          startDate: itinerary.startDate,
        }}
        onCancel={() => setEditing(false)}
        onSubmit={async (values) => {
          // Throwing lets ItineraryForm show the server's message inline (e.g. removing a
          // country that still has days)
          const updated = await itinerariesApi.update(itinerary._id, values);
          await apply(async () => updated, 'Details saved.');
          setEditing(false);
        }}
      />
    </Card>
  );
}
