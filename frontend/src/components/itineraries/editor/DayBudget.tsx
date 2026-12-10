'use client';

import { useId, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useReferenceData } from '@/hooks/useReferenceData';
import { itinerariesApi } from '@/lib/api/itineraries';
import { BUDGET_CATEGORIES, CATEGORY_LABELS, money } from '@/lib/itineraryFormat';
import type { BudgetCategory, BudgetEntry, BudgetEntryInput, ItineraryDay } from '@/types/itineraries';
import { useEditor } from './EditorContext';

// ITN-14: budget entries of one day (food, accommodation, in-city transport, activities).
// Amounts stay in the currency they were entered in; conversion happens in the summary.
export function DayBudget({ day }: { day: ItineraryDay }) {
  const { itinerary, apply } = useEditor();
  const { currencyOfCity } = useReferenceData();
  const [adding, setAdding] = useState(false);

  return (
    <div className="space-y-2 border-t border-border-subtle pt-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-text">Budget</h4>
        {!adding && (
          <Button size="sm" variant="ghost" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Add budget entry
          </Button>
        )}
      </div>
      {day.budgetEntries.length === 0 && !adding && <p className="text-sm text-text-subtle">No budget entries yet.</p>}
      <ul className="space-y-1">
        {day.budgetEntries.map((b) => (
          <BudgetRow key={b._id} entry={b} />
        ))}
      </ul>
      {adding && (
        <BudgetForm
          defaultCurrency={currencyOfCity(day.cityId)}
          submitLabel="Add entry"
          onCancel={() => setAdding(false)}
          onSubmit={async (values) => {
            const ok = await apply(() => itinerariesApi.addBudgetEntry(itinerary._id, day._id, values), 'Budget entry added.');
            if (ok) setAdding(false);
            return ok;
          }}
        />
      )}
    </div>
  );
}

function BudgetRow({ entry }: { entry: BudgetEntry }) {
  const { apply } = useEditor();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  if (editing) {
    return (
      <li>
        <BudgetForm
          initial={entry}
          submitLabel="Save entry"
          onCancel={() => setEditing(false)}
          onSubmit={async (values) => {
            const ok = await apply(() => itinerariesApi.updateBudgetEntry(entry._id, values), 'Budget entry saved.');
            if (ok) setEditing(false);
            return ok;
          }}
        />
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="text-text">
        {CATEGORY_LABELS[entry.category]}
        {entry.note && <span className="text-text-muted"> · {entry.note}</span>}
      </span>
      <span className="flex items-center gap-1">
        <span className="font-medium text-text">{money(entry.amount, entry.currency)}</span>
        <Button size="sm" variant="ghost" onClick={() => setEditing(true)} aria-label={`Edit ${CATEGORY_LABELS[entry.category]} entry`}>
          <Pencil className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setConfirming(true)} aria-label={`Delete ${CATEGORY_LABELS[entry.category]} entry`}>
          <Trash2 className="h-4 w-4 text-danger" />
        </Button>
      </span>
      <Modal
        open={confirming}
        danger
        title="Delete this budget entry?"
        description={`${CATEGORY_LABELS[entry.category]}: ${money(entry.amount, entry.currency)}. This cannot be undone.`}
        confirmLabel="Delete entry"
        loading={busy}
        onConfirm={async () => {
          setBusy(true);
          const ok = await apply(() => itinerariesApi.removeBudgetEntry(entry._id), 'Budget entry deleted.');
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

// Shared money checks: non-negative, at most 2 decimals (same as the backend DTOs)
export function amountError(value: string): string | undefined {
  if (value === '') return 'Enter an amount.';
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 'The amount must be 0 or more.';
  if (Math.round(n * 100) !== n * 100) return 'At most 2 decimals.';
  return undefined;
}

function BudgetForm({
  initial,
  defaultCurrency,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: BudgetEntry;
  defaultCurrency?: string;
  submitLabel: string;
  onSubmit: (values: BudgetEntryInput) => Promise<boolean>;
  onCancel: () => void;
}) {
  const { data: ref } = useReferenceData();
  const uid = useId();
  const [category, setCategory] = useState<BudgetCategory>(initial?.category ?? 'food');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [currency, setCurrency] = useState(initial?.currency ?? defaultCurrency ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [errors, setErrors] = useState<{ amount?: string; currency?: string }>({});
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found = { amount: amountError(amount), currency: currency ? undefined : 'Choose a currency.' };
    setErrors(found);
    if (found.amount || found.currency) return;
    setSaving(true);
    // note "" clears a note on edit (the backend keeps empty strings)
    await onSubmit({ category, amount: Number(amount), currency, note: note.trim() });
    setSaving(false);
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-3 rounded border border-primary-100 bg-primary-50/40 p-3 sm:grid-cols-2 lg:grid-cols-[10rem_8rem_7rem_1fr_auto] lg:items-start">
      <Select id={`${uid}-cat`} name="category" label="Category" value={category} onChange={(e) => setCategory(e.target.value as BudgetCategory)}>
        {BUDGET_CATEGORIES.map((c) => (
          <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
        ))}
      </Select>
      <Input id={`${uid}-amt`} name="amount" label="Amount" type="number" min={0} step="0.01" value={amount}
        onChange={(e) => { setAmount(e.target.value); setErrors((x) => ({ ...x, amount: undefined })); }} error={errors.amount} />
      <Select id={`${uid}-cur`} name="currency" label="Currency" value={currency}
        onChange={(e) => { setCurrency(e.target.value); setErrors((x) => ({ ...x, currency: undefined })); }} error={errors.currency}>
        <option value="">—</option>
        {(ref?.currencies ?? (currency ? [currency] : [])).map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </Select>
      <Input id={`${uid}-note`} name="note" label="Note (optional)" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Dinner near the Eiffel Tower" />
      <div className="flex gap-2 lg:pt-7">
        <Button type="submit" size="sm" loading={saving}>{submitLabel}</Button>
        <Button type="button" size="sm" variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
      </div>
    </form>
  );
}
