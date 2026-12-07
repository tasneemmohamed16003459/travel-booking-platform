import Link from 'next/link';
import { CalendarCheck, CalendarClock, CalendarX2, Hotel, TimerOff } from 'lucide-react';
import { BookingCard } from '@/components/hotel-booking/BookingCard';
import { PageLinks } from '@/components/hotel-booking/PageLinks';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { hotelBookingsApi } from '@/lib/api/hotel-bookings';
import { serverAuth } from '@/lib/api/server';
import { orNotFound } from '@/lib/hotelBookingServer';
import { cn } from '@/lib/utils';
import type { HotelBookingList } from '@/types/hotel-bookings';

type Tab = keyof HotelBookingList;

const TABS: { key: Tab; label: string; empty: string; icon: typeof Hotel }[] = [
  { key: 'upcoming', label: 'Upcoming', empty: 'No upcoming stays. Your next trip starts with a search.', icon: CalendarClock },
  { key: 'past', label: 'Past', empty: 'Completed stays appear here after check-out, ready for your review.', icon: CalendarCheck },
  { key: 'cancelled', label: 'Cancelled', empty: 'You have not cancelled any hotel bookings.', icon: CalendarX2 },
  { key: 'expired', label: 'Expired', empty: 'Holds that ran out before payment appear here.', icon: TimerOff },
];

interface PageProps {
  searchParams: Promise<{ tab?: string; page?: string }>;
}

/**
 * HTL-20: my hotel bookings grouped as Upcoming / Past / Cancelled (+ Expired), 10 per page
 * (GEN-05), with empty states (GEN-04). Dynamic SSR: the list is per user and changes
 * often, so it is rendered on each request with the user's cookie. Tabs and pages are links
 * (?tab=&page=), so this page ships no client JavaScript of its own.
 */
export default async function HotelBookingsPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const tab: Tab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as Tab) : 'upcoming';
  const page = Math.max(1, Number(sp.page) || 1);
  const auth = await serverAuth();
  const data = await orNotFound(() => hotelBookingsApi.list(page, auth), `/bookings/hotels?tab=${tab}&page=${page}`);
  const group = data[tab];
  const current = TABS.find((t) => t.key === tab)!;
  const href = (t: Tab, p = 1) => `/bookings/hotels?tab=${t}${p > 1 ? `&page=${p}` : ''}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">My hotel bookings</h1>
        <Link href="/hotels/search"><Button size="sm" variant="secondary">Book a hotel</Button></Link>
      </div>

      <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Booking groups">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={href(t.key)}
            aria-current={t.key === tab ? 'page' : undefined}
            className={cn(
              'inline-flex h-9 shrink-0 items-center rounded px-3 text-sm font-medium transition-colors',
              t.key === tab
                ? 'bg-primary-500 text-text-inverse shadow-card'
                : 'border border-border-strong bg-surface text-primary-700 hover:bg-primary-50',
            )}
          >
            {t.label} ({data[t.key].total})
          </Link>
        ))}
      </nav>

      {group.items.length === 0 ? (
        <EmptyState
          icon={current.icon}
          title={page > 1 ? 'No more bookings on this page' : `No ${current.label.toLowerCase()} bookings`}
          description={page > 1 ? 'Go back to the first page.' : current.empty}
          action={
            page > 1 ? (
              <Link href={href(tab)}><Button variant="secondary">First page</Button></Link>
            ) : tab === 'upcoming' ? (
              <Link href="/hotels/search"><Button>Search hotels</Button></Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {group.items.map((b) => (
            <BookingCard
              key={b._id}
              booking={b}
              actions={
                // HTL-23: the review button appears only for Completed stays
                b.status === 'Completed' ? (
                  <Link href={`/bookings/hotels/${b._id}/review`}><Button size="sm">Write review</Button></Link>
                ) : undefined
              }
            />
          ))}
        </div>
      )}

      <PageLinks page={group.page} totalPages={group.totalPages} href={(p) => href(tab, p)} />
    </div>
  );
}
