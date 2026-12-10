'use client';

import { useEffect, useState } from 'react';
import { CalendarCheck, Filter, Hotel, Plane } from 'lucide-react';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { ApiError } from '@/lib/api/client';
import { adminApi } from '@/lib/api/admin';
import { formatDate, formatMoney } from '@/lib/utils';
import type { AdminBooking, AdminBookingsPage, BookingStatus, BookingType } from '@/types/admin';

const STATUSES: BookingStatus[] = ['Pending Payment', 'Confirmed', 'Completed', 'Cancelled', 'Expired'];

const emptyFilters = {
  type: '' as BookingType | '',
  status: '' as BookingStatus | '',
  from: '',
  to: '',
};

// What was booked: the hotel name, or the flight route (first origin -> last destination)
function bookingSummary(booking: AdminBooking): string {
  if (booking.type === 'hotel') {
    const hotel = booking.details.hotel?.name ?? 'Hotel';
    const nights = booking.details.nights;
    return nights ? `${hotel} · ${nights} night${nights === 1 ? '' : 's'}` : hotel;
  }
  const segments = booking.details.segments ?? [];
  if (!segments.length) return 'Flight';
  const from = segments[0].origin?.iataCode ?? '?';
  const to = segments[segments.length - 1].destination?.iataCode ?? '?';
  const flight = segments[0].flightNumber ? ` · ${segments[0].flightNumber}` : '';
  return `${from} → ${to}${flight}`;
}

// ACC-17: every hotel and flight booking on the platform, newest first
export default function AdminBookingsPage() {
  // What is in the filter boxes, and what was last applied
  const [draft, setDraft] = useState(emptyFilters);
  const [filters, setFilters] = useState(emptyFilters);
  const [dateError, setDateError] = useState<string | undefined>();
  const [page, setPage] = useState(1);

  const [result, setResult] = useState<{
    key: string;
    data?: AdminBookingsPage;
    error?: string;
  } | null>(null);
  const key = `${page}|${filters.type}|${filters.status}|${filters.from}|${filters.to}`;

  useEffect(() => {
    let cancelled = false;
    adminApi
      .listBookings({ page, ...filters })
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            key,
            error: err instanceof ApiError ? err.message : 'Could not load bookings.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, page, filters]);

  const loading = result?.key !== key;
  const data = result?.data ?? null;
  const error = !loading ? result?.error : undefined;

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    // GEN-02: catch an impossible range before asking the backend
    if (draft.from && draft.to && draft.from > draft.to) {
      setDateError('"From" must be on or before "To".');
      return;
    }
    setDateError(undefined);
    setPage(1);
    setFilters(draft);
  };

  const clear = () => {
    setDraft(emptyFilters);
    setFilters(emptyFilters);
    setDateError(undefined);
    setPage(1);
  };

  const hasFilters = !!(filters.type || filters.status || filters.from || filters.to);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">Bookings</h1>
        <p className="text-sm text-text-muted">
          Every hotel and flight booking on the platform, newest first.
        </p>
      </div>

      {/* Filters */}
      <Card>
        <form
          onSubmit={apply}
          className="grid gap-4 sm:grid-cols-2 sm:items-end xl:grid-cols-[1fr_1fr_1fr_1fr_auto_auto]"
        >
          <Select
            label="Type"
            name="type"
            value={draft.type}
            onChange={(e) => setDraft((d) => ({ ...d, type: e.target.value as BookingType | '' }))}
          >
            <option value="">Hotels and flights</option>
            <option value="hotel">Hotels</option>
            <option value="flight">Flights</option>
          </Select>
          <Select
            label="Status"
            name="status"
            value={draft.status}
            onChange={(e) =>
              setDraft((d) => ({ ...d, status: e.target.value as BookingStatus | '' }))
            }
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Input
            label="Trip starts from"
            name="from"
            type="date"
            value={draft.from}
            onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
            error={dateError}
          />
          <Input
            label="Trip starts to"
            name="to"
            type="date"
            value={draft.to}
            onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
          />
          <Button type="submit">
            <Filter className="h-4 w-4" />
            Apply
          </Button>
          <Button type="button" variant="ghost" onClick={clear} disabled={!hasFilters}>
            Clear
          </Button>
        </form>
      </Card>

      {/* Results */}
      {error ? (
        <Card className="text-sm text-danger">{error}</Card>
      ) : loading && !data ? (
        <Card className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8" />
          ))}
        </Card>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title={hasFilters ? 'No bookings match these filters' : 'No bookings yet'}
          description={
            hasFilters
              ? 'Try another type, status or date range.'
              : 'Hotel and flight bookings will appear here once customers book.'
          }
        />
      ) : data ? (
        <>
          <Card className="overflow-x-auto p-0">
            <table className="table-fit w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Booking</th>
                  <th className="px-4 py-3 font-medium">Dates</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Booked on</th>
                </tr>
              </thead>
              <tbody className={loading ? 'opacity-60' : undefined}>
                {data.items.map((booking) => (
                  <tr
                    key={`${booking.type}-${booking.bookingId}`}
                    className="border-b border-border-subtle align-top last:border-0"
                  >
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs text-text">{booking.reference}</div>
                      <Badge tone="neutral" className="mt-1 gap-1 whitespace-nowrap">
                        {booking.type === 'hotel' ? (
                          <Hotel className="h-3 w-3" />
                        ) : (
                          <Plane className="h-3 w-3" />
                        )}
                        {booking.type === 'hotel' ? 'Hotel' : 'Flight'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-text">{booking.user?.name ?? 'Deleted user'}</div>
                      {booking.user && (
                        <div className="wrap-anywhere text-xs text-text-muted">{booking.user.email}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-text">{bookingSummary(booking)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-text-muted">
                      {formatDate(booking.startDate)}
                      {booking.endDate && booking.endDate !== booking.startDate
                        ? ` – ${formatDate(booking.endDate)}`
                        : ''}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-text">
                      {formatMoney(booking.totalPrice, booking.currency || 'USD')}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge status={booking.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-text-muted">
                      {formatDate(booking.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <p className="text-sm text-text-muted">
            {data.total} booking{data.total === 1 ? '' : 's'}
            {data.availableTypes.length === 1 &&
              ` · only ${data.availableTypes[0]} bookings are connected so far`}
          </p>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      ) : null}
    </div>
  );
}