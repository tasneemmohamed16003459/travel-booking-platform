'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useReferenceData } from '@/hooks/useReferenceData';
import { errorText } from '@/lib/errors';
import { TITLE_MAX } from '@/lib/itineraryFormat';
import { cn } from '@/lib/utils';
import type { ItineraryInput } from '@/types/itineraries';

interface Props {
  initial?: ItineraryInput;
  submitLabel: string;
  onSubmit: (values: ItineraryInput) => Promise<void>;
  onCancel?: () => void;
}

// ITN-01: title (<= 100), at least one country, start date. These checks only give fast
// feedback; the backend validates the same rules again and is the authority.
function validate(v: ItineraryInput) {
  const errors: Partial<Record<keyof ItineraryInput, string>> = {};
  if (!v.title.trim()) errors.title = 'Give your itinerary a title.';
  else if (v.title.trim().length > TITLE_MAX) errors.title = `Keep the title under ${TITLE_MAX} characters.`;
  if (v.countries.length === 0) errors.countries = 'Choose at least one country.';
  if (!v.startDate) errors.startDate = 'Choose the date of Day 1.';
  return errors;
}

export function ItineraryForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const { data: ref, error: refError } = useReferenceData();
  const [values, setValues] = useState<ItineraryInput>(
    initial ?? { title: '', countries: [], startDate: '' },
  );
  const [errors, setErrors] = useState<ReturnType<typeof validate>>({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  // Change a field and clear its error, so a fixed field stops showing red right away
  const change = <K extends keyof ItineraryInput>(key: K, value: ItineraryInput[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const toggleCountry = (code: string) => {
    setErrors((e) => ({ ...e, countries: undefined }));
    setValues((v) => ({
      ...v,
      countries: v.countries.includes(code)
        ? v.countries.filter((c) => c !== code)
        : [...v.countries, code],
    }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await onSubmit({ ...values, title: values.title.trim() });
    } catch (err) {
      setServerError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Input
        label="Title"
        name="title"
        maxLength={TITLE_MAX}
        value={values.title}
        onChange={(e) => change('title', e.target.value)}
        error={errors.title}
        hint={`${values.title.length}/${TITLE_MAX}`}
        placeholder="Summer in Paris & Cairo"
      />

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-text">Countries</legend>
        {refError && <p className="text-xs text-danger">Could not load countries: {refError}</p>}
        {!ref && !refError && <p className="text-xs text-text-muted">Loading countries…</p>}
        <div className="flex flex-wrap gap-2">
          {ref?.countries.map((c) => {
            const on = values.countries.includes(c.code);
            return (
              <button
                key={c.code}
                type="button"
                aria-pressed={on}
                onClick={() => toggleCountry(c.code)}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-sm transition-colors',
                  on
                    ? 'border-primary-500 bg-primary-500 text-text-inverse'
                    : 'border-border bg-surface text-text hover:bg-primary-50',
                )}
              >
                {c.name}
              </button>
            );
          })}
        </div>
        {errors.countries && <p className="text-xs text-danger">{errors.countries}</p>}
      </fieldset>

      <Input
        label="Start date (Day 1)"
        name="startDate"
        type="date"
        value={values.startDate}
        onChange={(e) => change('startDate', e.target.value)}
        error={errors.startDate}
        hint="Every day's date is counted from this one."
      />

      {serverError && <p className="text-sm text-danger" role="alert">{serverError}</p>}

      <div className="flex gap-2">
        <Button type="submit" loading={saving}>{submitLabel}</Button>
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
