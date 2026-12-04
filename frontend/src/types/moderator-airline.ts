export interface BaggagePolicy {
  carryOnPieces: number;
  carryOnMaxKg: number;
  freeCheckedPieces: number;
  freeCheckedMaxKg: number;
  extraBagFee: number;
  maxExtraBags: number;
  overweightFeePerKg: number;
}

export interface CancellationTier {
  daysBeforeDeparture: number;
  refundPercent: number;
}

export interface CancellationPolicy {
  nonRefundable: boolean;
  tiers: CancellationTier[];
}

export interface MyAirline {
  _id: string;
  name: string;
  iataCode: string;
  contactEmail?: string;
  status: string;
  baggagePolicy: BaggagePolicy;
  cancellationPolicy: CancellationPolicy;
}

export interface MyFlightCabin {
  _id: string;
  cabinClass: string;
  totalSeats: number;
  availableSeats: number;
  adultPrice: number;
}

export interface MyFlight {
  _id: string;
  flightNumber: string;
  status: 'scheduled' | 'departed' | 'cancelled' | string;
  originIata?: string;
  destinationIata?: string;
  originTimezone?: string;
  destinationTimezone?: string;
  departureLocal?: string;
  arrivalLocal?: string;
  cabins: MyFlightCabin[];
}

export interface Page<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}