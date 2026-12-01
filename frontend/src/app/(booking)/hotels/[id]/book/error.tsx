'use client';

import Link from 'next/link';
import { CloudOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

// GEN-16: a friendly message and a way to recover if the server could not load a step
export default function BookingError({ reset }: { error: Error; reset: () => void }) {
  return (
    <EmptyState
      icon={CloudOff}
      title="We couldn't load this step"
      description="This is usually a connection problem. Your rooms stay held until the timer runs out, so try again."
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={reset}>Try again</Button>
          <Link href="/bookings/hotels"><Button variant="secondary">My hotel bookings</Button></Link>
        </div>
      }
    />
  );
}
