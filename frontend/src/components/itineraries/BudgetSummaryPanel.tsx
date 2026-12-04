'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, CloudOff, Info, Wallet } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { useReferenceData } from '@/hooks/useReferenceData';
import { ApiError } from '@/lib/api/client';
import { itinerariesApi } from '@/lib/api/itineraries';
import { errorText } from '@/lib/errors';
import { CATEGORY_LABELS, cityLabel, formatDate, money } from '@/lib/itineraryFormat';
import type { BudgetSummary } from '@/types/itineraries';

/**
 * ITN-14 / ITN-18 (+ ITN-09 group subtotals): the whole budget in ONE display currency.
 * - Display currency: chosen here; empty = backend default (user's preferred currency,
 *   then the platform currency).
 * - Always shows the date of the exchange rates used.
 * - stale = FXRatesAPI was down, the last cached rates were used -> visible warning.
 * - 503 = no rates at all; 400 = unsupported currency -> explained, never a blank panel.
 * `version` (the itinerary's updatedAt) changes after every edit, which triggers a re-fetch.
 */
type Source = 'private' | 'public';
type State =
  | { status: 'loading' }
  | { status: 'done'; summary: BudgetSummary }
  | { status: 'error'; kind: 'no-rates' | 'bad-currency' | 'other'; message: string };

const isSummary = (x: unknown): x is BudgetSummary => !!x && typeof x === 'object' && 'total' in x;

function classify(status: number | undefined, message: string): State {
  if (status === 503 || /exchange rate/i.test(message)) return { status: 'error', kind: 'no-rates', message };
  if (status === 400 || /unsupported currency/i.test(message)) return { status: 'error', kind: 'bad-currency', message };
  return { status: 'error', kind: 'other', message };
}

async function load(source: Source, id: string, currency: string): Promise<BudgetSummary> {
  if (source === 'private') return itinerariesApi.budgetSummary(id, currency || undefined);
  // Public endpoint: the budget is embedded, and an FX failure comes back as { error } (status 200)
  const res = await itinerariesApi.getPublic(id, currency || undefined);
  if (isSummary(res.budgetSummary)) return res.budgetSummary;
  const msg = (res.budgetSummary as { error?: string } | null)?.error ?? 'The budget could not be calculated.';
  throw new ApiError(msg, /unsupported currency/i.test(msg) ? 400 : 503);
}

export function BudgetSummaryPanel({
  source,
  itineraryId,
  version,
  initial,
}: {
  source: Source;
  itineraryId: string;
  version?: string;
  initial?: BudgetSummary | { error: string } | null; // from a server render (public ISR page)
}) {
  const { data: ref } = useReferenceData();
  const [currency, setCurrency] = useState('');
  const [state, setState] = useState<State>(() =>
    isSummary(initial)
      ? { status: 'done', summary: initial }
      : initial && 'error' in initial
        ? classify(undefined, initial.error)
        : { status: 'loading' },
  );

  // Skip the first fetch when the server already rendered the default-currency summary
  const [useInitial, setUseInitial] = useState(!!initial);

  useEffect(() => {
    if (useInitial) return;
    let cancelled = false;
    load(source, itineraryId, currency)
      .then((summary) => !cancelled && setState({ status: 'done', summary }))
      .catch((e) => {
        if (cancelled) return;
        setState(classify(e instanceof ApiError ? e.status : undefined, errorText(e)));
      });
    return () => {
      cancelled = true;
    };
  }, [source, itineraryId, currency, version, useInitial]);

  function pick(c: string) {
    setUseInitial(false);
    setState({ status: 'loading' });
    setCurrency(c);
  }

  // A new version (an edit in the editor) must also show a loading state, not old numbers
  const [seenVersion, setSeenVersion] = useState(version);
  if (version !== seenVersion) {
    setSeenVersion(version);
    setUseInitial(false);
    setState({ status: 'loading' });
  }

  const shown = state.status === 'done' ? state.summary.currency : currency;

  return (
    <Card className="space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-semibold text-text">
          <Wallet className="h-5 w-5 text-primary-500" /> Budget
        </h2>
        <div className="w-48">
          <Select
            id={`budget-currency-${source}`}
            name="displayCurrency"
            label="Display currency"
            value={currency}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">{source === 'private' ? 'My preferred currency' : 'Default'}</option>
            {(ref?.currencies ?? []).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
        </div>
      </div>

      {state.status === 'loading' && (
        <div className="space-y-2" aria-busy="true">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      )}

      {state.status === 'error' && (
        <div className="flex gap-3 rounded border border-danger/30 bg-[#FDECEC] p-3 text-sm text-[#8A2E2E]" role="alert">
          <CloudOff className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            {state.kind === 'no-rates' ? (
              <>
                <p className="font-medium">Exchange rates are unavailable right now.</p>
                <p>
                  No saved rates exist yet, so amounts can&apos;t be converted{shown ? ` to ${shown}` : ''}. Try again
                  later, or choose the currency your entries are in.
                </p>
              </>
            ) : state.kind === 'bad-currency' ? (
              <>
                <p className="font-medium">{shown || 'This currency'} is not supported.</p>
                <p>{state.message}</p>
              </>
            ) : (
              <>
                <p className="font-medium">The budget could not be loaded.</p>
                <p>{state.message}</p>
              </>
            )}
          </div>
        </div>
      )}

      {state.status === 'done' && <SummaryBody summary={state.summary} />}
    </Card>
  );
}

function SummaryBody({ summary: s }: { summary: BudgetSummary }) {
  const rates = s.exchangeRates;
  const categories = Object.entries(s.byCategory) as [keyof typeof CATEGORY_LABELS, number][];

  return (
    <div className="space-y-5">
      <div>
        <p className="text-3xl font-bold text-primary-700">{money(s.total, s.currency)}</p>
        <p className="text-xs text-text-muted">Total for the whole trip, in {s.currency}</p>
      </div>

      {rates?.stale && (
        <div className="flex gap-2 rounded border border-warning/40 bg-[#FDF4E3] p-3 text-sm text-[#7A5715]" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <strong>Live exchange rates are unavailable.</strong> These totals use the last saved rates from{' '}
            {formatDate(rates.rateDate, false)}, so they may be slightly out of date.
          </p>
        </div>
      )}
      <p className="flex items-center gap-1.5 text-xs text-text-muted">
        <Info className="h-3.5 w-3.5 shrink-0" />
        {rates
          ? `Converted with ${rates.source} rates from ${formatDate(rates.rateDate, false)} (base ${rates.base}).`
          : `All amounts are already in ${s.currency}, so no conversion was needed.`}
      </p>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-text">By category</h3>
          <ul className="space-y-1.5">
            {categories.map(([key, value]) => (
              <li key={key} className="space-y-1 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-text-muted">{CATEGORY_LABELS[key]}</span>
                  <span className="font-medium text-text">{money(value, s.currency)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                  <div className="h-full rounded-full bg-primary-400" style={{ width: `${s.total ? (value / s.total) * 100 : 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-text">By city</h3>
          {s.byCityGroup.length === 0 ? (
            <p className="text-sm text-text-subtle">No days yet.</p>
          ) : (
            <ul className="divide-y divide-border-subtle text-sm">
              {s.byCityGroup.map((g) => (
                <li key={`${g.group}-${g.cityId}`} className="flex justify-between gap-2 py-1.5">
                  <span>
                    <span className="font-medium text-text">{cityLabel(g.cityId, g.cityName)}</span>
                    <span className="text-text-muted">
                      {' '}· {g.fromDay === g.toDay ? `Day ${g.fromDay}` : `Days ${g.fromDay}–${g.toDay}`}
                    </span>
                  </span>
                  <span className="font-medium text-text">{money(g.subtotal, s.currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {s.byDay.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-primary-700">Per day</summary>
          <ul className="mt-2 divide-y divide-border-subtle">
            {s.byDay.map((d) => (
              <li key={d.dayId} className="flex justify-between gap-2 py-1">
                <span className="text-text-muted">
                  Day {d.dayNumber} · {cityLabel(d.cityId)} · {formatDate(d.date, false)}
                </span>
                <span className="text-text">{money(d.total, s.currency)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
