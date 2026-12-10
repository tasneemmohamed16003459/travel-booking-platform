'use client';

import { CloudOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

// GEN-16: friendly message and a retry when bookings could not be loaded
export default function BookingsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <EmptyState
      icon={CloudOff}
      title="We couldn't load your hotel bookings"
      description="This is usually a connection problem. Please try again."
      action={<Button onClick={reset}>Try again</Button>}
    />
  );
}
