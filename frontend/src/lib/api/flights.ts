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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toList(raw: unknown): FlightList {
  const data = isRecord(raw) ? raw : {};
  const rawItems = data.items ?? data.data;
  const items = Array.isArray(rawItems) ? rawItems as FlightItem[] : [];
  return {
    items,
    total: typeof data.total === 'number' ? data.total : items.length,
    page: typeof data.page === 'number' ? data.page : 1,
    totalPages: typeof data.totalPages === 'number' ? data.totalPages : 1,
  };
}

// The only place that knows the search response shape. Adjust here if it differs.
function normalizeSearch(raw: unknown): FlightSearchResult {
  const data = isRecord(raw) ? raw : {};
  const outboundRaw = data.outbound ?? data.outboundFlights ?? raw;
  const inboundRaw = data.return ?? data.inbound ?? data.returnFlights;
  return {
    outbound: toList(outboundRaw),
    inbound: inboundRaw ? toList(inboundRaw) : undefined,
    message: typeof data.message === 'string' ? data.message : undefined,
  };
}

export const flightsApi = {
  search: async (query: FlightSearchParams) =>
    normalizeSearch(await api.get<unknown>('/api/flights/search', { query })),
  get: (id: string) => api.get<FlightItem>(`/api/flights/${id}`),
};
