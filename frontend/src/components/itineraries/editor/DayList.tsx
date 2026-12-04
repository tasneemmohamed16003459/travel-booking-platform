'use client';

import { DayCard } from './DayCard';
import { useEditor } from './EditorContext';

// Days in order. Keyed by the day's _id (never its index or dayNumber), so React keeps each
// card's state attached to the right day when days are deleted or moved.
export function DayList() {
  const { itinerary } = useEditor();
  return (
    <ol className="space-y-3">
      {itinerary.days.map((day) => (
        <li key={day._id}>
          <DayCard day={day} />
        </li>
      ))}
    </ol>
  );
}
