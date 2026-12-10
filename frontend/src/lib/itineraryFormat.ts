import type { BudgetCategory, CityGroup, Itinerary, ItineraryDay, TransportMode } from '@/types/itineraries';

// ---------- mirrors backend itinerary-view.util.ts EXACTLY ----------
// Day numbers and dates are never stored: dayNumber = position + 1 and
// date = startDate + index (UTC, so the date never shifts with the browser's timezone).
// Used ONLY to preview a drag-and-drop move; after every save we use the server's response.

const DAY_MS = 24 * 60 * 60 * 1000;

export const toDateOnly = (date: Date) => date.toISOString().slice(0, 10);

export const dayDate = (startDate: string, index: number) =>
  new Date(new Date(startDate).getTime() + index * DAY_MS);

export const addDays = (date: string, n: number) => toDateOnly(dayDate(date, n));

export function withDerivedDates(days: ItineraryDay[], startDate: string): ItineraryDay[] {
  return days.map((day, index) => ({
    ...day,
    dayNumber: index + 1,
    date: toDateOnly(dayDate(startDate, index)),
  }));
}

// ITN-09: consecutive days in the same city form one group
export function buildCityGroups(days: ItineraryDay[], startDate: string): CityGroup[] {
  const groups: CityGroup[] = [];
  days.forEach((day, index) => {
    const last = groups[groups.length - 1];
    const date = toDateOnly(dayDate(startDate, index));
    if (last && last.cityId === day.cityId) {
      last.toDay = index + 1;
      last.dayCount += 1;
      last.endDate = date;
      last.dayIds.push(day._id);
      return;
    }
    groups.push({
      group: groups.length + 1,
      cityId: day.cityId,
      cityName: day.cityName,
      fromDay: index + 1,
      toDay: index + 1,
      dayCount: 1,
      startDate: date,
      endDate: date,
      dayIds: [day._id],
    });
  });
  return groups;
}

// ---------- display ----------

// "2026-12-20" -> "Sun, 20 Dec 2026". timeZone UTC so a date-only value never shows as the day before.
export function formatDate(date: string | null | undefined, withWeekday = true) {
  if (!date) return '';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    ...(withWeekday ? { weekday: 'short' } : {}),
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date));
}

export function dateRange(start: string, end: string | null) {
  if (!end || end === start) return formatDate(start, false);
  return `${formatDate(start, false)} – ${formatDate(end, false)}`;
}

export function money(amount: number | undefined | null, currency: string) {
  if (amount === undefined || amount === null) return '';
  try {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

// "FR" -> "France", with no request (works in Server and Client Components)
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
export const countryName = (code: string) => {
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
};

export const cityLabel = (cityId: string, cityName?: string) =>
  cityName ?? cityId.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

export const CATEGORY_LABELS: Record<BudgetCategory | 'intercity_transport', string> = {
  food: 'Food',
  accommodation: 'Accommodation',
  local_transport: 'In-city transport',
  activities: 'Activities',
  intercity_transport: 'Intercity transport',
};

export const BUDGET_CATEGORIES = Object.keys(CATEGORY_LABELS).filter(
  (c) => c !== 'intercity_transport',
) as BudgetCategory[];

export const TRANSPORT_MODES: TransportMode[] = ['flight', 'train', 'bus', 'car', 'ferry', 'other'];

// ---------- limits (same values as backend itinerary.constants.ts / GEN-08) ----------
export const TITLE_MAX = 100;
export const MAX_DAYS = 60;
export const NOTES_MAX = 1000;
export const MAX_IMAGES = 5;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png'];
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// ITN-26: what the flights card needs (a plain object, so it can go from a server page to
// the Client Component without sending the whole itinerary to the browser)
export type TripEnds = { firstCityId?: string; startDate: string; endDate?: string | null; dayCount: number };
export const tripEnds = (it: Pick<Itinerary, 'days' | 'startDate' | 'endDate'>): TripEnds => ({
  firstCityId: it.days[0]?.cityId,
  startDate: it.startDate,
  endDate: it.endDate,
  dayCount: it.days.length,
});
