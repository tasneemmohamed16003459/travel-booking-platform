import { api } from './client';
import type {
  FlightItem,
  FlightList,
  FlightSearchResult,
} from '@/types/flights';

export type FlightSearchParams = Record<
  string,
  string | number | boolean | undefined | null
>;

function toList(raw: any): FlightList {
  const items = raw?.items ?? raw?.data ?? [];
  return {
    items,
    total: raw?.total ?? items.length,
    page: raw?.page ?? 1,
    totalPages: raw?.totalPages ?? 1,
  };
}

// The only place that knows the search response shape. Adjust here if it differs.
function normalizeSearch(raw: any): FlightSearchResult {
  const outboundRaw = raw?.outbound ?? raw?.outboundFlights ?? raw;
  const inboundRaw = raw?.return ?? raw?.inbound ?? raw?.returnFlights;
  return {
    outbound: toList(outboundRaw),
    inbound: inboundRaw ? toList(inboundRaw) : undefined,
    message: raw?.message,
  };
}

export const flightsApi = {
  search: async (query: FlightSearchParams) =>
    normalizeSearch(await api.get<any>('/api/flights/search', { query })),
  get: (id: string) => api.get<FlightItem>(`/api/flights/${id}`),
};