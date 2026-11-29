'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { MAX_ROOMS_PER_BOOKING, todayIso } from '@/lib/hotelFormat';

interface StayFormProps {
  hotelId: string;
  checkIn?: string;
  checkOut?: string;
  guests?: string;
  rooms?: string;
}

// Picks the stay on the details page; the server page then loads available rooms for it
export function StayForm({ hotelId, ...initial }: StayFormProps) {
  const router = useRouter();
  const [form, setForm] = useState({
    checkIn: initial.checkIn ?? '',
    checkOut: initial.checkOut ?? '',
    guests: initial.guests ?? '2',
    rooms: initial.rooms ?? '1',
  });
  const [error, setError] = useState('');

  const set = (k: keyof typeof form) => (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const guests = Number(form.guests);
    const rooms = Number(form.rooms);
    const msg =
      !form.checkIn || !form.checkOut
        ? 'Choose check-in and check-out dates.'
        : form.checkIn < todayIso()
          ? 'Check-in cannot be in the past.'
          : form.checkOut <= form.checkIn
            ? 'Check-out must be after check-in.'
            : !Number.isInteger(guests) || guests < 1
              ? 'Guests must be at least 1.'
              : !Number.isInteger(rooms) ||
                  rooms < 1 ||
                  rooms > MAX_ROOMS_PER_BOOKING
                ? `Rooms must be between 1 and ${MAX_ROOMS_PER_BOOKING}.`
                : rooms > guests
                  ? 'Each room needs at least one guest.'
                  : '';
    setError(msg);
    if (msg) return;
    router.push(`/hotels/${hotelId}?${new URLSearchParams(form).toString()}`, {
      scroll: false,
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid grid-cols-1 gap-4 md:grid-cols-5"
    >
      <Input
        label="Check-in"
        name="checkIn"
        type="date"
        min={todayIso()}
        value={form.checkIn}
        onChange={set('checkIn')}
      />
      <Input
        label="Check-out"
        name="checkOut"
        type="date"
        min={form.checkIn || todayIso()}
        value={form.checkOut}
        onChange={set('checkOut')}
      />
      <Input
        label="Guests"
        name="guests"
        type="number"
        min={1}
        value={form.guests}
        onChange={set('guests')}
      />
      <Input
        label="Rooms"
        name="rooms"
        type="number"
        min={1}
        max={MAX_ROOMS_PER_BOOKING}
        value={form.rooms}
        onChange={set('rooms')}
      />
      <div className="flex items-end">
        <Button type="submit" variant="secondary" className="w-full">
          <CalendarDays className="h-4 w-4" />
          Check availability
        </Button>
      </div>
      {error && <p className="text-sm text-danger md:col-span-5">{error}</p>}
    </form>
  );
}
