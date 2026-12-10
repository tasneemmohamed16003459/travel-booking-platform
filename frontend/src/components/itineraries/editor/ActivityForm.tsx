'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useReferenceData } from '@/hooks/useReferenceData';
import { TIME_RE } from '@/lib/itineraryFormat';
import type { Activity, ActivityUpdate } from '@/types/itineraries';

// Create sends only filled values; edit may send null to remove a time or cost set before
export type ActivityPayload = ActivityUpdate & { name: string; description: string };

interface Props {
  initial?: Activity;
  defaultCurrency?: string; // the day's local currency
  submitLabel: string;
  onSubmit: (values: ActivityPayload) => Promise<boolean>;
  onCancel: () => void;
}

type Form = { name: string; description: string; time: string; cost: string; currency: string };
type Errors = Partial<Record<keyof Form, string>>;

// ITN-10: name + description required, optional HH:mm time, optional cost with currency.
// Fast feedback only; the backend validates the same rules (and the currency list) again.
function validate(f: Form): Errors {
  const e: Errors = {};
  if (!f.name.trim()) e.name = 'Name the activity.';
  else if (f.name.trim().length > 100) e.name = 'Keep the name under 100 characters.';
  if (!f.description.trim()) e.description = 'Add a short description.';
  else if (f.description.trim().length > 1000) e.description = 'Keep the description under 1000 characters.';
  if (f.time && !TIME_RE.test(f.time)) e.time = 'Use 24-hour time, e.g. 09:30.';
  if (f.cost !== '') {
    const n = Number(f.cost);
    if (!Number.isFinite(n) || n < 0) e.cost = 'Cost must be 0 or more.';
    else if (Math.round(n * 100) !== n * 100) e.cost = 'At most 2 decimals.';
    if (!f.currency) e.currency = 'Choose the currency of the cost.';
  }
  return e;
}

export function ActivityForm({ initial, defaultCurrency, submitLabel, onSubmit, onCancel }: Props) {
  const { data: ref } = useReferenceData();
  const uid = useId();
  const [form, setForm] = useState<Form>({
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    time: initial?.time ?? '',
    cost: initial?.cost !== undefined && initial?.cost !== null ? String(initial.cost) : '',
    currency: initial?.currency ?? defaultCurrency ?? '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    const hasCost = form.cost !== '';
    const payload: ActivityPayload = {
      name: form.name.trim(),
      description: form.description.trim(),
      // Create: leave empty values out. Edit: null clears a value that was set before.
      ...(form.time ? { time: form.time } : initial?.time ? { time: null } : {}),
      ...(hasCost
        ? { cost: Number(form.cost), currency: form.currency }
        : initial?.cost !== undefined && initial?.cost !== null
          ? { cost: null }
          : {}),
    };
    setSaving(true);
    const ok = await onSubmit(payload);
    setSaving(false);
    if (ok && !initial) setForm((f) => ({ ...f, name: '', description: '', time: '', cost: '' }));
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded border border-primary-100 bg-primary-50/40 p-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <Input id={`${uid}-name`} name="name" label="Activity" maxLength={100} value={form.name} onChange={set('name')} error={errors.name} placeholder="Louvre Museum" />
        <Input id={`${uid}-time`} name="time" label="Time (optional)" type="time" value={form.time} onChange={set('time')} error={errors.time} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${uid}-desc`} className="text-sm font-medium text-text">Description</label>
        <textarea
          id={`${uid}-desc`}
          rows={2}
          maxLength={1000}
          value={form.description}
          onChange={set('description')}
          aria-invalid={!!errors.description}
          className="rounded border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary-500 aria-[invalid=true]:border-danger"
          placeholder="See the Mona Lisa, then the Egyptian wing"
        />
        {errors.description && <p className="text-xs text-danger">{errors.description}</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-[10rem_8rem]">
        <Input id={`${uid}-cost`} name="cost" label="Cost (optional)" type="number" min={0} step="0.01" value={form.cost} onChange={set('cost')} error={errors.cost} />
        <Select id={`${uid}-cur`} name="currency" label="Currency" value={form.currency} onChange={set('currency')} error={errors.currency}>
          <option value="">—</option>
          {(ref?.currencies ?? (form.currency ? [form.currency] : [])).map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={saving}>{submitLabel}</Button>
        <Button type="button" size="sm" variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
      </div>
    </form>
  );
}
