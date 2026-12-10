'use client';

import { CloudOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

// GEN-16: friendly message + retry when an itinerary page could not be loaded
export default function PublicItinerariesError({ reset }: { error: Error; reset: () => void }) {
  return (
    <EmptyState
      icon={CloudOff}
      title="We couldn't load this itinerary page"
      description="This is usually a connection problem. Please try again."
      action={<Button onClick={reset}>Try again</Button>}
    />
  );
}
