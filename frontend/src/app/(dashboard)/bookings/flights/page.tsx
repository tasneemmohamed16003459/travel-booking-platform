'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { RouteLine, Ticket } from '@/components/ui/Ticket';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { flightBookingsApi } from '@/lib/api/flight-bookings';
import { formatLocal } from '@/lib/format';
import { errorText } from '@/lib/errors';
import type { BookingList } from '@/types/flight-bookings';

type Tab = 'upcoming' | 'past' | 'cancelled' | 'expired';
const TABS: { key: Tab; label: string }[] = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'expired', label: 'Expired' },
];

export default function FlightBookingsPage() {
  const [tab, setTab] = useState<Tab>('upcoming');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<BookingList | null>(null);
  const [error, setError] = useState('');
  const [now] = useState(() => Date.now());

  useEffect(() => {
    flightBookingsApi.list(page).then(setData).catch((e) => setError(errorText(e)));
  }, [page]);

  if (error) return <p className="text-danger">{error}</p>;
  if (!data) return (
    <div className="space-y-4" role="status" aria-label="Loading your bookings">
      <SkeletonCard />
      <SkeletonCard />
    </div>
  );

  const group = data[tab];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">My flight bookings</h1>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button key={t.key} size="sm" variant={tab === t.key ? 'primary' : 'secondary'} onClick={() => setTab(t.key)}>
            {t.label} ({data[t.key].total})
          </Button>
        ))}
      </div>

      {group.items.length === 0 && (
        <Card className="text-center text-sm text-text-muted">
          No {tab} flight bookings.{' '}
          {tab === 'upcoming' && <Link className="text-primary-700 underline" href="/flights/search">Search flights</Link>}
        </Card>
      )}

      {group.items.map((b) => {
        const first = b.segments[0];
        const canResume = b.status === 'Pending Payment' && new Date(b.holdExpiresAt).getTime() > now;
        return (
          <Ticket
            key={b._id}
            stub={
              <>
                <div>
                  <p className="text-xs text-text-muted">Total</p>
                  <p className="text-xl font-bold">{b.currency} {b.totalPrice.toFixed(2)}</p>
                  <p className="text-xs text-text-muted">{b.passengers.length} passenger(s)</p>
                </div>
                <div className="flex flex-wrap gap-2 @2xl:flex-col">
                  {canResume && (
                    <Link href={`/flights/${first.flight}/book/payment?booking=${b._id}`}>
                      <Button size="sm" className="w-full">Continue to payment</Button>
                    </Link>
                  )}
                  <Link href={`/bookings/flights/${b._id}`}>
                    <Button size="sm" variant="secondary" className="w-full">View details</Button>
                  </Link>
                </div>
              </>
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-text-muted">
                Reference <span className="font-semibold text-text">{b.bookingReference}</span>
              </p>
              <StatusBadge status={b.status} />
            </div>
            {b.segments.map((s) => (
              <RouteLine
                key={s.flight}
                from={s.origin.iataCode}
                to={s.destination.iataCode}
                departs={formatLocal(s.departureTime, s.origin.timezone).split(' ')}
                arrives={formatLocal(s.arrivalTime, s.destination.timezone).split(' ')}
                label={`${s.airlineName} ${s.flightNumber}`}
              />
            ))}
          </Ticket>
        );
      })}

      {group.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-sm text-text-muted">Page {page} of {group.totalPages}</span>
          <Button size="sm" variant="secondary" disabled={page >= group.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}
    </div>
  );
}