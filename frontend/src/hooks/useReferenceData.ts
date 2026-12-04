'use client';

import { useEffect, useState } from 'react';
import { itinerariesApi } from '@/lib/api/itineraries';
import { errorText } from '@/lib/errors';
import type { ReferenceData } from '@/types/itineraries';

// Seeded countries / cities / airports / currencies (GEN-12). They never change while the
// app runs, so one request is shared by every form on the page.
let cached: Promise<ReferenceData> | null = null;

export function useReferenceData() {
  const [data, setData] = useState<ReferenceData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    cached ??= itinerariesApi.reference();
    cached
      .then((d) => !cancelled && setData(d))
      .catch((e) => {
        cached = null; // allow a retry on the next mount
        if (!cancelled) setError(errorText(e));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const cityName = (cityId: string) =>
    data?.cities.find((c) => c.city_id === cityId)?.name ?? cityId.replace(/_/g, ' ');
  const countryName = (code: string) => data?.countries.find((c) => c.code === code)?.name ?? code;

  return { data, error, cityName, countryName };
}
