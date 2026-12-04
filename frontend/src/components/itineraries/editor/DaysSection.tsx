'use client';

import { CalendarPlus, MapPin } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { itinerariesApi } from '@/lib/api/itineraries';
import { cityLabel, dateRange, MAX_DAYS, plural } from '@/lib/itineraryFormat';
import type { CityGroup } from '@/types/itineraries';
import { DayForm } from './DayForm';
import { DayList } from './DayList';
import { useEditor } from './EditorContext';

// ITN-05 add days (max 60), ITN-07 delete, ITN-08 reorder, ITN-09 city groups
export function DaysSection({ groupExtras }: { groupExtras?: (group: CityGroup) => React.ReactNode }) {
  const { itinerary, apply } = useEditor();
  const full = itinerary.days.length >= MAX_DAYS;

  return (
    <section className="space-y-4" aria-labelledby="days-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="days-heading" className="text-xl font-semibold text-text">Days</h2>
        <p className="text-sm text-text-muted">{itinerary.days.length} / {MAX_DAYS} days</p>
      </div>

      {itinerary.cityGroups.length > 0 && (
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="City groups">
          {itinerary.cityGroups.map((g) => (
            <li key={`${g.group}-${g.cityId}`} className="rounded-md border border-border-subtle bg-surface-muted p-3">
              <p className="flex items-center gap-1.5 font-medium text-text">
                <MapPin className="h-4 w-4 text-primary-500" /> {cityLabel(g.cityId, g.cityName)}
              </p>
              <p className="text-xs text-text-muted">
                {g.fromDay === g.toDay ? `Day ${g.fromDay}` : `Days ${g.fromDay}–${g.toDay}`} · {plural(g.dayCount, 'day')} ·{' '}
                {dateRange(g.startDate, g.endDate)}
              </p>
              {groupExtras?.(g)}
            </li>
          ))}
        </ol>
      )}

      {itinerary.days.length === 0 ? (
        <EmptyState
          icon={CalendarPlus}
          title="No days yet"
          description="Add Day 1 below. Each day's date is counted from the start date, so it updates by itself when you move or delete days."
        />
      ) : (
        <DayList />
      )}

      <Card className="space-y-3">
        <h3 className="font-semibold text-text">
          {full ? 'Maximum reached' : `Add Day ${itinerary.days.length + 1}`}
        </h3>
        {full ? (
          <p className="text-sm text-text-muted">An itinerary can have at most {MAX_DAYS} days. Delete a day to add another.</p>
        ) : (
          <DayForm
            countries={itinerary.countries}
            submitLabel="Add day"
            onSubmit={(values) =>
              apply(() => itinerariesApi.addDay(itinerary._id, values), `Day ${itinerary.days.length + 1} added.`)
            }
          />
        )}
      </Card>
    </section>
  );
}
