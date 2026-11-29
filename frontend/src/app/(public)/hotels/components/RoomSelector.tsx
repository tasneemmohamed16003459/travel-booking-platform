'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BedDouble, Check, Users } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/utils';
import { MAX_ROOMS_PER_BOOKING, money } from '@/lib/hotelFormat';
import type { HotelRoom } from '@/types/hotels';

interface RoomSelectorProps {
  hotelId: string;
  rooms: HotelRoom[];
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  roomsWanted: number;
}

// HTL-02: pick one or more available rooms, then hand off to the hotel booking flow
export function RoomSelector({
  hotelId,
  rooms,
  checkIn,
  checkOut,
  nights,
  guests,
  roomsWanted,
}: RoomSelectorProps) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);

  const chosen = rooms.filter((r) => selected.includes(r._id));
  const capacity = chosen.reduce((s, r) => s + r.maxOccupancy, 0);
  const perNight = chosen.reduce((s, r) => s + r.pricePerNight, 0);
  const atLimit = selected.length >= MAX_ROOMS_PER_BOOKING;

  const toggle = (id: string) =>
    setSelected((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : atLimit ? s : [...s, id],
    );

  const problem =
    selected.length === 0
      ? `Select ${roomsWanted === 1 ? 'a room' : `${roomsWanted} rooms`} to continue.`
      : capacity < guests
        ? `These rooms sleep ${capacity}; you need space for ${guests} guest${guests === 1 ? '' : 's'}.`
        : selected.length > guests
          ? 'Each room needs at least one guest.'
          : '';

  function onContinue() {
    if (problem) return;
    const qs = new URLSearchParams({
      checkIn,
      checkOut,
      guests: String(guests),
      rooms: selected.join(','),
    });
    // Hotel booking flow (Farah): /hotels/[id]/book
    router.push(`/hotels/${hotelId}/book?${qs.toString()}`);
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {rooms.map((room) => {
          const isOn = selected.includes(room._id);
          const disabled = !isOn && atLimit;
          return (
            <button
              key={room._id}
              type="button"
              onClick={() => toggle(room._id)}
              disabled={disabled}
              aria-pressed={isOn}
              className="text-left disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Card
                className={cn(
                  'h-full space-y-2 transition-colors',
                  isOn
                    ? 'border-primary-500 ring-2 ring-primary-200'
                    : 'hover:border-primary-300',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold capitalize text-text">
                      {room.type}
                    </p>
                    <p className="text-xs text-text-muted">
                      Room {room.roomNumber}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-full border',
                      isOn
                        ? 'border-primary-600 bg-primary-600 text-text-inverse'
                        : 'border-border',
                    )}
                  >
                    {isOn && <Check className="h-4 w-4" />}
                  </span>
                </div>
                <div className="flex gap-4 text-sm text-text-muted">
                  <span className="flex items-center gap-1">
                    <BedDouble className="h-4 w-4" />
                    {room.beds} bed{room.beds === 1 ? '' : 's'}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="h-4 w-4" />
                    Sleeps {room.maxOccupancy}
                  </span>
                </div>
                <p className="text-xl font-bold text-primary-700">
                  {money(room.pricePerNight)}
                  <span className="text-sm font-normal text-text-muted">
                    {' '}
                    / night
                  </span>
                </p>
              </Card>
            </button>
          );
        })}
      </div>

      <Card className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1 text-sm">
          <p className="text-text">
            {selected.length} room{selected.length === 1 ? '' : 's'} selected
            {roomsWanted > 0 && ` (you asked for ${roomsWanted})`} · sleeps{' '}
            {capacity} · {guests} guest{guests === 1 ? '' : 's'}
          </p>
          {selected.length > 0 && (
            <p className="text-text-muted">
              {money(perNight)} / night × {nights} night
              {nights === 1 ? '' : 's'} ={' '}
              <span className="font-semibold text-text">
                {money(perNight * nights)}
              </span>
            </p>
          )}
          {atLimit && (
            <p className="text-xs text-text-muted">
              A booking can include at most {MAX_ROOMS_PER_BOOKING} rooms.
            </p>
          )}
          {problem && <p className="text-xs text-danger">{problem}</p>}
        </div>
        <Button size="lg" onClick={onContinue} disabled={!!problem}>
          Select rooms
        </Button>
      </Card>
    </div>
  );
}
