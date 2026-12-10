'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BedDouble, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ApiError } from '@/lib/api/client';
import { hotelBookingsApi } from '@/lib/api/hotel-bookings';
import { errorText } from '@/lib/errors';
import { forgetHold, plural, price, qs, readHoldCookie, rememberHold } from '@/lib/hotelBookingFormat';
import type { HotelRoom } from '@/types/hotels';
import type { GuestAssignment } from '@/types/hotel-bookings';

const CHILD_AGES = Array.from({ length: 18 }, (_, i) => i); // 0-17 (HTL-16)

type Row = { roomId: string; adults: number; childrenAges: (number | '')[] };

interface GuestFormProps {
  hotelId: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  currency: string;
  rooms: HotelRoom[];
  guests: number;
  /** Guests from the hold the user came back from, to start from what they had. */
  initial?: GuestAssignment[];
}

// Spread the searched number of guests as adults: one per room first, then fill rooms up
function spread(rooms: HotelRoom[], guests: number): Row[] {
  const rows = rooms.map((r) => ({ roomId: r._id, adults: 1, childrenAges: [] as (number | '')[] }));
  let left = guests - rows.length;
  for (let i = 0; left > 0 && i < rooms.length; i++) {
    const add = Math.min(left, rooms[i].maxOccupancy - 1);
    rows[i].adults += add;
    left -= add;
  }
  return rows;
}

function Stepper({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm">{label}</span>
      <div className="flex items-center gap-2">
        <Button type="button" size="sm" variant="secondary" aria-label={`Fewer ${label.toLowerCase()}`}
          disabled={value <= min} onClick={() => onChange(value - 1)}>
          <Minus className="h-4 w-4" />
        </Button>
        <span className="w-6 text-center tabular-nums" aria-live="polite">{value}</span>
        <Button type="button" size="sm" variant="secondary" aria-label={`More ${label.toLowerCase()}`}
          disabled={value >= max} onClick={() => onChange(value + 1)}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// HTL-16: adults and children (ages 0-17) per room, within each room's occupancy
export function GuestForm({ hotelId, checkIn, checkOut, nights, currency, rooms, guests, initial }: GuestFormProps) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => {
    const fromHold = rooms.map((r) => initial?.find((a) => a.roomId === r._id));
    return fromHold.every(Boolean)
      ? fromHold.map((a) => ({ roomId: a!.roomId, adults: a!.adults, childrenAges: [...a!.childrenAges] }))
      : spread(rooms, guests);
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);

  const update = (i: number, change: Partial<Row>) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...change } : r)));

  const roomProblem = (room: HotelRoom, row: Row) => {
    const count = row.adults + row.childrenAges.length;
    if (count < 1) return 'Each room needs at least one guest.';
    if (count > room.maxOccupancy) return `This room sleeps at most ${room.maxOccupancy}.`;
    if (row.childrenAges.some((a) => a === '')) return "Choose each child's age.";
    return '';
  };
  const problems = rooms.map((room, i) => roomProblem(room, rows[i]));
  const totalAdults = rows.reduce((s, r) => s + r.adults, 0);
  const totalGuests = rows.reduce((s, r) => s + r.adults + r.childrenAges.length, 0);
  const formProblem = totalAdults < 1 ? 'At least one adult is required for the reservation.' : problems.find(Boolean) ?? '';
  const perNight = rooms.reduce((s, r) => s + r.pricePerNight, 0);
  const roomsHref = `/hotels/${hotelId}/book?${qs({ checkIn, checkOut, guests: totalGuests, rooms: rooms.map((r) => r._id).join(',') })}`;

  async function holdRooms() {
    if (formProblem || busy) return;
    setBusy(true);
    setError('');
    setConflict(false);
    try {
      // The guest came back from the summary: end the old hold first, so the same rooms
      // can be held again right away (HTL-18)
      const previous = readHoldCookie();
      if (previous?.hotelId === hotelId) {
        await hotelBookingsApi.release(previous.bookingId).catch(() => undefined);
        forgetHold();
      }
      const booking = await hotelBookingsApi.hold({
        hotelId,
        checkIn,
        checkOut,
        guestAssignments: rows.map((r) => ({
          roomId: r.roomId,
          adults: r.adults,
          childrenAges: r.childrenAges.map(Number),
        })),
      });
      rememberHold(hotelId, booking._id);
      // The summary only reads the booking by id, so refreshing it never creates a second hold
      router.push(`/hotels/${hotelId}/book/summary?booking=${booking._id}`);
    } catch (e) {
      setError(errorText(e));
      setConflict(e instanceof ApiError && e.status === 409);
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        {rooms.map((room, i) => {
          const row = rows[i];
          const count = row.adults + row.childrenAges.length;
          return (
            <Card key={room._id} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-1 font-semibold capitalize">
                    <BedDouble className="h-4 w-4" /> {room.type} · Room {room.roomNumber}
                  </p>
                  <p className="text-xs text-text-muted">
                    Sleeps {room.maxOccupancy} · {price(room.pricePerNight, currency)} / night
                  </p>
                </div>
                <span className={count > room.maxOccupancy ? 'text-sm text-danger' : 'text-sm text-text-muted'}>
                  {count} / {room.maxOccupancy} guests
                </span>
              </div>
              <Stepper label="Adults" value={row.adults} min={0} max={room.maxOccupancy}
                onChange={(n) => update(i, { adults: n })} />
              <Stepper label="Children (0-17)" value={row.childrenAges.length} min={0} max={room.maxOccupancy}
                onChange={(n) =>
                  update(i, {
                    childrenAges: n > row.childrenAges.length
                      ? [...row.childrenAges, '']
                      : row.childrenAges.slice(0, n),
                  })
                } />
              {row.childrenAges.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {row.childrenAges.map((age, c) => (
                    <label key={c} className="flex flex-col gap-1 text-xs text-text-muted">
                      Child {c + 1} age
                      <select
                        className="h-10 rounded border border-border-strong bg-surface px-2 text-sm text-text focus:border-primary-500"
                        value={age}
                        aria-invalid={age === ''}
                        onChange={(e) =>
                          update(i, {
                            childrenAges: row.childrenAges.map((a, k) =>
                              k === c ? (e.target.value === '' ? '' : Number(e.target.value)) : a,
                            ),
                          })
                        }
                      >
                        <option value="">Age</option>
                        {CHILD_AGES.map((a) => (
                          <option key={a} value={a}>{a === 0 ? 'Under 1' : a}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              )}
              {problems[i] && <p className="text-sm text-danger">{problems[i]}</p>}
            </Card>
          );
        })}
      </div>

      <Card className="h-fit space-y-3 lg:sticky lg:top-6">
        <h2 className="font-semibold">Price</h2>
        <div className="space-y-1 text-sm">
          <p className="flex justify-between"><span className="text-text-muted">{plural(rooms.length, 'room')} per night</span><span>{price(perNight, currency)}</span></p>
          <p className="flex justify-between"><span className="text-text-muted">× {plural(nights, 'night')}</span><span className="text-lg font-bold text-primary-700">{price(perNight * nights, currency)}</span></p>
          <p className="text-xs text-text-muted">{plural(totalGuests, 'guest')} · {plural(totalAdults, 'adult')}</p>
        </div>
        <p className="rounded border border-border bg-surface-muted p-3 text-xs text-text-muted">
          When you continue, these rooms are held for you for <strong>10 minutes</strong> while you review and pay.
        </p>
        {formProblem && <p className="text-sm text-danger">{formProblem}</p>}
        {error && (
          <div className="space-y-1 text-sm text-danger" role="alert">
            <p>{error}</p>
            {conflict && <Link className="font-medium text-primary-700 underline" href={roomsHref}>Choose other rooms</Link>}
          </div>
        )}
        <Button size="lg" className="w-full" loading={busy} disabled={!!formProblem} onClick={holdRooms}>
          Hold rooms and review
        </Button>
        <Link href={roomsHref} className="block text-center text-sm text-primary-700 underline">Change rooms</Link>
      </Card>
    </div>
  );
}
