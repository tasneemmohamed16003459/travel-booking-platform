/**
 * ITN-03: my itineraries, most recently updated first, 10 per page (GEN-05).
 * Rendering: Dynamic SSR. The list is private to the logged-in user (read with their
 * httpOnly cookie on the server) and changes whenever they edit, so it is rendered on every
 * request and never cached. Pages are plain links (?page=), so no client JS is needed here.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarDays, Globe2, Lock, Map, Plus } from 'lucide-react';
import { PageLinks } from '@/components/hotel-booking/PageLinks';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { addDays, countryName, dateRange, formatDate, plural } from '@/lib/itineraryFormat';
import { loadMyItineraries } from '@/lib/itineraryServer';

export const metadata: Metadata = { title: 'My itineraries' };

interface PageProps {
  searchParams: Promise<{ page?: string }>;
}

export default async function MyItinerariesPage({ searchParams }: PageProps) {
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const data = await loadMyItineraries(page);
  const newButton = (
    <Link href="/itineraries/new">
      <Button size="sm"><Plus className="h-4 w-4" /> New itinerary</Button>
    </Link>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-text">My itineraries</h1>
        {newButton}
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          icon={Map}
          title={page > 1 ? 'No itineraries on this page' : 'No itineraries yet'}
          description={
            page > 1
              ? 'Go back to the first page.'
              : 'Plan a trip day by day, or clone a public itinerary to start from someone else’s plan.'
          }
          action={
            page > 1 ? (
              <Link href="/itineraries"><Button variant="secondary">First page</Button></Link>
            ) : (
              <div className="flex flex-wrap justify-center gap-2">
                {newButton}
                <Link href="/itineraries/public"><Button size="sm" variant="secondary">Browse public itineraries</Button></Link>
              </div>
            )
          }
        />
      ) : (
        <>
          <ul className="space-y-3">
            {data.items.map((it) => {
              const end = it.dayCount ? addDays(it.startDate, it.dayCount - 1) : null;
              return (
                <li key={it._id}>
                  <Link href={`/itineraries/${it._id}`} className="block">
                    <Card className="flex flex-col gap-2 transition-shadow hover:shadow-elevated sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <p className="truncate text-lg font-semibold text-text">{it.title}</p>
                        <p className="text-sm text-text-muted">
                          {it.countries.map(countryName).join(', ')}
                        </p>
                        <p className="flex items-center gap-1 text-xs text-text-muted">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {dateRange(it.startDate.slice(0, 10), end)} · {plural(it.dayCount, 'day')}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
                        {it.visibility === 'public' ? (
                          <Badge tone="success"><Globe2 className="mr-1 h-3 w-3" />Public</Badge>
                        ) : (
                          <Badge><Lock className="mr-1 h-3 w-3" />Private</Badge>
                        )}
                        <span className="text-xs text-text-subtle">
                          Updated {formatDate(it.updatedAt, false)}
                        </span>
                      </div>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
          <PageLinks
            page={data.page}
            totalPages={data.totalPages}
            href={(p) => (p > 1 ? `/itineraries?page=${p}` : '/itineraries')}
          />
        </>
      )}
    </div>
  );
}
