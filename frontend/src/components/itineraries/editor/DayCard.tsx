'use client';

import { useState } from 'react';
import { CalendarDays, MapPin, Pencil, StickyNote, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { itinerariesApi } from '@/lib/api/itineraries';
import { cityLabel, formatDate, plural } from '@/lib/itineraryFormat';
import { cn } from '@/lib/utils';
import type { ItineraryDay } from '@/types/itineraries';
import { DayForm } from './DayForm';
import { useEditor } from './EditorContext';

interface Props {
  day: ItineraryDay;
  handle?: React.ReactNode; // drag handle (ITN-08), rendered by the sortable wrapper
  dragging?: boolean;
  children?: React.ReactNode; // activities / budget for this day (ITN-10, ITN-14)
}

// One day in the editor: edit city/notes (ITN-05), delete with confirmation (ITN-07)
export function DayCard({ day, handle, dragging, children }: Props) {
  const { itinerary, apply } = useEditor();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const legs = itinerary.transportCosts.filter((t) => t.dayId === day._id).length;
  const booked = itinerary.bookings?.some((b) => b.dayId === day._id); // ITN-27
  const lost = [
    day.activities.length && plural(day.activities.length, 'activity', 'activities'),
    day.budgetEntries.length && plural(day.budgetEntries.length, 'budget entry', 'budget entries'),
    legs && plural(legs, 'transport cost'),
  ].filter(Boolean);

  async function remove() {
    setDeleting(true);
    // The server renumbers and re-dates the remaining days; we just take its response
    const ok = await apply(() => itinerariesApi.removeDay(itinerary._id, day._id), `Day ${day.dayNumber} deleted. Days renumbered.`);
    if (!ok) {
      setDeleting(false);
      setConfirming(false);
    }
  }

  return (
    <Card className={cn('space-y-3', dragging && 'opacity-70 shadow-elevated ring-2 ring-primary-300')}>
      <div className="flex flex-wrap items-center gap-3">
        {handle}
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-text">
            Day {day.dayNumber}
            <span className="ml-2 inline-flex items-center gap-1 text-sm font-normal text-text-muted">
              <MapPin className="h-3.5 w-3.5" />
              {cityLabel(day.cityId, day.cityName)}
            </span>
          </p>
          <p className="flex items-center gap-1 text-xs text-text-muted">
            <CalendarDays className="h-3.5 w-3.5" /> {formatDate(day.date)}
          </p>
        </div>
        {!editing && (
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)} aria-label={`Edit day ${day.dayNumber}`}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(true)} aria-label={`Delete day ${day.dayNumber}`}>
              <Trash2 className="h-4 w-4 text-danger" />
            </Button>
          </div>
        )}
      </div>

      {editing ? (
        <DayForm
          countries={itinerary.countries}
          initial={{ cityId: day.cityId, notes: day.notes }}
          submitLabel="Save day"
          onCancel={() => setEditing(false)}
          onSubmit={async (values) => {
            const ok = await apply(() => itinerariesApi.updateDay(itinerary._id, day._id, values), `Day ${day.dayNumber} saved.`);
            if (ok) setEditing(false);
            return ok;
          }}
        />
      ) : (
        day.notes && (
          <p className="flex gap-1.5 whitespace-pre-line text-sm text-text-muted">
            <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {day.notes}
          </p>
        )
      )}

      {children}

      <Modal
        open={confirming}
        danger
        title={`Delete Day ${day.dayNumber}?`}
        description={
          `Day ${day.dayNumber} in ${cityLabel(day.cityId, day.cityName)} (${formatDate(day.date)}) will be deleted` +
          (lost.length ? `, together with its ${lost.join(', ')}` : '') +
          '.' +
          (booked ? ' Its attached bookings are removed from the itinerary but not cancelled.' : '') +
          ' The days after it move up and are renumbered and re-dated. This cannot be undone.'
        }
        confirmLabel="Delete day"
        loading={deleting}
        onConfirm={remove}
        onCancel={() => !deleting && setConfirming(false)}
      />
    </Card>
  );
}
