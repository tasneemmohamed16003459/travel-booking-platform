import Link from 'next/link';
import { MapPinOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

// The backend answers 404 for itineraries that don't exist AND for other users' private ones
export default function ItineraryNotFound() {
  return (
    <EmptyState
      icon={MapPinOff}
      title="Itinerary not found"
      description="It may have been deleted, or it belongs to someone else."
      action={<Link href="/itineraries"><Button>Back to my itineraries</Button></Link>}
    />
  );
}
