/**
 * ITN-21: confirm, then clone a public itinerary into my account.
 * Rendering: protected route (middleware sends visitors without a session to /login and
 * back here afterwards). The page itself only shows what will be copied, using the same
 * cached public data as the public detail page (nothing user-specific is rendered on the
 * server); the clone is a POST from the Client Component with the httpOnly cookie, and the
 * backend checks the session and that the itinerary is still public.
 */
import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Check, Copy } from 'lucide-react';
import { CloneButton } from '@/components/itineraries/CloneButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { countryName, dateRange, plural } from '@/lib/itineraryFormat';
import { getPublicItinerary } from '@/lib/publicItineraryData';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = { title: 'Clone itinerary', robots: { index: false } };

export default function CloneItineraryPage({ params }: PageProps) {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Suspense fallback={<Skeleton className="h-72 w-full" />}>
        <CloneConfirm params={params} />
      </Suspense>
    </div>
  );
}

async function CloneConfirm({ params }: PageProps) {
  const { id } = await params;
  const it = await getPublicItinerary(id);
  if (!it) notFound();
  const back = `/itineraries/public/${it._id}`;
  const activities = it.days.reduce((n, d) => n + d.activities.length, 0);

  return (
    <>
      <Link href={back} className="inline-flex items-center gap-2 text-sm font-medium text-primary-700 hover:text-primary-900">
        <ArrowLeft className="h-4 w-4" /> Back to the itinerary
      </Link>
      <Card className="space-y-4">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-text">
          <Copy className="h-6 w-6 text-primary-500" /> Clone this itinerary?
        </h1>
        <div className="rounded border border-border-subtle p-3">
          <p className="font-semibold text-text">{it.title}</p>
          <p className="text-sm text-text-muted">
            by {it.author.name} · {it.countries.map(countryName).join(' · ')}
          </p>
          <p className="text-sm text-text-muted">
            {it.dayCount ? `${dateRange(it.startDate, it.endDate)} · ` : ''}
            {plural(it.dayCount, 'day')} · {plural(activities, 'activity', 'activities')}
          </p>
        </div>
        <ul className="space-y-1.5 text-sm text-text">
          {[
            'You get your own copy of every day, activity, budget entry and transport cost.',
            'Your copy is private. Change anything, including the start date; the original is not affected.',
            `Your copy always credits ${it.author.name} as the original author.`,
          ].map((line) => (
            <li key={line} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />{line}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <CloneButton id={it._id} />
          <Link href={back}><Button variant="secondary">Cancel</Button></Link>
        </div>
      </Card>
    </>
  );
}
