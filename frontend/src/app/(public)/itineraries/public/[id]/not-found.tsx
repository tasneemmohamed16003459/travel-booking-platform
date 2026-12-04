import Link from 'next/link';
import { MapPinOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

// The public endpoint answers 404 for itineraries that don't exist AND for private ones
export default function PublicItineraryNotFound() {
  return (
    <EmptyState
      icon={MapPinOff}
      title="Itinerary not found"
      description="It may have been deleted, or its owner made it private."
      action={<Link href="/itineraries/public"><Button>Browse public itineraries</Button></Link>}
    />
  );
}
