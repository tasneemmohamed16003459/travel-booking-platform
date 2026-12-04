'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useReferenceData } from '@/hooks/useReferenceData';
import { countryName, NOTES_MAX } from '@/lib/itineraryFormat';
import type { DayInput } from '@/types/itineraries';

interface Props {
  countries: string[]; // the itinerary's countries: a day's city must be in one of them
  initial?: DayInput;
  submitLabel: string;
  onSubmit: (values: DayInput) => Promise<boolean>; // true = saved, close/reset the form
  onCancel?: () => void;
}

// ITN-05: a day's city (required) and notes (optional, <= 1000 chars)
export function DayForm({ countries, initial, submitLabel, onSubmit, onCancel }: Props) {
  const { data: ref, error: refError } = useReferenceData();
  const [values, setValues] = useState<DayInput>(initial ?? { cityId: '', notes: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const notesId = useId(); // unique per form, several days can be edited at once

  // Same rule as the backend: only cities in this itinerary's countries
  const cities = (ref?.cities ?? []).filter((c) => countries.includes(c.country_code));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!values.cityId) return setError('Choose a city for this day.');
    setError('');
    setSaving(true);
    const ok = await onSubmit({ cityId: values.cityId, notes: values.notes?.trim() ?? '' });
    setSaving(false);
    if (ok && !initial) setValues({ cityId: values.cityId, notes: '' }); // keep city: next day is often the same city
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-3 md:grid-cols-[minmax(0,14rem)_1fr_auto] md:items-start">
      <Select
        label="City"
        name="cityId"
        id={`${notesId}-city`}
        value={values.cityId}
        onChange={(e) => {
          setValues((v) => ({ ...v, cityId: e.target.value }));
          setError('');
        }}
        error={error || (refError ? `Could not load cities: ${refError}` : undefined)}
      >
        <option value="">{ref ? 'Choose a city' : 'Loading cities…'}</option>
        {cities.map((c) => (
          <option key={c.city_id} value={c.city_id}>
            {c.name} ({countryName(c.country_code)})
          </option>
        ))}
      </Select>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={notesId} className="text-sm font-medium text-text">
          Notes <span className="font-normal text-text-muted">(optional)</span>
        </label>
        <textarea
          id={notesId}
          rows={2}
          maxLength={NOTES_MAX}
          value={values.notes ?? ''}
          onChange={(e) => setValues((v) => ({ ...v, notes: e.target.value }))}
          className="rounded border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary-500"
          placeholder="Arrive early, walk along the Seine…"
        />
      </div>
      <div className="flex gap-2 md:pt-7">
        <Button type="submit" size="sm" loading={saving}>{submitLabel}</Button>
        {onCancel && (
          <Button type="button" size="sm" variant="secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
