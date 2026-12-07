'use client';

import { useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { moderatorHotelApi } from '@/lib/api/moderator-hotel';
import { price } from '@/lib/hotelBookingFormat';
import { formatDay, useKeyedLoad, useMyHotel } from '@/lib/moderator-hotel';
import type { HotelBookingStatus } from '@/types/hotel-bookings';
import type { HotelReservation, Paginated, ReservationFilters } from '@/types/moderator-hotel';

const STATUSES: HotelBookingStatus[] = ['Pending Payment', 'Confirmed', 'Completed', 'Cancelled', 'Expired'];

const guestOf = (r: HotelReservation) =>
  r.userId && typeof r.userId === 'object' ? r.userId : { name: 'Deleted account', email: '' };

const roomLabel = (room: HotelReservation['rooms'][number]) =>
  room.roomId && typeof room.roomId === 'object' ? `${room.roomId.roomNumber} · ${room.roomId.type}` : 'Deleted room';

// HTL-22: every reservation of the moderator's hotel, filtered by status and stay dates
export default function HotelReservationsPage() {
  const { hotel, loading: hotelLoading, error: hotelError } = useMyHotel();
  const [filters, setFilters] = useState<ReservationFilters>({ status: '', from: '', to: '', page: 1 });
  const [draft, setDraft] = useState({ status: '', from: '', to: '' });
  const [formError, setFormError] = useState('');
  const { data, loading, error } = useKeyedLoad<Paginated<HotelReservation>>(
    hotel ? `${hotel._id}:${JSON.stringify(filters)}` : null,
    () => moderatorHotelApi.listReservations(hotel!._id, filters),
  );

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.from && draft.to && draft.to <= draft.from) {
      setFormError('"To" must be after "From".');
      return;
    }
    setFormError('');
    setFilters({ ...draft, status: draft.status as HotelBookingStatus | '', page: 1 });
  };

  const reset = () => {
    setDraft({ status: '', from: '', to: '' });
    setFilters({ status: '', from: '', to: '', page: 1 });
  };

  const failed = hotelError || formError || error;
  const filtered = !!(filters.status || filters.from || filters.to);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">Reservations</h1>
        <p className="text-sm text-text-muted">Bookings of your hotel, earliest check-in first.</p>
      </div>

      <Card>
        <form onSubmit={apply} className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]" noValidate>
          <Select
            label="Status"
            name="status"
            value={draft.status}
            onChange={(e) => setDraft({ ...draft, status: e.target.value })}
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Input
            label="Staying on or after"
            name="from"
            type="date"
            value={draft.from}
            onChange={(e) => setDraft({ ...draft, from: e.target.value })}
          />
          <Input
            label="Checking in before"
            name="to"
            type="date"
            value={draft.to}
            onChange={(e) => setDraft({ ...draft, to: e.target.value })}
          />
          <div className="flex gap-2">
            <Button type="submit">Filter</Button>
            {filtered && (
              <Button type="button" variant="secondary" onClick={reset}>
                Reset
              </Button>
            )}
          </div>
        </form>
      </Card>

      {failed ? (
        <Card className="text-sm text-danger">{failed}</Card>
      ) : (hotelLoading || loading) && !data ? (
        <Card className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8" />
          ))}
        </Card>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title={filtered ? 'No reservations match these filters' : 'No reservations yet'}
          description={filtered ? 'Try another status or date range.' : 'Bookings guests make will appear here.'}
        />
      ) : data ? (
        <>
          <Card className="overflow-x-auto p-0">
            <table className="table-fit w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Guest</th>
                  <th className="px-4 py-3 font-medium">Rooms</th>
                  <th className="px-4 py-3 font-medium">Check-in</th>
                  <th className="px-4 py-3 font-medium">Check-out</th>
                  <th className="px-4 py-3 font-medium">Guests</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className={loading ? 'opacity-60' : undefined}>
                {data.items.map((r) => {
                  const guest = guestOf(r);
                  return (
                    <tr key={r._id} className="border-b border-border-subtle align-top last:border-0">
                      <td className="px-4 py-3 font-mono text-xs font-medium text-text">{r.reference}</td>
                      <td className="px-4 py-3">
                        <div className="text-text">{guest.name}</div>
                        {guest.email && <div className="wrap-anywhere text-xs text-text-muted">{guest.email}</div>}
                      </td>
                      <td className="px-4 py-3 text-text-muted">
                        {r.rooms.map((room, i) => (
                          <div key={i}>
                            {roomLabel(room)}
                            <span className="text-xs">
                              {' '}
                              ({room.adults} adult{room.adults === 1 ? '' : 's'}
                              {room.childrenAges.length > 0 &&
                                `, ${room.childrenAges.length} child${room.childrenAges.length === 1 ? '' : 'ren'}`}
                              )
                            </span>
                          </div>
                        ))}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-text-muted">{formatDay(r.checkIn)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-text-muted">
                        {formatDay(r.checkOut)}
                        <div className="text-xs">
                          {r.nights} night{r.nights === 1 ? '' : 's'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-text-muted">{r.guests}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-text">
                        {price(r.totalPrice, r.currency)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
          <p className="text-sm text-text-muted">
            {data.total} reservation{data.total === 1 ? '' : 's'}
          </p>
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            onChange={(page) => setFilters((f) => ({ ...f, page }))}
          />
        </>
      ) : null}
    </div>
  );
}
