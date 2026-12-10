export type CabinClass = 'economy' | 'premium_economy' | 'business' | 'first';

export interface AirportInfo {
  iataCode: string;
  name: string;
  timezone: string;
}

export interface FlightCabin {
  _id: string;
  cabinClass: CabinClass;
  totalSeats: number;
  availableSeats: number;
  adultPrice: number;
  childPrice?: number;
  infantPrice?: number;
  baggageAllowance: { bags: number; maxWeightKg: number };
}

export interface FlightDetails {
  _id: string;
  flightNumber: string;
  status: string;
    airline: {
    _id: string;
    name: string;
    iataCode: string;
    baggagePolicy?: {
      freeCheckedPieces: number;
      freeCheckedMaxKg: number;
      extraBagFee: number;
      maxExtraBags: number;
      overweightFeePerKg: number;
    };
  };
  origin: AirportInfo;
  destination: AirportInfo;
  departureLocal: string;
  arrivalLocal: string;
  durationMinutes: number;
  currency: string;
  cabins: FlightCabin[];
}