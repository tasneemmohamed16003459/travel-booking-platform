'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { CreateRoomInput } from '@/types/moderator-hotel';

export interface RoomFormValues extends CreateRoomInput {
  // Only on create: an optional first bookable range (HTL-04)
  openFrom?: string;
  openUntil?: string;
}

interface Props {
  mode: 'create' | 'edit';
  initial?: Partial<CreateRoomInput>;
  busy: boolean;
  submitLabel: string;
  onSubmit: (values: RoomFormValues) => void;
}

type Field = 'roomNumber' | 'type' | 'beds' | 'maxOccupancy' | 'pricePerNight' | 'openUntil';

// HTL-03 (create) and HTL-05 (edit). Room number and type identify the room, so the
// backend only lets beds, occupancy and price change after it is created.
export function RoomForm({ mode, initial, busy, submitLabel, onSubmit }: Props) {
  const [roomNumber, setRoomNumber] = useState(initial?.roomNumber ?? '');
  const [type, setType] = useState(initial?.type ?? '');
  const [beds, setBeds] = useState(initial?.beds !== undefined ? String(initial.beds) : '1');
  const [maxOccupancy, setMaxOccupancy] = useState(
    initial?.maxOccupancy !== undefined ? String(initial.maxOccupancy) : '2',
  );
  const [price, setPrice] = useState(initial?.pricePerNight !== undefined ? String(initial.pricePerNight) : '');
  const [openFrom, setOpenFrom] = useState('');
  const [openUntil, setOpenUntil] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: Partial<Record<Field, string>> = {};
    const nBeds = Number(beds);
    const nOcc = Number(maxOccupancy);
    const nPrice = Number(price);
    if (mode === 'create' && !roomNumber.trim()) e.roomNumber = 'Enter a room number or name.';
    if (mode === 'create' && !type.trim()) e.type = 'Enter the room type, e.g. Deluxe Double.';
    if (!Number.isInteger(nBeds) || nBeds < 1) e.beds = 'At least 1 bed (whole number).';
    if (!Number.isInteger(nOcc) || nOcc < 1) e.maxOccupancy = 'At least 1 guest (whole number).';
    if (price === '' || !Number.isFinite(nPrice) || nPrice <= 0) e.pricePerNight = 'The price must be greater than 0.';
    if (mode === 'create' && (openFrom || openUntil)) {
      if (!openFrom || !openUntil) e.openUntil = 'Fill both dates, or leave both empty.';
      else if (openUntil <= openFrom) e.openUntil = 'The end date must be after the start date.';
    }
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    onSubmit({
      roomNumber: roomNumber.trim(),
      type: type.trim(),
      beds: nBeds,
      maxOccupancy: nOcc,
      pricePerNight: nPrice,
      openFrom: openFrom || undefined,
      openUntil: openUntil || undefined,
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Room number or name"
          name="roomNumber"
          value={roomNumber}
          error={errors.roomNumber}
          disabled={mode === 'edit'}
          hint={mode === 'edit' ? 'Cannot be changed' : 'Must be unique in your hotel'}
          onChange={(e) => setRoomNumber(e.target.value)}
        />
        <Input
          label="Room type"
          name="type"
          placeholder="Deluxe Double"
          value={type}
          error={errors.type}
          disabled={mode === 'edit'}
          hint={mode === 'edit' ? 'Cannot be changed' : undefined}
          onChange={(e) => setType(e.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Input
          label="Beds"
          name="beds"
          type="number"
          min={1}
          step={1}
          value={beds}
          error={errors.beds}
          onChange={(e) => setBeds(e.target.value)}
        />
        <Input
          label="Max guests"
          name="maxOccupancy"
          type="number"
          min={1}
          step={1}
          value={maxOccupancy}
          error={errors.maxOccupancy}
          onChange={(e) => setMaxOccupancy(e.target.value)}
        />
        <Input
          label="Price per night"
          name="pricePerNight"
          type="number"
          min={0.01}
          step="0.01"
          value={price}
          error={errors.pricePerNight}
          hint={mode === 'edit' ? 'Existing reservations keep the price they were booked at' : undefined}
          onChange={(e) => setPrice(e.target.value)}
        />
      </div>

      {mode === 'create' && (
        <fieldset className="rounded border border-border-subtle p-4">
          <legend className="px-1 text-sm font-medium text-text">First bookable dates (optional)</legend>
          <p className="mb-3 text-xs text-text-muted">
            Guests can only book the room on dates you open. You can add more ranges later on the Availability page.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="From (first night)"
              name="openFrom"
              type="date"
              value={openFrom}
              onChange={(e) => setOpenFrom(e.target.value)}
            />
            <Input
              label="Until (check-out day, not included)"
              name="openUntil"
              type="date"
              value={openUntil}
              min={openFrom || undefined}
              error={errors.openUntil}
              onChange={(e) => setOpenUntil(e.target.value)}
            />
          </div>
        </fieldset>
      )}

      <div>
        <Button type="submit" loading={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
