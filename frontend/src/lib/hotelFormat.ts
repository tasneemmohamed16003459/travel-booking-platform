import type { HotelReview } from '@/types/hotels';

export { money } from './flightFormat';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

// Cities seeded in the backend reference data (GEN-12). Search needs a city_id.
export const HOTEL_CITIES = [
  { cityId: 'cairo', name: 'Cairo', country: 'Egypt' },
  { cityId: 'dubai', name: 'Dubai', country: 'United Arab Emirates' },
  { cityId: 'frankfurt', name: 'Frankfurt', country: 'Germany' },
  { cityId: 'london', name: 'London', country: 'United Kingdom' },
  { cityId: 'new_york', name: 'New York', country: 'United States' },
  { cityId: 'paris', name: 'Paris', country: 'France' },
  { cityId: 'riyadh', name: 'Riyadh', country: 'Saudi Arabia' },
  { cityId: 'tokyo', name: 'Tokyo', country: 'Japan' },
];

export const MAX_ROOMS_PER_BOOKING = 5;

export const cityLabel = (cityId: string, countryCode?: string) => {
  const c = HOTEL_CITIES.find((x) => x.cityId === cityId);
  if (c) return `${c.name}, ${c.country}`;
  return [cityId.replace(/_/g, ' '), countryCode].filter(Boolean).join(', ');
};

export const photoUrl = (url: string) =>
  /^https?:\/\//.test(url)
    ? url
    : `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;

export const ratingText = (avg: number | null, count: number) =>
  avg === null || count === 0
    ? 'No reviews yet'
    : `${avg.toFixed(1)} / 5 (${count} review${count === 1 ? '' : 's'})`;

export const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);

export function nightsBetween(checkIn?: string, checkOut?: string) {
  if (!checkIn || !checkOut) return 0;
  const n = Math.round(
    (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000,
  );
  return n > 0 ? n : 0;
}

export const todayIso = () => new Date().toISOString().slice(0, 10);

export const reviewerName = (r: HotelReview) =>
  typeof r.userId === 'object' && r.userId?.name ? r.userId.name : 'Guest';
