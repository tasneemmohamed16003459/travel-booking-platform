import type { HotelCancellationTier, HotelRoom, Paginated } from './hotels';

export type HotelBookingStatus =
  | 'Pending Payment'
  | 'Confirmed'
  | 'Completed'
  | 'Cancelled'
  | 'Expired';

// GET /api/hotels/:id/rooms/available (HTL-15)
export interface AvailableRoom extends HotelRoom {
  totalPrice: number;
}

export interface AvailableRoomsResponse {
  hotelId: string;
  hotelName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  currency: string;
  totalCapacity: number;
  fitsGuests: boolean | null;
  rooms: Paginated<AvailableRoom>;
}

// POST /api/hotel-bookings body (HTL-16)
export interface GuestAssignment {
  roomId: string;
  adults: number;
  childrenAges: number[];
}

export interface CreateHotelBookingInput {
  hotelId: string;
  checkIn: string;
  checkOut: string;
  guestAssignments: GuestAssignment[];
}

export interface BookingHotel {
  _id: string;
  name: string;
  address: string;
  cityId: string;
  countryCode: string;
  photos?: string[];
  checkInTime?: string;
  checkOutTime?: string;
}

export interface BookingRoomInfo {
  _id: string;
  roomNumber: string;
  type: string;
  beds: number;
  maxOccupancy: number;
}

export interface HotelBookingRoom {
  // Populated by the backend; a plain id if the room was deleted
  roomId: BookingRoomInfo | string;
  adults: number;
  childrenAges: number[];
  pricePerNight: number;
}

export interface HotelPayment {
  _id: string;
  status: string;
  amount: number;
  currency: string;
  failureReason?: string;
  createdAt?: string;
}

export interface HotelRefund {
  _id: string;
  amount: number;
  percentage: number;
  currency: string;
  status: 'Pending' | 'Refunded' | 'Failed';
  reason?: string;
  failureReason?: string;
  createdAt?: string;
}

export interface HotelBooking {
  _id: string;
  reference: string;
  hotelId: BookingHotel | string;
  rooms: HotelBookingRoom[];
  checkIn: string; // UTC midnight of the stay date
  checkOut: string;
  status: HotelBookingStatus;
  guests: number;
  nights: number;
  totalPrice: number;
  currency: string;
  holdExpiresAt: string | null;
  policiesAcceptedAt: string | null;
  policySnapshot: {
    checkInTime: string;
    checkOutTime: string;
    cancellationPolicy: HotelCancellationTier[];
  };
  refundPercentage?: number;
  cancelledAt?: string;
  confirmedAt?: string;
  completedAt?: string;
  createdAt: string;
  // Only on GET /api/hotel-bookings/:id (PAY-01, PAY-03)
  payments?: HotelPayment[];
  refund?: HotelRefund | null;
  // Only on GET /api/hotel-bookings/:id: the guest's own review (HTL-23)
  review?: MyReview | null;
}

// HTL-23: one rating (1-5) and optional comment per Completed booking
export interface MyReview {
  _id: string;
  rating: number;
  comment?: string;
  isHidden?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ReviewInput {
  rating: number;
  comment?: string;
}

// GET /api/hotel-bookings (HTL-20)
export interface HotelBookingList {
  upcoming: Paginated<HotelBooking>;
  past: Paginated<HotelBooking>;
  cancelled: Paginated<HotelBooking>;
  expired: Paginated<HotelBooking>;
}

// GET /api/bookings/hotel/:id/policies (PAY-02)
export interface HotelPoliciesResponse {
  bookingType: 'hotel';
  bookingId: string;
  reference: string;
  amount: number;
  currency: string;
  accepted: boolean;
  acceptedAt: string | null;
  policies: {
    checkIn: string;
    checkOut: string;
    nights: number;
    checkInTime: string;
    checkOutTime: string;
    cancellationPolicy: (HotelCancellationTier & { description: string })[];
    otherCancellations: string;
    holdExpiresAt: string | null;
  };
}

// POST /api/payments (PAY-01)
export interface PaymentAttempt {
  payment: HotelPayment;
  stripeStatus: string;
  clientSecret: string | null;
}

// POST /api/hotel-bookings/:id/cancel (HTL-21)
export interface CancelResult {
  message: string;
  daysBeforeCheckIn: number;
  refundPercentage: number;
  booking: HotelBooking;
  refund: HotelRefund | null;
}
