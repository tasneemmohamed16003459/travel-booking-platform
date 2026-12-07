'use client';

import { useState } from 'react';
import { ChartColumn } from 'lucide-react';
import { PROVIDER_COLORS, ProviderBarChart } from '@/components/admin/ProviderBarChart';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Skeleton, SkeletonCard } from '@/components/ui/Skeleton';
import { adminApi } from '@/lib/api/admin';
import { addDays, formatDay, todayUtc, useKeyedLoad } from '@/lib/moderator-hotel';
import { formatMoney } from '@/lib/utils';
import type { AdminAnalytics, ProviderAnalytics } from '@/types/admin';

interface Period {
  from: string;
  to: string;
}

const PAGE_SIZE = 10; // GEN-05
const ALL_TIME: Period = { from: '', to: '' };
const lastDays = (days: number): Period => ({ from: addDays(todayUtc(), 1 - days), to: todayUtc() });

const PRESETS: { label: string; period: () => Period }[] = [
  { label: 'Last 30 days', period: () => lastDays(30) },
  { label: 'Last 90 days', period: () => lastDays(90) },
  { label: 'All time', period: () => ALL_TIME },
];

function describePeriod({ from, to }: Period) {
  if (from && to) return `confirmed from ${formatDay(from)} to ${formatDay(to)}`;
  if (from) return `confirmed since ${formatDay(from)}`;
  if (to) return `confirmed up to ${formatDay(to)}`;
  return 'confirmed at any time';
}

// BON-01: bookings and revenue per provider over a selected period
export default function AdminAnalyticsPage() {
  const [period, setPeriod] = useState<Period>(() => lastDays(30));
  const [draft, setDraft] = useState<Period>(period);
  const [dateError, setDateError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const { data, loading, error } = useKeyedLoad<AdminAnalytics>(`${period.from}|${period.to}|${attempt}`, () =>
    adminApi.getAnalytics(period),
  );

  const choose = (next: Period) => {
    setDraft(next);
    setPeriod(next);
    setDateError('');
  };

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) {
      setDateError('"From" must be on or before "To".');
      return;
    }
    choose(draft);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">Analytics</h1>
        <p className="text-sm text-text-muted">Bookings and revenue of every airline and hotel.</p>
      </div>

      <Card className="space-y-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a period">
          {PRESETS.map(({ label, period: preset }) => {
            const value = preset();
            const active = value.from === period.from && value.to === period.to;
            return (
              <Button
                key={label}
                size="sm"
                variant="secondary"
                aria-pressed={active}
                className={active ? 'border-primary-700 bg-primary-100' : undefined}
                onClick={() => choose(value)}
              >
                {label}
              </Button>
            );
          })}
        </div>
        <form onSubmit={apply} className="grid items-start gap-3 sm:grid-cols-[1fr_1fr_auto]" noValidate>
          <Input
            label="From"
            name="from"
            type="date"
            value={draft.from}
            error={dateError}
            onChange={(e) => setDraft({ ...draft, from: e.target.value })}
          />
          <Input
            label="To"
            name="to"
            type="date"
            value={draft.to}
            onChange={(e) => setDraft({ ...draft, to: e.target.value })}
          />
          <Button type="submit" className="sm:mt-[26px]">
            Apply dates
          </Button>
        </form>
      </Card>

      {error ? (
        <Card className="space-y-3 text-sm text-text" role="alert">
          <p>Could not load the analytics. {error}</p>
          <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </Card>
      ) : !data ? (
        <div className="space-y-4" role="status" aria-label="Loading analytics">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <SkeletonCard key={n} />
            ))}
          </div>
          <Skeleton className="h-64" />
        </div>
      ) : (
        <div className={loading ? 'space-y-6 opacity-60' : 'space-y-6'} aria-busy={loading}>
          <Results key={`${data.from}|${data.to}`} data={data} />
        </div>
      )}
    </div>
  );
}

function Results({ data }: { data: AdminAnalytics }) {
  const { totals, providers } = data;
  const money = (value: number) => formatMoney(value, data.currency);
  const period = describePeriod({ from: data.from ?? '', to: data.to ?? '' });

  if (providers.length === 0) {
    return (
      <EmptyState
        icon={ChartColumn}
        title="No bookings in this period"
        description="Choose a longer period, or All time, to see bookings and revenue."
      />
    );
  }

  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Revenue" value={money(totals.revenue)} note="After refunds" />
        <Stat label="Bookings" value={String(totals.bookings)} note="Confirmed and Completed" />
        <Stat
          label="Kept from cancellations"
          value={money(totals.keptFromCancellations)}
          note={`Included in revenue · ${totals.cancelledBookings} cancelled`}
        />
        <Stat label="Refunds" value={money(totals.refunded)} note="Already taken off revenue" />
      </dl>

      <p className="text-sm text-text-muted">
        <strong className="font-medium text-text">What is counted:</strong> bookings {period} (UTC dates). Bookings are
        Confirmed or Completed. Revenue is what customers paid, minus refunds, including money kept from cancelled
        bookings. Refunds that are still pending or failed are also taken off, because that money is owed to the
        customer. A round trip with two airlines counts as one booking for each airline, but once in the total. All
        amounts are in {data.currency}.
      </p>

      <div className="space-y-3">
        <ul className="flex gap-4 text-sm text-text" aria-label="Chart colours">
          {(['airline', 'hotel'] as const).map((type) => (
            <li key={type} className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: PROVIDER_COLORS[type] }} aria-hidden="true" />
              {type === 'airline' ? 'Airlines' : 'Hotels'}
            </li>
          ))}
        </ul>
        <div className="grid gap-4 xl:grid-cols-2">
          <ProviderBarChart title="Revenue per provider" measure="revenue" providers={providers} format={money} />
          <ProviderBarChart title="Bookings per provider" measure="bookings" providers={providers} format={String} />
        </div>
      </div>

      <ProviderTable providers={providers} money={money} />
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <Card>
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="mt-1 break-words text-2xl font-semibold text-text">{value}</dd>
      <dd className="mt-1 text-xs text-text-muted">{note}</dd>
    </Card>
  );
}

function ProviderTable({ providers, money }: { providers: ProviderAnalytics[]; money: (value: number) => string }) {
  const [page, setPage] = useState(1);
  const rows = providers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div>
      <Card className="overflow-x-auto p-0">
        <table className="table-fit w-full text-left text-sm">
          <caption className="px-4 py-3 text-left font-semibold text-text">All providers, highest revenue first</caption>
          <thead className="border-y border-border-subtle bg-surface-muted text-text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Provider</th>
              <th scope="col" className="px-4 py-3 font-medium">Type</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Bookings</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Cancelled</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Refunds</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Revenue</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={`${p.type}:${p.id}`} className="border-b border-border-subtle last:border-0">
                <th scope="row" className="min-w-40 px-4 py-3 font-medium text-text">{p.name}</th>
                <td className="px-4 py-3 text-text-muted">{p.type === 'airline' ? 'Airline' : 'Hotel'}</td>
                <td className="px-4 py-3 text-right tabular-nums text-text">{p.bookings}</td>
                <td className="px-4 py-3 text-right tabular-nums text-text-muted">{p.cancelledBookings}</td>
                <td className="px-4 py-3 text-right tabular-nums text-text-muted">{money(p.refunded)}</td>
                <td className="px-4 py-3 text-right font-medium tabular-nums text-text">{money(p.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Pagination page={page} totalPages={Math.ceil(providers.length / PAGE_SIZE)} onChange={setPage} />
    </div>
  );
}
