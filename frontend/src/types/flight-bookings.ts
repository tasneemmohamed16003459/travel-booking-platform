export type PassengerType = 'adult' | 'child' | 'infant';

export interface PassengerInput {
  name: string;
  type: PassengerType;
  dateOfBirth: string; // YYYY-MM-DD
  passportNumber: string;
  extraBags: number;
  extraBagWeights: number[];
}

export interface BookingSegment {
  flight: string;
  cabin: string;
  airlineName: string;
  flightNumber: string;
  cabinClass: string;
  origin: { iataCode: string; name: string; timezone: string };
  destination: { iataCode: string; name: string; timezone: string };
  departureTime: string; // UTC
  arrivalTime: string; // UTC
  departureLocal?: string; // only on saved bookings
  arrivalLocal?: string;
  durationMinutes: number;
  adultPrice: number;
  infantPrice: number;
  fareTotal: number;
  baggageTotal: number;
  totalPrice: number;
}

export interface BookingSummary {
  passengers: PassengerInput[];
  segments: BookingSegment[];
  seats: number;
  totalPrice: number;
  currency: string;
}

export interface FlightBooking extends BookingSummary {
  _id: string;
  bookingReference: string;
  status: string;
  holdExpiresAt: string;
  policiesAcceptedAt: string | null;
  createdAt: string;
  departureTime: string;
  refund?: { _id: string; amount: number; percentage: number; status: string; reason?: string } | null;
  payments?: { _id: string; status: string }[];
}

export interface HoldRequest {
  segments: { flightId: string; cabinClass: string }[];
  passengers: PassengerInput[];
}
export interface PaymentAttempt {
  payment: { _id: string; status: string; failureReason?: string };
  stripeStatus: string;
  clientSecret: string | null;
}

export interface PolicyTier {
  daysBeforeDeparture: number;
  refundPercent: number;
}

export interface BookingPoliciesResponse {
  bookingId: string;
  reference: string;
  amount: number;
  currency: string;
  accepted: boolean;
  policies: {
    segments: {
      flightNumber: string;
      airline: string;
      baggagePolicy: {
        carryOnPieces: number;
        carryOnMaxKg: number;
        freeCheckedPieces: number;
        freeCheckedMaxKg: number;
        extraBagFee: number;
        maxExtraBags: number;
        overweightFeePerKg: number;
      };
      cancellationPolicy: { tiers: PolicyTier[]; nonRefundable: boolean };
    }[];
    cancellationRule: string;
    holdExpiresAt: string;
  };
}
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface BookingList {
  upcoming: Paginated<FlightBooking>;
  past: Paginated<FlightBooking>;
  cancelled: Paginated<FlightBooking>;
  expired: Paginated<FlightBooking>;
}

export interface CancellationPreview {
  bookingId: string;
  bookingReference: string;
  refundPercentage: number;
  refundAmount: number;
  currency: string;
  message: string;
}