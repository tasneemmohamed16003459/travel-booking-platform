/**
 * ITN-21: search public itineraries by keyword, country, city and trip length.
 * Rendering: Dynamic SSR. Results depend on the query string and on what owners have just
 * made public or private, so they are rendered on the server for every request (never
 * cached) and arrive as real HTML that search engines can index. The heading is static and
 * prerendered; the results stream in inside <Suspense> because they read searchParams.
 * The filters are a plain GET form, so searching works even before any JavaScript loads.
 */
import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarDays, Copy, MapPin, Search, UserRound } from 'lucide-react';
import { FavouriteButton } from '@/components/favourites/FavouriteButton';
import { FavouritesProvider } from '@/components/favourites/FavouritesProvider';
import { PageLinks } from '@/components/hotel-booking/PageLinks';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { ApiError } from '@/lib/api/client';
import { itinerariesApi } from '@/lib/api/itineraries';
import { errorText } from '@/lib/errors';
import { countryName, MAX_DAYS, plural } from '@/lib/itineraryFormat';
import { getReferenceData } from '@/lib/publicItineraryData';
import type { Paginated, PublicItinerarySummary, PublicSearchParams, ReferenceData } from '@/types/itineraries';

export const metadata: Metadata = {
  title: 'Public itineraries',
  description:
    'Browse day-by-day travel itineraries shared by other travellers. Filter by country, city and trip length, see the budget, and clone a plan to make it your own.',
  openGraph: {
    title: 'Public travel itineraries',
    description: 'Day-by-day trip plans with budgets, shared by travellers. Clone one and make it yours.',
    type: 'website',
  },
};

type RawParams = Record<string, string | string[] | undefined>;

export default function PublicItinerariesPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold text-text">Public itineraries</h1>
        <p className="text-text-muted">
          Day-by-day trip plans shared by other travellers. Open one to see its budget, or clone it to make it yours.
        </p>
      </div>
      <Suspense fallback={<ResultsSkeleton />}>
        <SearchResults searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? '';

// Validate the query here too, so a hand-edited URL shows a clear message instead of a
// backend 400. The backend still validates everything (SearchPublicItinerariesDto).
function parse(raw: RawParams) {
  const f = {
    keyword: one(raw.keyword).slice(0, 100),
    country: one(raw.country).toUpperCase(),
    city: one(raw.city),
    minDays: one(raw.minDays),
    maxDays: one(raw.maxDays),
  };
  const page = Math.max(1, Math.floor(Number(one(raw.page))) || 1);
  const errors: string[] = [];
  const days = (v: string, label: string) => {
    if (!v) return undefined;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1 || n > MAX_DAYS) {
      errors.push(`${label} must be a whole number from 1 to ${MAX_DAYS}.`);
      return undefined;
    }
    return n;
  };
  const minDays = days(f.minDays, 'Minimum days');
  const maxDays = days(f.maxDays, 'Maximum days');
  if (minDays && maxDays && minDays > maxDays) errors.push('Minimum days can’t be more than maximum days.');
  if (f.country && !/^[A-Z]{2}$/.test(f.country)) errors.push('Choose a country from the list.');
  const query: PublicSearchParams = {
    keyword: f.keyword || undefined,
    country: f.country || undefined,
    city: f.city || undefined,
    minDays,
    maxDays,
    page,
  };
  return { f, query, errors };
}

function hrefFor(query: PublicSearchParams, page: number) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...query, page: page > 1 ? page : undefined })) {
    if (v !== undefined && v !== '') qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `/itineraries/public?${s}` : '/itineraries/public';
}

async function SearchResults({ searchParams }: { searchParams: Promise<RawParams> }) {
  const { f, query, errors } = parse(await searchParams);
  const filtered = Boolean(query.keyword || query.country || query.city || query.minDays || query.maxDays);

  // Filters still render if the reference lists fail; only the dropdowns are emptier
  const ref = await getReferenceData().catch(() => null);
  const cityName = (id: string) => ref?.cities.find((c) => c.city_id === id)?.name ?? id;

  // Only the request sits in try/catch; a 400 (the backend rejected a filter) becomes a
  // message, anything else goes to error.tsx ("Try again")
  let data: Paginated<PublicItinerarySummary> | null = null;
  let problems = errors;
  if (!problems.length) {
    try {
      data = await itinerariesApi.searchPublic(query);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 400)) throw e;
      problems = [errorText(e)];
    }
  }

  const content: React.ReactNode =
    !data ? (
      <Notice title="Check your filters" lines={problems} />
    ) : data.items.length === 0 ? (
        <EmptyState
          icon={Search}
          title={filtered ? 'No itineraries match these filters' : 'No public itineraries yet'}
          description={
            filtered
              ? 'Try fewer filters, another city, or a wider range of days.'
              : 'When travellers make an itinerary public, it appears here.'
          }
          action={filtered ? <Link href="/itineraries/public"><Button variant="secondary">Clear filters</Button></Link> : undefined}
        />
      ) : (
        <>
          <p className="text-sm text-text-muted" aria-live="polite">
            {plural(data.total, 'itinerary', 'itineraries')} found
          </p>
          <FavouritesProvider>
            <ul className="grid gap-4 md:grid-cols-2">
              {data.items.map((it) => (
                <li key={it._id} className="relative">
                  <Link href={`/itineraries/public/${it._id}`} className="block h-full">
                    <Card className="flex h-full flex-col gap-2 transition-shadow hover:shadow-elevated">
                      <p className="break-words pr-12 text-lg font-semibold text-text">{it.title}</p>
                      {it.author && (
                        <p className="flex items-center gap-1 text-sm text-text-muted">
                          <UserRound className="h-4 w-4" /> by {it.author.name}
                        </p>
                      )}
                      <p className="text-sm text-text-muted">{it.countries.map(countryName).join(' · ')}</p>
                      {it.cities.length > 0 && (
                        <p className="flex items-start gap-1 text-sm text-text">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-500" />
                          {it.cities.map(cityName).join(' · ')}
                        </p>
                      )}
                      <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-text-muted">
                        <span className="flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" /> {plural(it.dayCount, 'day')}
                        </span>
                        {it.clonedFrom && (
                          <span className="flex items-center gap-1">
                            <Copy className="h-3.5 w-3.5" /> based on {it.clonedFrom.authorName}’s itinerary
                          </span>
                        )}
                      </p>
                    </Card>
                  </Link>
                  <FavouriteButton type="itinerary" id={it._id} name={it.title} className="absolute right-3 top-3" />
                </li>
              ))}
            </ul>
          </FavouritesProvider>
          <PageLinks page={data.page} totalPages={data.totalPages} href={(p) => hrefFor(query, p)} />
        </>
      );

  return (
    <div className="space-y-5">
      <Filters f={f} reference={ref} filtered={filtered} />
      {content}
    </div>
  );
}

function Filters({ f, reference: ref, filtered }: { f: ReturnType<typeof parse>["f"]; reference: ReferenceData | null; filtered: boolean }) {
  const countries = [...(ref?.countries ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Card>
      <form action="/itineraries/public" method="get" role="search" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_6rem_6rem_auto] lg:items-end">
        <Input name="keyword" label="Keyword" defaultValue={f.keyword} maxLength={100} placeholder="Title, country or city" />
        <Select name="country" label="Country" defaultValue={f.country}>
          <option value="">Any country</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>{c.name}</option>
          ))}
        </Select>
        <Select name="city" label="City" defaultValue={f.city}>
          <option value="">Any city</option>
          {countries.map((c) => (
            <optgroup key={c.code} label={c.name}>
              {ref!.cities.filter((city) => city.country_code === c.code).map((city) => (
                <option key={city.city_id} value={city.city_id}>{city.name}</option>
              ))}
            </optgroup>
          ))}
        </Select>
        <Input name="minDays" label="Min days" type="number" min={1} max={MAX_DAYS} defaultValue={f.minDays} />
        <Input name="maxDays" label="Max days" type="number" min={1} max={MAX_DAYS} defaultValue={f.maxDays} />
        <div className="flex gap-2">
          <Button type="submit"><Search className="h-4 w-4" /> Search</Button>
          {filtered && (
            <Link href="/itineraries/public"><Button type="button" variant="secondary">Clear</Button></Link>
          )}
        </div>
      </form>
    </Card>
  );
}

function Notice({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="rounded border border-danger/30 bg-[#FDECEC] p-4 text-sm text-[#8A2E2E]" role="alert">
      <p className="font-medium">{title}</p>
      <ul className="mt-1 list-disc pl-5">
        {lines.map((l) => <li key={l}>{l}</li>)}
      </ul>
    </div>
  );
}

function ResultsSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading itineraries">
      <Skeleton className="h-24 w-full" />
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-40 w-full" />)}
      </div>
    </div>
  );
}
