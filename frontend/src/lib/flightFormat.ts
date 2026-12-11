import type { FlightCabin, FlightItem } from '@/types/flights';

export const iata = (v?: { iataCode?: string } | string, fallback?: string) =>
  typeof v === 'string' ? fallback ?? v : v?.iataCode ?? fallback ?? '—';

// Local airport time is already in the string; do not convert time zones.
export const localDate = (s?: string) => (s ? s.slice(0, 10) : '—');
export const localTime = (s?: string) => (s ? s.slice(11, 16) : '—');

export function durationText(f: FlightItem) {
  const mins =
    f.durationMinutes ??
    f.duration ??
    (f.departureLocal && f.arrivalLocal
      ? Math.round(
          (new Date(f.arrivalLocal).getTime() -
            new Date(f.departureLocal).getTime()) /
            60000,
        )
      : undefined);
  if (mins === undefined || Number.isNaN(mins)) return '—';
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export const cabinPrice = (c: FlightCabin) =>
  c.totalPrice ?? c.price ?? c.adultPrice;

export const money = (n?: number) =>
  n === undefined ? '—' : `EGP ${n.toLocaleString('en-US')}`;

export const cabinLabel = (c: string) =>
  c.replace('_', ' ').replace(/^\w/, (x) => x.toUpperCase());