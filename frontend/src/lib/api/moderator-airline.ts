import { api } from './client';
import type {
  BaggagePolicy,
  CancellationPolicy,
  MyAirline,
  MyFlight,
  Page,
} from '@/types/moderator-airline';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

// Every request of the airline moderator dashboard. The backend checks the
// Airline Moderator role and the airline ownership on each of these.
export const moderatorAirlineApi = {
  myAirline: () => api.get<MyAirline>('/api/airlines/mine'),

  updateAirline: (id: string, body: { name?: string; contactEmail?: string }) =>
    api.patch<MyAirline>(`/api/airlines/${id}`, body),

  saveBaggagePolicy: (id: string, body: BaggagePolicy) =>
    api.put<BaggagePolicy>(`/api/airlines/${id}/baggage-policy`, body),

  saveCancellationPolicy: (id: string, body: CancellationPolicy) =>
    api.put<CancellationPolicy>(`/api/airlines/${id}/cancellation-policy`, body),

  listFlights: (page = 1, limit = 10) =>
    api.get<Page<MyFlight>>('/api/flights/mine', { query: { page, limit } }),

  getFlight: (id: string) => api.get<any>(`/api/flights/${id}`),

  createFlight: (body: {
    flightNumber: string;
    originIata: string;
    destinationIata: string;
    departureTime: string;
    arrivalTime: string;
  }) => api.post<any>('/api/flights', body),

  updateFlight: (id: string, body: { departureTime?: string; arrivalTime?: string }) =>
    api.patch<any>(`/api/flights/${id}`, body),

  // FLT-06: confirmed: true is sent only after the dialog's Confirm button
  cancelFlight: (id: string, reason: string) =>
    api.post<any>(`/api/flights/${id}/cancel`, { reason, confirmed: true }),

  addCabin: (
    flightId: string,
    body: { cabinClass: string; totalSeats: number; adultPrice: number },
  ) => api.post<any>(`/api/flights/${flightId}/cabins`, body),

  updateCabin: (
    flightId: string,
    cabinId: string,
    body: { totalSeats?: number; adultPrice?: number },
  ) => api.patch<any>(`/api/flights/${flightId}/cabins/${cabinId}`, body),

  listBookings: (flightId: string, page = 1, limit = 10) =>
    api.get<any>(`/api/flights/${flightId}/bookings`, { query: { page, limit } }),

  // FLT-29: the CSV is a file download, so it uses fetch directly with the cookie
  downloadPassengersCsv: async (flightId: string): Promise<{ blob: Blob; filename: string }> => {
    const res = await fetch(`${API_BASE}/api/flights/${flightId}/passengers/export`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) {
      let message = `Download failed (${res.status})`;
      try {
        const body = await res.json();
        if (typeof body?.message === 'string') message = body.message;
      } catch {
        // keep the default message
      }
      throw new Error(message);
    }
    const disposition = res.headers.get('Content-Disposition') ?? '';
    const match = /filename="?([^"]+)"?/.exec(disposition);
    return { blob: await res.blob(), filename: match?.[1] ?? 'passengers.csv' };
  },
};