import { CalendarDays, Clock, MapPin, StickyNote } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { imageUrl } from '@/lib/api/itineraries';
import {
  CATEGORY_LABELS,
  cityLabel,
  dateRange,
  formatDate,
  money,
  plural,
} from '@/lib/itineraryFormat';
import type { CityGroup, Itinerary, ItineraryDay } from '@/types/itineraries';

// Read-only, day-by-day view grouped by city (ITN-09). No hooks or state, so it renders on
// the server for the private detail page (Dynamic SSR) and the public one (ISR).
// `groupExtras` lets a page add things per group, e.g. a subtotal or "Find hotels" link.

interface Props {
  itinerary: Pick<Itinerary, 'days' | 'cityGroups' | 'transportCosts'>;
  groupExtras?: (group: CityGroup) => React.ReactNode;
}

export function ItineraryDaysView({ itinerary, groupExtras }: Props) {
  const byId = new Map(itinerary.days.map((d) => [d._id, d]));

  if (itinerary.days.length === 0) return null;

  return (
    <div className="space-y-6">
      {itinerary.cityGroups.map((group) => (
        <section key={`${group.group}-${group.cityId}`} className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border-subtle pb-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-lg font-semibold text-text">
                <MapPin className="h-4 w-4 text-primary-500" />
                {cityLabel(group.cityId, group.cityName)}
              </h3>
              <p className="text-xs text-text-muted">
                {group.fromDay === group.toDay ? `Day ${group.fromDay}` : `Days ${group.fromDay}–${group.toDay}`}
                {' · '}
                {plural(group.dayCount, 'day')} · {dateRange(group.startDate, group.endDate)}
              </p>
            </div>
            {groupExtras?.(group)}
          </div>
          {group.dayIds.map((id) => {
            const day = byId.get(id);
            return day ? <DayCard key={id} day={day} transport={itinerary.transportCosts} /> : null;
          })}
        </section>
      ))}
    </div>
  );
}

function DayCard({ day, transport }: { day: ItineraryDay; transport: Itinerary['transportCosts'] }) {
  const legs = transport.filter((t) => t.dayId === day._id);
  const activities = [...day.activities].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold text-text">Day {day.dayNumber}</p>
        <p className="flex items-center gap-1 text-sm text-text-muted">
          <CalendarDays className="h-3.5 w-3.5" /> {formatDate(day.date)}
        </p>
      </div>

      {day.notes && (
        <p className="flex gap-1.5 whitespace-pre-line text-sm text-text-muted">
          <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {day.notes}
        </p>
      )}

      {activities.length > 0 ? (
        <ul className="space-y-3">
          {activities.map((a) => (
            <li key={a._id} className="rounded border border-border-subtle p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium text-text">
                  {a.time && (
                    <span className="mr-2 inline-flex items-center gap-1 text-sm text-primary-700">
                      <Clock className="h-3.5 w-3.5" />{a.time}
                    </span>
                  )}
                  {a.name}
                </p>
                {a.cost !== undefined && a.cost !== null && a.currency && (
                  <span className="text-sm text-text-muted">{money(a.cost, a.currency)}</span>
                )}
              </div>
              <p className="mt-1 whitespace-pre-line text-sm text-text-muted">{a.description}</p>
              {a.images.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {a.images.map((img) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={img._id}
                      src={imageUrl(img.url)}
                      alt={img.originalName ?? a.name}
                      className="h-20 w-28 rounded object-cover"
                      loading="lazy"
                    />
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-text-subtle">No activities planned.</p>
      )}

      {(day.budgetEntries.length > 0 || legs.length > 0) && (
        <ul className="space-y-1 border-t border-border-subtle pt-2 text-sm text-text-muted">
          {day.budgetEntries.map((b) => (
            <li key={b._id} className="flex justify-between gap-2">
              <span>{CATEGORY_LABELS[b.category]}{b.note ? ` · ${b.note}` : ''}</span>
              <span>{money(b.amount, b.currency)}</span>
            </li>
          ))}
          {legs.map((t) => (
            <li key={t._id} className="flex justify-between gap-2">
              <span className="capitalize">
                {t.mode}: {cityLabel(t.fromCityId)} → {cityLabel(t.toCityId)}
              </span>
              <span>{money(t.amount, t.currency)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
