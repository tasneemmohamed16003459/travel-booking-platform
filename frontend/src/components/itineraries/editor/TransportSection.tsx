'use client';

import { useId, useState } from 'react';
import { ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useReferenceData } from '@/hooks/useReferenceData';
import { itinerariesApi } from '@/lib/api/itineraries';
import { cityLabel, formatDate, money, TRANSPORT_MODES } from '@/lib/itineraryFormat';
import type { TransportCost, TransportCostInput, TransportMode } from '@/types/itineraries';
import { amountError } from './DayBudget';
import { useEditor } from './EditorContext';

// ITN-16: intercity transport costs (mode, from-city, to-city, amount, currency, day).
// Stored on the itinerary, not inside a day, because a trip connects two cities.
export function TransportSection() {
  const { itinerary, apply } = useEditor();
  const [adding, setAdding] = useState(false);
  const dayOf = (id: string) => itinerary.days.find((d) => d._id === id);
  const costs = [...itinerary.transportCosts].sort(
    (a, b) => (dayOf(a.dayId)?.dayNumber ?? 0) - (dayOf(b.dayId)?.dayNumber ?? 0),
  );

  return (
    <section className="space-y-3" aria-labelledby="transport-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="transport-heading" className="text-xl font-semibold text-text">Intercity transport</h2>
        {!adding && itinerary.days.length > 0 && (
          <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Add transport cost
          </Button>
        )}
      </div>
      <Card className="space-y-2">
        {itinerary.days.length === 0 ? (
          <p className="text-sm text-text-subtle">Add days first: each transport cost happens on one day.</p>
        ) : costs.length === 0 && !adding ? (
          <p className="text-sm text-text-subtle">No intercity transport yet, e.g. a train from Paris to Frankfurt.</p>
        ) : null}
        <ul className="divide-y divide-border-subtle">
          {costs.map((c) => (
            <TransportRow key={c._id} cost={c} />
          ))}
        </ul>
        {adding && (
          <TransportForm
            submitLabel="Add cost"
            onCancel={() => setAdding(false)}
            onSubmit={async (values) => {
              const ok = await apply(() => itinerariesApi.addTransportCost(itinerary._id, values), 'Transport cost added.');
              if (ok) setAdding(false);
              return ok;
            }}
          />
        )}
      </Card>
    </section>
  );
}

function TransportRow({ cost }: { cost: TransportCost }) {
  const { itinerary, apply } = useEditor();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const day = itinerary.days.find((d) => d._id === cost.dayId);
  const route = `${cityLabel(cost.fromCityId)} → ${cityLabel(cost.toCityId)}`;

  if (editing) {
    return (
      <li className="py-2">
        <TransportForm
          initial={cost}
          submitLabel="Save cost"
          onCancel={() => setEditing(false)}
          onSubmit={async (values) => {
            const ok = await apply(() => itinerariesApi.updateTransportCost(cost._id, values), 'Transport cost saved.');
            if (ok) setEditing(false);
            return ok;
          }}
        />
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <span className="text-text">
        <span className="font-medium capitalize">{cost.mode}</span>{' '}
        {cityLabel(cost.fromCityId)} <ArrowRight className="inline h-3.5 w-3.5" /> {cityLabel(cost.toCityId)}
        {day && <span className="text-text-muted"> · Day {day.dayNumber}, {formatDate(day.date, false)}</span>}
      </span>
      <span className="flex items-center gap-1">
        <span className="font-medium text-text">{money(cost.amount, cost.currency)}</span>
        <Button size="sm" variant="ghost" onClick={() => setEditing(true)} aria-label={`Edit transport ${route}`}>
          <Pencil className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setConfirming(true)} aria-label={`Delete transport ${route}`}>
          <Trash2 className="h-4 w-4 text-danger" />
        </Button>
      </span>
      <Modal
        open={confirming}
        danger
        title="Delete this transport cost?"
        description={`${cost.mode} ${route}: ${money(cost.amount, cost.currency)}. This cannot be undone.`}
        confirmLabel="Delete cost"
        loading={busy}
        onConfirm={async () => {
          setBusy(true);
          const ok = await apply(() => itinerariesApi.removeTransportCost(cost._id), 'Transport cost deleted.');
          if (!ok) {
            setBusy(false);
            setConfirming(false);
          }
        }}
        onCancel={() => !busy && setConfirming(false)}
      />
    </li>
  );
}

function TransportForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: TransportCost;
  submitLabel: string;
  onSubmit: (values: TransportCostInput) => Promise<boolean>;
  onCancel: () => void;
}) {
  const { itinerary } = useEditor();
  const { data: ref, currencyOfCity } = useReferenceData();
  const uid = useId();
  const [f, setF] = useState({
    mode: initial?.mode ?? ('train' as TransportMode),
    dayId: initial?.dayId ?? '',
    fromCityId: initial?.fromCityId ?? '',
    toCityId: initial?.toCityId ?? '',
    amount: initial ? String(initial.amount) : '',
    currency: initial?.currency ?? '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof f, string>>>({});
  const [saving, setSaving] = useState(false);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = e.target.value;
    setErrors((x) => ({ ...x, [k]: undefined }));
    setF((prev) => {
      const next = { ...prev, [k]: value };
      // Picking a day suggests its city as the destination; the from-city suggests the currency
      if (k === 'dayId' && !prev.toCityId) next.toCityId = itinerary.days.find((d) => d._id === value)?.cityId ?? '';
      if (k === 'fromCityId' && !prev.currency) next.currency = currencyOfCity(value) ?? '';
      return next;
    });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found: typeof errors = {
      dayId: f.dayId ? undefined : 'Choose the day of travel.',
      fromCityId: f.fromCityId ? undefined : 'Choose where you leave from.',
      toCityId: !f.toCityId ? 'Choose where you arrive.' : f.toCityId === f.fromCityId ? 'From and to must be different cities.' : undefined,
      amount: amountError(f.amount),
      currency: f.currency ? undefined : 'Choose a currency.',
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    setSaving(true);
    await onSubmit({ ...f, amount: Number(f.amount) });
    setSaving(false);
  }

  const cities = ref?.cities ?? [];
  return (
    <form onSubmit={submit} noValidate className="grid gap-3 rounded border border-primary-100 bg-primary-50/40 p-3 sm:grid-cols-2 lg:grid-cols-3">
      <Select id={`${uid}-mode`} name="mode" label="Mode" value={f.mode} onChange={set('mode')}>
        {TRANSPORT_MODES.map((m) => (
          <option key={m} value={m}>{m[0].toUpperCase() + m.slice(1)}</option>
        ))}
      </Select>
      <Select id={`${uid}-day`} name="dayId" label="Day" value={f.dayId} onChange={set('dayId')} error={errors.dayId}>
        <option value="">Choose a day</option>
        {itinerary.days.map((d) => (
          <option key={d._id} value={d._id}>Day {d.dayNumber} · {cityLabel(d.cityId, d.cityName)} · {formatDate(d.date, false)}</option>
        ))}
      </Select>
      <div className="hidden lg:block" />
      <Select id={`${uid}-from`} name="fromCityId" label="From" value={f.fromCityId} onChange={set('fromCityId')} error={errors.fromCityId}>
        <option value="">Choose a city</option>
        {cities.map((c) => <option key={c.city_id} value={c.city_id}>{c.name}</option>)}
      </Select>
      <Select id={`${uid}-to`} name="toCityId" label="To" value={f.toCityId} onChange={set('toCityId')} error={errors.toCityId}>
        <option value="">Choose a city</option>
        {cities.map((c) => <option key={c.city_id} value={c.city_id}>{c.name}</option>)}
      </Select>
      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <Input id={`${uid}-amt`} name="amount" label="Amount" type="number" min={0} step="0.01" value={f.amount} onChange={set('amount')} error={errors.amount} />
        <Select id={`${uid}-cur`} name="currency" label="Currency" value={f.currency} onChange={set('currency')} error={errors.currency}>
          <option value="">—</option>
          {(ref?.currencies ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
      </div>
      <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
        <Button type="submit" size="sm" loading={saving}>{submitLabel}</Button>
        <Button type="button" size="sm" variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
      </div>
    </form>
  );
}
