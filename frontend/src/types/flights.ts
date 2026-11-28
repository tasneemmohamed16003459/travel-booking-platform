export interface FlightCabin {
  _id?: string;
  cabinClass: string;
  totalSeats?: number;
  availableSeats?: number;
  adultPrice?: number;
  price?: number;
  totalPrice?: number;
}

export interface FlightAirport {
  iataCode?: string;
  name?: string;
  timezone?: string;
}

export interface FlightItem {
  _id: string;
  flightNumber: string;
  status?: string;
  airline?: {
    name?: string;
    iataCode?: string;
    baggagePolicy?: Record<string, number>;
    cancellationPolicy?: {
      nonRefundable?: boolean;
      tiers?: { daysBeforeDeparture: number; refundPercent: number }[];
    };
  };
  origin?: FlightAirport | string;
  destination?: FlightAirport | string;
  originIata?: string;
  destinationIata?: string;
  departureLocal?: string;
  arrivalLocal?: string;
  durationMinutes?: number;
  duration?: number;
  cabins?: FlightCabin[];
}

export interface FlightList {
  items: FlightItem[];
  total: number;
  page: number;
  totalPages: number;
}

export interface FlightSearchResult {
  outbound: FlightList;
  inbound?: FlightList;
  message?: string;
}