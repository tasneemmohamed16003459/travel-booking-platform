import { api } from './client';
import type { BookingPoliciesResponse, BookingSummary, FlightBooking, HoldRequest, PaymentAttempt } from '@/types/flight-bookings';
import { fetchPdf } from './download';

export const flightBookingsApi = {
  quote: (body: HoldRequest) => api.post<BookingSummary>('/api/flight-bookings', body),
  hold: (body: HoldRequest) => api.post<FlightBooking>('/api/flight-bookings/hold', body),
  list: (page = 1) => api.get<Record<string, unknown>>('/api/flight-bookings', { query: { page } }),
  get: (id: string) => api.get<FlightBooking>(`/api/flight-bookings/${id}`),
  cancellationPreview: (id: string) =>
    api.get<Record<string, unknown>>(`/api/flight-bookings/${id}/cancellation-preview`),
  cancel: (id: string) =>
    api.post<FlightBooking>(`/api/flight-bookings/${id}/cancel`, { confirmed: true }),
  acceptPolicies: (id: string) =>
    api.post<unknown>(`/api/bookings/flight/${id}/accept-policies`, { accepted: true }),
    policies: (id: string) => api.get<BookingPoliciesResponse>(`/api/bookings/flight/${id}/policies`),
  pay: (bookingId: string) =>
    api.post<PaymentAttempt>('/api/payments', { bookingType: 'flight', bookingId }),
  getPayment: (id: string) => api.get<{ status: string; failureReason?: string }>(`/api/payments/${id}`),
    eTicket: (id: string) => fetchPdf(`/api/flight-bookings/${id}/e-ticket`),
};