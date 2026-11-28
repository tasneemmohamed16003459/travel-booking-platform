import { api } from './client';
import type { FlightDetails } from '@/types/booking-flights';
export const flightsApi = {
  get: (id: string) => api.get<FlightDetails>(`/api/flights/${id}`),
};