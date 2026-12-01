import { formatMoney } from '@/lib/utils';
import type { HotelCancellationTier } from '@/types/hotels';
import type {
  BookingHotel,
  BookingRoomInfo,
  HotelBooking,
  HotelBookingRoom,
} from '@/types/hotel-bookings';

const DAY_MS = 24 * 60 * 60 * 1000;

// PAY-04: every amount is shown in the booking's currency, which is the single platform currency
export const price = (amount: number, currency = 'USD') => formatMoney(amount, currency);

// Stay dates are stored as UTC midnight, so format them in UTC to keep the calendar day
export const stayDate = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso));

export const isoDay = (iso: string) => iso.slice(0, 10);

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const mmss = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export const hotelOf = (b: HotelBooking): BookingHotel | null =>
  typeof b.hotelId === 'object' ? b.hotelId : null;

export const hotelIdOf = (b: HotelBooking) =>
  typeof b.hotelId === 'object' ? b.hotelId._id : b.hotelId;

export const roomOf = (r: HotelBookingRoom): BookingRoomInfo | null =>
  typeof r.roomId === 'object' ? r.roomId : null;

export function guestText(adults: number, childrenAges: number[] = []) {
  const parts = [plural(adults, 'adult')];
  const n = childrenAges.length;
  if (n) {
    parts.push(
      `${n} ${n === 1 ? 'child' : 'children'} (age${n === 1 ? '' : 's'} ${childrenAges.join(', ')})`,
    );
  }
  return parts.join(', ');
}

export const sortTiers = (tiers: HotelCancellationTier[]) =>
  [...tiers].sort((a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn);

/**
 * HTL-21 refund preview. Mirrors the backend's rule: whole days left before check-in,
 * then the tier with the most days that still applies, from the policy accepted at booking.
 * The backend computes the real refund when the cancellation is sent.
 */
export function refundEstimate(b: HotelBooking, now = Date.now()) {
  const daysBeforeCheckIn = Math.floor((new Date(b.checkIn).getTime() - now) / DAY_MS);
  const tier = sortTiers(b.policySnapshot?.cancellationPolicy ?? []).find(
    (t) => t.daysBeforeCheckIn <= daysBeforeCheckIn,
  );
  const percentage = tier?.refundPercentage ?? 0;
  const paid = b.payments?.find((p) => p.status === 'Succeeded')?.amount ?? b.totalPrice;
  const amount = Math.round(paid * percentage) / 100;
  return { daysBeforeCheckIn, percentage, amount };
}

// An unpaid hold that can still be paid (HTL-18)
export const holdIsLive = (b: HotelBooking) =>
  b.status === 'Pending Payment' && !!b.holdExpiresAt && new Date(b.holdExpiresAt).getTime() > Date.now();

// HTL-21: only a Confirmed stay that has not started can be cancelled
export const canCancelNow = (b: HotelBooking) =>
  b.status === 'Confirmed' && new Date(b.checkIn).getTime() > Date.now();

// Where "Continue to payment" goes for an unpaid hold
export const resumeHref = (b: HotelBooking) =>
  `/hotels/${hotelIdOf(b)}/book/${b.policiesAcceptedAt ? 'payment' : 'summary'}?booking=${b._id}`;

// Query string helper that drops empty values
export function qs(params: Record<string, string | number | undefined | null>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  }
  return q.toString();
}

// Links back into the flow for the same stay (rooms, dates, guests) as a booking
export function stayLinks(hotelId: string, b: HotelBooking) {
  const stay = {
    checkIn: isoDay(b.checkIn),
    checkOut: isoDay(b.checkOut),
    guests: b.guests,
    rooms: b.rooms.map((r) => roomOf(r)?._id ?? String(r.roomId)).join(','),
  };
  return {
    restartHref: `/hotels/${hotelId}/book?${qs({ ...stay, expired: 1 })}`,
    roomsHref: `/hotels/${hotelId}/book?${qs(stay)}`,
    guestsHref: `/hotels/${hotelId}/book/guests?${qs(stay)}`,
  };
}

/* ---- Remembering the current unpaid hold (HTL-18) ----
 * A plain cookie (not secret: only the owner can read a booking) so that both the
 * server pages and the client know which hold to release when the guest goes back.
 */
export const HOLD_COOKIE = 'hotel_hold';

export function rememberHold(hotelId: string, bookingId: string) {
  document.cookie = `${HOLD_COOKIE}=${hotelId}:${bookingId}; path=/; max-age=900; samesite=lax`;
}

export function forgetHold() {
  document.cookie = `${HOLD_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

export function parseHoldCookie(value?: string) {
  const [hotelId, bookingId] = (value ?? '').split(':');
  return hotelId && bookingId ? { hotelId, bookingId } : null;
}

export function readHoldCookie() {
  const raw = document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${HOLD_COOKIE}=`))
    ?.slice(HOLD_COOKIE.length + 1);
  return parseHoldCookie(raw);
}
