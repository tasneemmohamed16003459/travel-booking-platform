import Link from 'next/link';
import { CalendarDays, Copy, Globe2, Lock } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { countryName, dateRange, plural } from '@/lib/itineraryFormat';
import type { Itinerary } from '@/types/itineraries';

// Title, countries, dates, visibility and the ITN-21 clone attribution.
export function ItineraryHeader({
  itinerary,
  showVisibility = true,
  actions,
}: {
  itinerary: Itinerary;
  showVisibility?: boolean;
  actions?: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="break-words text-2xl font-bold text-text">{itinerary.title}</h1>
          <p className="text-sm text-text-muted">{itinerary.countries.map(countryName).join(' · ')}</p>
          <p className="flex items-center gap-1 text-sm text-text-muted">
            <CalendarDays className="h-4 w-4" />
            {itinerary.dayCount
              ? `${dateRange(itinerary.startDate, itinerary.endDate)} · ${plural(itinerary.dayCount, 'day')}`
              : `Starts ${dateRange(itinerary.startDate, null)} · no days yet`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showVisibility &&
            (itinerary.visibility === 'public' ? (
              <Badge tone="success"><Globe2 className="mr-1 h-3 w-3" />Public</Badge>
            ) : (
              <Badge><Lock className="mr-1 h-3 w-3" />Private</Badge>
            ))}
          {actions}
        </div>
      </div>
      <CloneAttribution itinerary={itinerary} />
    </div>
  );
}

// ITN-21: a clone always credits the original author. The name is a snapshot stored on
// the clone, so it still shows if the original is later deleted or made private.
export function CloneAttribution({ itinerary }: { itinerary: Pick<Itinerary, 'clonedFrom'> }) {
  const from = itinerary.clonedFrom;
  if (!from) return null;
  return (
    <p className="flex items-center gap-1.5 rounded border border-primary-100 bg-primary-50 px-3 py-2 text-sm text-primary-800">
      <Copy className="h-4 w-4 shrink-0" />
      <span>
        Cloned from{' '}
        <Link href={`/itineraries/public/${from.itinerary}`} className="font-medium underline">
          an itinerary
        </Link>{' '}
        by <strong>{from.authorName}</strong>
      </span>
    </p>
  );
}
