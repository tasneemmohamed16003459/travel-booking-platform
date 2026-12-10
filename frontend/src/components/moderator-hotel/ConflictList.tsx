import { AlertTriangle } from 'lucide-react';
import { formatDay } from '@/lib/moderator-hotel';
import type { RoomConflicts } from '@/types/moderator-hotel';

// HTL-06: shows the reservations that stop a block, deactivation or deletion
export function ConflictList({
  title,
  reservations,
}: {
  title: string;
  reservations: RoomConflicts['reservations'];
}) {
  if (reservations.length === 0) return null;
  return (
    <div className="rounded border border-accent-400 bg-accent-100 p-3 text-sm text-accent-700" role="alert">
      <p className="mb-1 flex items-center gap-2 font-medium">
        <AlertTriangle className="h-4 w-4 shrink-0" /> {title}
      </p>
      <ul className="ml-6 list-disc">
        {reservations.slice(0, 6).map((r) => (
          <li key={r.reference}>
            <span className="font-mono">{r.reference}</span>: {formatDay(r.checkIn)} → {formatDay(r.checkOut)}
          </li>
        ))}
        {reservations.length > 6 && <li>and {reservations.length - 6} more</li>}
      </ul>
    </div>
  );
}
