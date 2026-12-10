import { api } from './client';
import type {
  AvailableRoomsResponse,
  CancelResult,
  CreateHotelBookingInput,
  HotelBooking,
  HotelBookingList,
  HotelPayment,
  HotelPoliciesResponse,
  HotelRefund,
  MyReview,
  PaymentAttempt,
  ReviewInput,
} from '@/types/hotel-bookings';

// Hotel booking flow (HTL-15 to HTL-21, PAY-01 to PAY-04). Works in the browser
// (cookies sent by credentials: 'include') and on the server (pass serverAuth()).
type Opts = { headers?: Record<string, string> };

export const hotelBookingsApi = {
  availableRooms: (
    hotelId: string,
    q: { checkIn: string; checkOut: string; guests?: number; page?: number; limit?: number },
    opts?: Opts,
  ) =>
    api.get<AvailableRoomsResponse>(`/api/hotels/${hotelId}/rooms/available`, {
      ...opts,
      query: q,
    }),

  hold: (body: CreateHotelBookingInput) =>
    api.post<HotelBooking>('/api/hotel-bookings', body),

  // Ends an unpaid hold early so its rooms can be held again (HTL-18)
  release: (id: string) =>
    api.post<{ message: string }>(`/api/hotel-bookings/${id}/release`),

  list: (page = 1, opts?: Opts) =>
    api.get<HotelBookingList>('/api/hotel-bookings', { ...opts, query: { page, limit: 10 } }),

  get: (id: string, opts?: Opts) =>
    api.get<HotelBooking>(`/api/hotel-bookings/${id}`, opts),

  cancel: (id: string) =>
    api.post<CancelResult>(`/api/hotel-bookings/${id}/cancel`, { confirmed: true }),

  policies: (id: string, opts?: Opts) =>
    api.get<HotelPoliciesResponse>(`/api/bookings/hotel/${id}/policies`, opts),

  acceptPolicies: (id: string) =>
    api.post<HotelPoliciesResponse>(`/api/bookings/hotel/${id}/accept-policies`, {
      accepted: true,
    }),

  // No paymentMethodId: the backend returns a clientSecret for Stripe.js, so the
  // card number only ever goes from the browser to Stripe (PAY-01)
  pay: (bookingId: string) =>
    api.post<PaymentAttempt>('/api/payments', { bookingType: 'hotel', bookingId }),

  getPayment: (id: string) =>
    api.get<HotelPayment & { refund?: HotelRefund | null }>(`/api/payments/${id}`),

  getRefund: (id: string, opts?: Opts) =>
    api.get<HotelRefund>(`/api/refunds/${id}`, opts),

  // HTL-23 reviews
  createReview: (bookingId: string, body: ReviewInput) =>
    api.post<MyReview>(`/api/hotel-bookings/${bookingId}/review`, body),
  updateReview: (reviewId: string, body: ReviewInput) =>
    api.patch<MyReview>(`/api/reviews/${reviewId}`, body),
  deleteReview: (reviewId: string) =>
    api.delete<{ message: string }>(`/api/reviews/${reviewId}`, { confirmed: true }),
};
