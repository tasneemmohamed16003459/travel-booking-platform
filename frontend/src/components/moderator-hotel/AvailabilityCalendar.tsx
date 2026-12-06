'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import {
  addDays,
  dayInRanges,
  firstOfMonth,
  isoDay,
  monthLabel,
  shiftMonth,
  todayUtc,
} from '@/lib/moderator-hotel';
import type { MyRoom, RoomDay } from '@/types/moderator-hotel';

// What one night looks like for the moderator. The backend reports Available, Booked or
// Blocked; "Blocked" is split here into what caused it, using the room's own ranges.
export type NightKind = 'open' | 'booked' | 'blocked' | 'closed' | 'inactive';

export const NIGHT_STYLES: Record<NightKind, { label: string; cell: string; dot: string }> = {
  open: { label: 'Open for booking', cell: 'bg-[#E8F6EF] text-[#2F7F5F] border-[#BFE5D2]', dot: 'bg-[#2F7F5F]' },
  booked: { label: 'Booked', cell: 'bg-primary-100 text-primary-800 border-primary-200', dot: 'bg-primary-600' },
  blocked: {
    label: 'Blocked by you',
    cell: 'bg-[#FDECEC] text-[#B34747] border-[#F3C5C5] bg-[repeating-linear-gradient(135deg,transparent,transparent_4px,rgba(179,71,71,0.08)_4px,rgba(179,71,71,0.08)_8px)]',
    dot: 'bg-[#B34747]',
  },
  closed: { label: 'Not open', cell: 'bg-surface-subtle text-text-subtle border-border-subtle', dot: 'bg-text-subtle' },
  inactive: { label: 'Room inactive', cell: 'bg-surface-subtle text-text-subtle border-border-subtle', dot: 'bg-border' },
};

export function nightKind(room: MyRoom, day: string, server?: RoomDay): NightKind {
  if (server?.status === 'Booked') return 'booked';
  if (dayInRanges(day, room.blockedDates)) return 'blocked';
  if (!room.isActive) return 'inactive';
  if (server?.status === 'Available') return 'open';
  if (!server && dayInRanges(day, room.availability)) return 'open';
  return 'closed';
}

export function CalendarLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
      {(Object.keys(NIGHT_STYLES) as NightKind[]).map((k) => (
        <li key={k} className="flex items-center gap-1.5">
          <span className={cn('h-2.5 w-2.5 rounded-full', NIGHT_STYLES[k].dot)} />
          {NIGHT_STYLES[k].label}
        </li>
      ))}
    </ul>
  );
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface Props {
  room: MyRoom;
  month: string; // YYYY-MM
  days: RoomDay[]; // the month's nights from GET /availability
  loading: boolean;
  selection: { first: string; last: string } | null;
  onMonthChange: (month: string) => void;
  onDayClick: (day: string) => void;
}

// HTL-08: one room, one month, one cell per night. Clicking two nights selects a range.
export function AvailabilityCalendar({ room, month, days, loading, selection, onMonthChange, onDayClick }: Props) {
  const first = firstOfMonth(month);
  const nextFirst = firstOfMonth(shiftMonth(month, 1));
  const byDate = new Map(days.map((d) => [d.date, d]));
  const today = todayUtc();

  // Monday-first grid: pad the days before the 1st
  const weekday = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const cells: (string | null)[] = Array.from({ length: weekday }, () => null);
  for (let d = first; d < nextFirst; d = addDays(d, 1)) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const inSelection = (d: string) => !!selection && selection.first <= d && d <= selection.last;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <Button
          variant="secondary"
          size="sm"
          aria-label="Previous month"
          onClick={() => onMonthChange(shiftMonth(month, -1))}
          disabled={month <= today.slice(0, 7)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <h3 className="text-base font-semibold text-text">{monthLabel(month)}</h3>
        <Button variant="secondary" size="sm" aria-label="Next month" onClick={() => onMonthChange(shiftMonth(month, 1))}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className={cn('grid grid-cols-7 gap-1', loading && 'opacity-60')} role="grid" aria-label={monthLabel(month)}>
        {WEEKDAYS.map((w) => (
          <div key={w} className="pb-1 text-center text-xs font-medium text-text-muted" role="columnheader">
            {w}
          </div>
        ))}
        {cells.map((d, i) => {
          if (!d) return <div key={`pad-${i}`} />;
          const server = byDate.get(d);
          const kind = nightKind(room, d, server);
          const past = d < today;
          const selected = inSelection(d);
          return (
            <button
              key={d}
              type="button"
              role="gridcell"
              disabled={past}
              onClick={() => onDayClick(d)}
              aria-selected={selected}
              aria-label={`${isoDay(d)}: ${NIGHT_STYLES[kind].label}${server?.reservationReference ? ` (${server.reservationReference})` : ''}`}
              title={server?.reservationReference ? `Reservation ${server.reservationReference}` : NIGHT_STYLES[kind].label}
              className={cn(
                'flex h-16 flex-col items-start justify-between rounded border p-1.5 text-left text-xs transition-shadow',
                NIGHT_STYLES[kind].cell,
                past && 'cursor-not-allowed opacity-40',
                !past && 'hover:shadow-card',
                selected && 'ring-2 ring-primary-500 ring-offset-1',
                d === today && 'font-bold',
              )}
            >
              <span className="text-sm">{Number(d.slice(8, 10))}</span>
              {server?.reservationReference && (
                <span className="w-full truncate font-mono text-[10px]">{server.reservationReference}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
