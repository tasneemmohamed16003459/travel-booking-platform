/**
 * ITN-21: one public itinerary, readable by anyone (no login), with its budget (ITN-18)
 * and a Clone button.
 * Rendering: ISR (static). It is the same for every visitor and is read far more often than
 * it changes, so the data is cached with 'use cache' + cacheLife('hours') + a per-itinerary
 * cacheTag (see lib/publicItineraryData.ts):
 *  - generateStaticParams prerenders the newest public itineraries at build time;
 *  - any other id is served as the static shell (the skeleton below) on its first visit,
 *    rendered once, then cached for everyone after it;
 *  - when the owner edits, makes it private or deletes it, a Server Action calls
 *    updateTag(itinerary-<id>), so the next visit gets fresh data.
 * No cookies are read here, otherwise the page could not be cached. `params` is awaited
 * inside <Suspense> so unknown ids can still be served from the static shell instantly.
 * Only the budget's currency selector and the PDF button are Client Components.
 */
import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Copy, UserRound } from 'lucide-react';
import { BudgetSummaryPanel } from '@/components/itineraries/BudgetSummaryPanel';
import { DownloadPdfButton } from '@/components/itineraries/DownloadPdfButton';
import { ItineraryDaysView } from '@/components/itineraries/ItineraryDaysView';
import { FindFlights } from '@/components/itineraries/FindFlights';
import { tripEnds } from '@/lib/itineraryFormat';
import { HotelSearchLink } from '@/components/itineraries/HotelSearchLink';
import { ItineraryHeader } from '@/components/itineraries/ItineraryHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { getPublicItinerary, prerenderedPublicIds } from '@/lib/publicItineraryData';
import type { PublicItinerary } from '@/types/itineraries';

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateStaticParams() {
  return prerenderedPublicIds();
}

// Unique city names in visiting order, e.g. "Frankfurt, Paris and Cairo"
function routeText(it: PublicItinerary) {
  const names = it.cityGroups.map((g) => it.days.find((d) => d.cityId === g.cityId)?.cityName ?? g.cityId);
  const unique = names.filter((n, i) => names.indexOf(n) === i);
  return unique.length > 1 ? `${unique.slice(0, -1).join(', ')} and ${unique.at(-1)}` : unique[0] ?? '';
}

// SEO: title and description come from the itinerary itself (same cached data as the page)
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const it = await getPublicItinerary(id).catch(() => null);
  if (!it) return { title: 'Itinerary not found', robots: { index: false } };
  const route = routeText(it);
  const description = `${it.dayCount ? `${it.dayCount}-day itinerary` : 'Itinerary'}${route ? ` through ${route}` : ''} by ${it.author.name}: a day-by-day plan with activities and budget. Clone it to make it yours.`;
  return {
    title: it.title,
    description,
    openGraph: { title: it.title, description, type: 'article', authors: [it.author.name] },
  };
}

export default function PublicItineraryPage({ params }: PageProps) {
  return (
    <div className="space-y-6">
      <Link href="/itineraries/public" className="inline-flex items-center gap-2 text-sm font-medium text-primary-700 hover:text-primary-900">
        <ArrowLeft className="h-4 w-4" /> Public itineraries
      </Link>
      <Suspense fallback={<DetailSkeleton />}>
        <PublicItineraryDetail params={params} />
      </Suspense>
    </div>
  );
}

async function PublicItineraryDetail({ params }: PageProps) {
  const { id } = await params;
  const itinerary = await getPublicItinerary(id);
  if (!itinerary) notFound(); // missing, private, or the build placeholder

  return (
    <div className="space-y-6">
      <ItineraryHeader
        itinerary={itinerary}
        showVisibility={false}
        actions={
          // The clone page is protected: visitors without a session go to login first
          <>
            <Link href={`/itineraries/public/${itinerary._id}/clone`}>
              <Button size="sm"><Copy className="h-4 w-4" /> Clone itinerary</Button>
            </Link>
            <DownloadPdfButton id={itinerary._id} title={itinerary.title} />
          </>
        }
      />
      <p className="flex items-center gap-1.5 text-sm text-text-muted">
        <UserRound className="h-4 w-4" /> Shared by <strong className="text-text">{itinerary.author.name}</strong>
      </p>

      {itinerary.days.length === 0 ? (
        <Card><p className="text-sm text-text-subtle">This itinerary has no days yet.</p></Card>
      ) : (
        <>
          {/* ITN-25 per city, ITN-26 to Day 1 (plain links, so the page stays static) */}
          <ItineraryDaysView itinerary={itinerary} groupExtras={(g) => <HotelSearchLink group={g} />} />
          <FindFlights trip={tripEnds(itinerary)} />
        </>
      )}

      {/* The server render embeds the budget in the default currency; switching currency
          is done in the browser with the same public endpoint */}
      <BudgetSummaryPanel source="public" itineraryId={itinerary._id} initial={itinerary.budgetSummary} />
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading itinerary">
      <div className="space-y-2">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-4 w-1/4" />
      </div>
      {[0, 1].map((i) => <Skeleton key={i} className="h-40 w-full" />)}
      <Skeleton className="h-48 w-full" />
    </div>
  );
}
