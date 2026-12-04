'use client';

import { useState } from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Loader2 } from 'lucide-react';
import { itinerariesApi } from '@/lib/api/itineraries';
import { buildCityGroups, cityLabel, withDerivedDates } from '@/lib/itineraryFormat';
import { cn } from '@/lib/utils';
import type { ItineraryDay } from '@/types/itineraries';
import { DayActivities } from './DayActivities';
import { DayBudget } from './DayBudget';
import { DayCard } from './DayCard';
import { useEditor } from './EditorContext';

/**
 * ITN-08: drag-and-drop day reordering with @dnd-kit.
 *
 * Drag state vs server state: the server owns day numbers and dates. On drop we
 *   1. snapshot the itinerary,
 *   2. move the day locally and recompute numbers/dates/city groups with the SAME logic as
 *      the backend (optimistic, so the UI responds instantly),
 *   3. call PATCH /days/reorder,
 *   4. replace state with the server's response, or roll back to the snapshot on error.
 * While a save is in flight every item is disabled, so a second drag cannot start from an
 * order the server has not confirmed yet. Items are keyed by the day's _id, never its index.
 */
export function DayList() {
  const { itinerary, setItinerary, apply } = useEditor();
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    // 5px before a drag starts, so clicks on the card's buttons still work
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    // Keyboard reordering: focus the handle, Space to lift, arrows to move, Space to drop
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Screen-reader messages in words, instead of dnd-kit's default "Draggable item <id>…"
  const label = (id: string | number) => {
    const day = itinerary.days.find((d) => d._id === id);
    return day ? `Day ${day.dayNumber} (${cityLabel(day.cityId, day.cityName)})` : 'Day';
  };
  const position = (id: string | number) => itinerary.days.findIndex((d) => d._id === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${label(active.id)}. Use the arrow keys to move it, Space to drop, Escape to cancel.`,
    onDragOver: ({ active, over }) => (over ? `${label(active.id)} is over position ${position(over.id)}.` : undefined),
    onDragEnd: ({ active, over }) =>
      over ? `${label(active.id)} moved to position ${position(over.id)}.` : `${label(active.id)} dropped.`,
    onDragCancel: ({ active }) => `Moving ${label(active.id)} was cancelled.`,
  };

  async function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id || saving) return;
    const before = itinerary; // rollback snapshot
    const from = before.days.findIndex((d) => d._id === active.id);
    const to = before.days.findIndex((d) => d._id === over.id);
    if (from === -1 || to === -1) return;

    const days = withDerivedDates(arrayMove(before.days, from, to), before.startDate);
    setItinerary({ ...before, days, cityGroups: buildCityGroups(days, before.startDate) });

    setSaving(true);
    const ok = await apply(
      () => itinerariesApi.reorderDay(before._id, String(active.id), to + 1), // API positions are 1-based
      `Day moved to position ${to + 1}. Dates updated.`,
    );
    if (!ok) setItinerary(before); // apply already showed the error toast
    setSaving(false);
  }

  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-xs text-text-muted" aria-live="polite">
        {saving ? (
          <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving the new order…</>
        ) : (
          <>Drag a day by its handle to reorder. Dates follow the new order.</>
        )}
      </p>
      {/* id: stable ids for dnd-kit's aria attributes, so server and client HTML match */}
      <DndContext id="itinerary-days" sensors={sensors} collisionDetection={closestCenter}
        accessibility={{ announcements }}
        onDragEnd={onDragEnd}
      >
        <SortableContext items={itinerary.days.map((d) => d._id)} strategy={verticalListSortingStrategy} disabled={saving}>
          <ol className="space-y-3">
            {itinerary.days.map((day) => (
              <SortableDay key={day._id} day={day} disabled={saving} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function SortableDay({ day, disabled }: { day: ItineraryDay; disabled: boolean }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: day._id, disabled });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('relative', isDragging && 'z-10')}
    >
      <DayCard
        day={day}
        dragging={isDragging}
        handle={
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Drag to reorder Day ${day.dayNumber}`}
            disabled={disabled}
            className="cursor-grab touch-none rounded p-1 text-text-muted hover:bg-primary-50 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
          >
            <GripVertical className="h-5 w-5" />
          </button>
        }
      >
        <DayActivities day={day} />
        <DayBudget day={day} />
      </DayCard>
    </li>
  );
}
