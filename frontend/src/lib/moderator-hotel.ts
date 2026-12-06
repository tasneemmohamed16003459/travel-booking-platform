'use client';

import { useEffect, useRef, useState } from 'react';
import { moderatorHotelApi } from '@/lib/api/moderator-hotel';
import { errorText } from '@/lib/errors';
import type { DateRange, MyHotel, MyRoom } from '@/types/moderator-hotel';

// Loads the logged-in moderator's hotel, the starting point of every dashboard page
export function useMyHotel() {
  const [hotel, setHotel] = useState<MyHotel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    moderatorHotelApi
      .myHotel()
      .then((h) => !cancelled && setHotel(h))
      .catch((e) => !cancelled && setError(errorText(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  return { hotel, setHotel, loading, error };
}

// Loads `fetcher` again whenever `key` changes. State is only set in the promise
// callbacks; `loading` is true while the last finished request was for another key.
export function useKeyedLoad<T>(key: string | null, fetcher: () => Promise<T>) {
  const [result, setResult] = useState<{ key: string; data?: T; error?: string } | null>(null);
  const fetchRef = useRef(fetcher);
  useEffect(() => {
    fetchRef.current = fetcher;
  });

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    fetchRef
      .current()
      .then((data) => !cancelled && setResult({ key, data }))
      .catch((e) => !cancelled && setResult((prev) => ({ key, data: prev?.data, error: errorText(e) })));
    return () => {
      cancelled = true;
    };
  }, [key]);

  return {
    // The last data stays visible (dimmed) while the next page loads
    data: result?.data ?? null,
    error: result?.key === key ? result.error ?? '' : '',
    loading: key !== null && result?.key !== key,
  };
}

// Every room of the hotel, page by page (the backend caps a page at 10).
// The order matches GET /availability: by room number.
export async function fetchAllRooms(hotelId: string): Promise<MyRoom[]> {
  const rooms: MyRoom[] = [];
  for (let page = 1; ; page += 1) {
    const res = await moderatorHotelApi.listRooms(hotelId, page);
    rooms.push(...res.items);
    if (page >= res.totalPages) return rooms;
  }
}

// ---- Dates ------------------------------------------------------------------
// All dates are whole UTC days written as YYYY-MM-DD, like the backend stores them.
// A range covers startDate up to, but not including, endDate.

const DAY_MS = 86_400_000;

export const isoDay = (value: string | Date) =>
  (typeof value === 'string' ? value : value.toISOString()).slice(0, 10);

export const addDays = (day: string, n: number) =>
  isoDay(new Date(new Date(`${day}T00:00:00Z`).getTime() + n * DAY_MS));

export const daysBetween = (start: string, end: string) =>
  Math.round((new Date(`${end}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()) / DAY_MS);

export const todayUtc = () => isoDay(new Date());

export const formatDay = (day: string) =>
  new Date(`${isoDay(day)}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

// "1 Dec 2026 → 4 Dec 2026 · 4 nights": shows the last night, not the exclusive end
export function describeRange(range: DateRange) {
  const start = isoDay(range.startDate);
  const end = isoDay(range.endDate);
  const nights = daysBetween(start, end);
  const last = addDays(end, -1);
  const dates = nights === 1 ? formatDay(start) : `${formatDay(start)} → ${formatDay(last)}`;
  return `${dates} · ${nights} night${nights === 1 ? '' : 's'}`;
}

export const normalizeRange = (r: DateRange): DateRange => ({
  startDate: isoDay(r.startDate),
  endDate: isoDay(r.endDate),
});

export const rangesOverlap = (a: DateRange, b: DateRange) =>
  isoDay(a.startDate) < isoDay(b.endDate) && isoDay(b.startDate) < isoDay(a.endDate);

// Ranges that overlap or touch the new one
export const touchingRanges = (ranges: DateRange[], added: DateRange) =>
  ranges.filter(
    (r) => isoDay(r.startDate) <= isoDay(added.endDate) && isoDay(added.startDate) <= isoDay(r.endDate),
  );

// Sorts ranges and joins the ones that overlap or touch, so the list stays valid
// (the backend refuses overlapping ranges)
export function mergeRanges(ranges: DateRange[]): DateRange[] {
  const sorted = ranges.map(normalizeRange).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const out: DateRange[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r.startDate <= last.endDate) {
      if (r.endDate > last.endDate) last.endDate = r.endDate;
    } else {
      out.push({ ...r });
    }
  }
  return out;
}

// Removes the nights of `cut` from every range, splitting a range in two when needed
export function subtractRange(ranges: DateRange[], cut: DateRange): DateRange[] {
  const c = normalizeRange(cut);
  return ranges.map(normalizeRange).flatMap((r) => {
    if (!rangesOverlap(r, c)) return [r];
    const parts: DateRange[] = [];
    if (r.startDate < c.startDate) parts.push({ startDate: r.startDate, endDate: c.startDate });
    if (c.endDate < r.endDate) parts.push({ startDate: c.endDate, endDate: r.endDate });
    return parts;
  });
}

export const dayInRanges =(day: string, ranges: DateRange[]) =>
  ranges.some((r) => isoDay(r.startDate) <= day && day < isoDay(r.endDate));

// Month helpers for the calendar ("2026-12")
export const monthOf = (day: string) => day.slice(0, 7);
export const firstOfMonth = (month: string) => `${month}-01`;
export const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return isoDay(d).slice(0, 7);
};
export const monthLabel = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
