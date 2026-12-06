import type { HotelBookingStatus } from './hotel-bookings';
import type { HotelCancellationTier, Paginated } from './hotels';

export type { HotelCancellationTier, Paginated };

// GET /api/hotels/mine (HTL-01)
export interface MyHotel {
  _id: string;
  name: string;
  address: string;
  cityId: string;
  countryCode: string;
  description: string;
  photos: string[];
  starClass: number;
  amenities: string[];
  checkInTime: string;
  checkOutTime: string;
  cancellationPolicy: HotelCancellationTier[];
  isActive?: boolean;
}

export type HotelProfileInput = Partial<
  Pick<MyHotel, 'name' | 'address' | 'cityId' | 'countryCode' | 'description' | 'photos' | 'starClass' | 'amenities'>
>;

export interface HotelPoliciesInput {
  checkInTime: string;
  checkOutTime: string;
  cancellationPolicy: HotelCancellationTier[];
}

// Dates as sent/received by the API: the stored values are UTC midnight ISO strings,
// the request bodies use plain YYYY-MM-DD. endDate is not included (it works like a check-out).
export interface DateRange {
  startDate: string;
  endDate: string;
}

// GET /api/hotels/:id/rooms (HTL-03)
export interface MyRoom {
  _id: string;
  hotelId: string;
  roomNumber: string;
  type: string;
  beds: number;
  maxOccupancy: number;
  pricePerNight: number;
  availability: DateRange[];
  blockedDates: DateRange[];
  isActive: boolean;
}

export interface CreateRoomInput {
  roomNumber: string;
  type: string;
  beds: number;
  maxOccupancy: number;
  pricePerNight: number;
}

export type UpdateRoomInput = Partial<Pick<CreateRoomInput, 'beds' | 'maxOccupancy' | 'pricePerNight'>>;

// GET /api/hotels/:id/availability (HTL-08)
export type RoomDayStatus = 'Available' | 'Booked' | 'Blocked';

export interface RoomDay {
  date: string; // YYYY-MM-DD, the night that starts on this date
  status: RoomDayStatus;
  reservationReference?: string;
}

export interface RoomCalendar {
  roomId: string;
  roomNumber: string;
  type: string;
  isActive: boolean;
  days: RoomDay[];
}

// GET /api/hotels/:id/rooms/:roomId/conflicts (HTL-06)
export interface RoomConflicts {
  reservations: { reference: string; checkIn: string; checkOut: string }[];
  canDelete: boolean;
}

// GET /api/hotels/:id/reservations (HTL-22)
export interface HotelReservation {
  _id: string;
  reference: string;
  userId: { _id: string; name?: string; email?: string } | string | null;
  rooms: {
    roomId: { _id: string; roomNumber: string; type: string } | string | null;
    adults: number;
    childrenAges: number[];
    pricePerNight: number;
  }[];
  checkIn: string;
  checkOut: string;
  status: HotelBookingStatus;
  guests: number;
  nights: number;
  totalPrice: number;
  currency: string;
  createdAt: string;
}

export interface ReservationFilters {
  status?: HotelBookingStatus | '';
  from?: string;
  to?: string;
  page?: number;
}
