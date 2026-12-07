import Link from 'next/link';
import { ArrowRight, Map } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import type { AttachedItinerary } from '@/lib/api/blog';
import { countryName, formatDate } from '@/lib/itineraryFormat';

// BLG-13: the itinerary attached to a post, linking to its public page
export function AttachedItineraryCard({ itinerary }: { itinerary: AttachedItinerary }) {
  return (
    <section aria-labelledby="attached-itinerary">
      <h2 id="attached-itinerary" className="mb-3 text-lg font-semibold text-text">
        Itinerary for this trip
      </h2>
      <Link href={`/itineraries/public/${itinerary._id}`} className="block">
        <Card className="flex items-center gap-4 transition-shadow hover:shadow-elevated">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-100">
            <Map className="h-5 w-5 text-primary-700" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block break-words font-semibold text-text">{itinerary.title}</span>
            <span className="block text-sm text-text-muted">
              {itinerary.countries.map(countryName).join(', ')} · Starts{' '}
              {formatDate(itinerary.startDate, false)}
            </span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-primary-700" aria-hidden="true" />
        </Card>
      </Link>
    </section>
  );
}
