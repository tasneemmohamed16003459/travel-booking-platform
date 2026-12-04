'use client';

import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { itinerariesApi } from '@/lib/api/itineraries';
import { ItineraryForm } from './ItineraryForm';

export function NewItineraryForm() {
  const router = useRouter();
  const toast = useToast();
  return (
    <Card>
      <ItineraryForm
        submitLabel="Create itinerary"
        onCancel={() => router.push('/itineraries')}
        onSubmit={async (values) => {
          const created = await itinerariesApi.create(values);
          toast.show('success', 'Itinerary created. Add your first day.');
          // Straight into the editor, where days are added
          router.push(`/itineraries/${created._id}/edit`);
          router.refresh();
        }}
      />
    </Card>
  );
}
