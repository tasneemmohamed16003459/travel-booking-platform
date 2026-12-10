// Shapes returned by backend/src/modules/itineraries (ITN-01 … ITN-26).
// dayNumber, date, cityName, endDate, dayCount and cityGroups are NOT stored in the
// database: the backend derives them on every read (itinerary-view.util.ts).

export type Visibility = 'private' | 'public';
export type BudgetCategory = 'food' | 'accommodation' | 'local_transport' | 'activities';
export type TransportMode = 'flight' | 'train' | 'bus' | 'car' | 'ferry' | 'other';

export interface ActivityImage {
  _id: string;
  url: string; // relative: /api/uploads/itineraries/<file>
  originalName?: string;
}

export interface Activity {
  _id: string;
  name: string;
  description: string;
  time?: string; // HH:mm
  cost?: number;
  currency?: string;
  images: ActivityImage[];
}

export interface BudgetEntry {
  _id: string;
  category: BudgetCategory;
  amount: number;
  currency: string;
  note?: string;
}

export interface TransportCost {
  _id: string;
  mode: TransportMode;
  fromCityId: string;
  toCityId: string;
  amount: number;
  currency: string;
  dayId: string;
}

// ITN-27: one of my flight or hotel bookings. Price and status are read live from the booking.
export interface BookingSummary {
  bookingType: 'flight' | 'hotel';
  bookingId: string;
  reference: string;
  status: string;
  title: string;
  details: string[];
  startDate: string; // departure or check-in, YYYY-MM-DD
  price: number;
  currency: string;
  inBudget: boolean; // false once cancelled
}

export interface LinkedBooking extends BookingSummary {
  _id: string; // the link, not the booking
  dayId: string;
}

// GET /api/itineraries/:id/bookings
export interface ItineraryBookings {
  linked: LinkedBooking[];
  available: BookingSummary[];
}

export interface LinkBookingInput {
  dayId: string;
  bookingType: 'flight' | 'hotel';
  bookingId: string;
}

export interface ItineraryDay {
  _id: string;
  cityId: string;
  cityName?: string;
  notes: string;
  dayNumber: number; // derived: position + 1
  date: string; // derived: startDate + index, YYYY-MM-DD
  activities: Activity[];
  budgetEntries: BudgetEntry[];
}

export interface CityGroup {
  group: number;
  cityId: string;
  cityName?: string;
  fromDay: number;
  toDay: number;
  dayCount: number;
  startDate: string;
  endDate: string;
  dayIds: string[];
}

export interface ClonedFrom {
  itinerary: string;
  author: string;
  authorName: string;
}

export interface Itinerary {
  _id: string;
  owner: string;
  title: string;
  countries: string[];
  startDate: string;
  endDate: string | null;
  dayCount: number;
  visibility: Visibility;
  days: ItineraryDay[];
  transportCosts: TransportCost[];
  bookings?: (LinkBookingInput & { _id: string })[]; // ITN-27: owner only, never in public data
  cityGroups: CityGroup[];
  clonedFrom?: ClonedFrom | null;
  isHidden?: boolean;
  createdAt: string;
  updatedAt: string;
}

// GET /api/itineraries (list projection)
export interface ItinerarySummary {
  _id: string;
  title: string;
  countries: string[];
  startDate: string;
  visibility: Visibility;
  updatedAt: string;
  dayCount: number;
}

// GET /api/itineraries/public/search (list projection)
export interface PublicItinerarySummary {
  _id: string;
  title: string;
  countries: string[];
  startDate: string;
  updatedAt: string;
  dayCount: number;
  cities: string[];
  author?: { _id: string; name: string };
  clonedFrom?: ClonedFrom | null;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ExchangeRateInfo {
  source: string;
  base: string;
  rateDate: string;
  fetchedAt: string;
  stale: boolean; // true = FXRatesAPI was down, last cached rates used
}

export interface BudgetSummary {
  currency: string;
  total: number;
  byCategory: Record<BudgetCategory | 'intercity_transport', number>;
  byDay: { dayId: string; dayNumber: number; date: string; cityId: string; total: number }[];
  byCityGroup: (CityGroup & { subtotal: number })[];
  exchangeRates: ExchangeRateInfo | null; // null = nothing needed converting
}

// GET /api/itineraries/public/:id
export interface PublicItinerary extends Itinerary {
  author: { _id: string; name: string };
  budgetSummary: BudgetSummary | { error: string } | null;
}

// GET /api/itineraries/reference
export interface ReferenceData {
  countries: { code: string; name: string; currency: string }[];
  cities: { city_id: string; name: string; country_code: string }[];
  airports: { iata_code: string; name: string; city_id: string; country_code: string }[];
  currencies: string[];
}

// ---------- request bodies ----------

export interface ItineraryInput {
  title: string;
  countries: string[];
  startDate: string;
}

export interface DayInput {
  cityId: string;
  notes?: string;
}

export interface ActivityInput {
  name: string;
  description: string;
  time?: string;
  cost?: number;
  currency?: string;
}

// PATCH /api/activities/:id — null removes an optional value that was set before
export type ActivityUpdate = Partial<Omit<ActivityInput, 'time' | 'cost'>> & {
  time?: string | null;
  cost?: number | null;
};

export interface BudgetEntryInput {
  category: BudgetCategory;
  amount: number;
  currency: string;
  note?: string;
}

export interface TransportCostInput {
  mode: TransportMode;
  fromCityId: string;
  toCityId: string;
  amount: number;
  currency: string;
  dayId: string;
}

export interface PublicSearchParams {
  keyword?: string;
  country?: string;
  city?: string;
  minDays?: number | string;
  maxDays?: number | string;
  page?: number;
  limit?: number;
}
