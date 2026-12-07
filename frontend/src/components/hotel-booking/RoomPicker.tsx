'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BedDouble, Check, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Pagination } from '@/components/ui/Pagination';
import { plural, price, qs } from '@/lib/hotelBookingFormat';
import { MAX_ROOMS_PER_BOOKING } from '@/lib/hotelFormat';
import { cn } from '@/lib/utils';
import type { HotelRoom } from '@/types/hotels';

export type PickableRoom = HotelRoom & { heldByYou?: boolean };

interface RoomPickerProps {
  hotelId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  nights: number;
  currency: string;
  /** Rooms on the current page (GEN-05: 10 per page). */
  rooms: PickableRoom[];
  /** Every bookable room by id, so selections on other pages still show in the total. */
  allRooms: Record<string, PickableRoom>;
  initialSelected: string[];
  page: number;
  totalPages: number;
}

// HTL-15: choose one or more free rooms; price per night and total stay price for each
export function RoomPicker(props: RoomPickerProps) {
  const { hotelId, checkIn, checkOut, guests, nights, currency, rooms, allRooms, page, totalPages } = props;
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>(() =>
    props.initialSelected.filter((id) => allRooms[id]).slice(0, MAX_ROOMS_PER_BOOKING),
  );

  const chosen = selected.map((id) => allRooms[id]).filter(Boolean);
  const capacity = chosen.reduce((s, r) => s + r.maxOccupancy, 0);
  const perNight = chosen.reduce((s, r) => s + r.pricePerNight, 0);
  const atLimit = selected.length >= MAX_ROOMS_PER_BOOKING;

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : atLimit ? s : [...s, id]));

  const goToPage = (p: number) =>
    router.push(
      `/hotels/${hotelId}/book?${qs({ checkIn, checkOut, guests, rooms: selected.join(','), page: p })}`,
      { scroll: false },
    );

  const next = () =>
    router.push(
      `/hotels/${hotelId}/book/guests?${qs({ checkIn, checkOut, guests: Math.max(guests, selected.length), rooms: selected.join(',') })}`,
    );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {rooms.map((room) => {
            const on = selected.includes(room._id);
            const disabled = !on && atLimit;
            return (
              <button
                key={room._id}
                type="button"
                onClick={() => toggle(room._id)}
                disabled={disabled}
                aria-pressed={on}
                className="text-left disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Card
                  className={cn(
                    'h-full space-y-2 transition-colors',
                    on ? 'border-primary-500 ring-2 ring-primary-200' : 'hover:border-primary-300',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold capitalize text-text">{room.type}</p>
                      <p className="text-xs text-text-muted">Room {room.roomNumber}</p>
                      {room.heldByYou && <Badge tone="warning" className="mt-1">Held for you</Badge>}
                    </div>
                    <span
                      className={cn(
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border',
                        on ? 'border-primary-600 bg-primary-600 text-text-inverse' : 'border-border-strong',
                      )}
                      aria-hidden
                    >
                      {on && <Check className="h-4 w-4" />}
                    </span>
                  </div>
                  <div className="flex gap-4 text-sm text-text-muted">
                    <span className="flex items-center gap-1">
                      <BedDouble className="h-4 w-4" /> {plural(room.beds, 'bed')}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="h-4 w-4" /> Sleeps {room.maxOccupancy}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-lg font-bold text-primary-700">
                      {price(room.pricePerNight, currency)}
                      <span className="text-sm font-normal text-text-muted"> / night</span>
                    </p>
                    <p className="text-sm text-text-muted">
                      {price(room.pricePerNight * nights, currency)} total
                    </p>
                  </div>
                </Card>
              </button>
            );
          })}
        </div>
        <Pagination page={page} totalPages={totalPages} onChange={goToPage} />
      </div>

      <Card className="h-fit space-y-3 lg:sticky lg:top-6">
        <h2 className="font-semibold text-text">Your selection</h2>
        {chosen.length === 0 ? (
          <p className="text-sm text-text-muted">Select one or more rooms to continue.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {chosen.map((r) => (
              <li key={r._id} className="flex justify-between gap-2">
                <span className="capitalize">{r.type} · {r.roomNumber}</span>
                <span>{price(r.pricePerNight, currency)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="space-y-1 border-t border-border-subtle pt-3 text-sm">
          <p className="flex justify-between">
            <span className="text-text-muted">Per night</span> <span>{price(perNight, currency)}</span>
          </p>
          <p className="flex justify-between">
            <span className="text-text-muted">× {plural(nights, 'night')}</span>
            <span className="text-lg font-bold text-primary-700">{price(perNight * nights, currency)}</span>
          </p>
          <p className="text-xs text-text-muted">
            {plural(selected.length, 'room')} · sleeps {capacity} · you searched for {plural(guests, 'guest')}
          </p>
        </div>
        {chosen.length > 0 && capacity < guests && (
          <p className="text-xs text-warning">
            These rooms sleep {capacity}. Add a room, or lower the number of guests in the next step.
          </p>
        )}
        {atLimit && (
          <p className="text-xs text-text-muted">A booking can include at most {MAX_ROOMS_PER_BOOKING} rooms.</p>
        )}
        <Button size="lg" className="w-full" disabled={selected.length === 0} onClick={next}>
          Continue to guests
        </Button>
      </Card>
    </div>
  );
}
