import { api, ApiError, type ApiOptions } from './client';
import { fetchPdf } from './download';
import type {
  ActivityInput,
  ActivityUpdate,
  BudgetEntryInput,
  BudgetSummary,
  DayInput,
  Itinerary,
  ItineraryBookings,
  ItineraryInput,
  ItinerarySummary,
  LinkBookingInput,
  Paginated,
  PublicItinerary,
  PublicItinerarySummary,
  PublicSearchParams,
  ReferenceData,
  TransportCostInput,
  Visibility,
} from '@/types/itineraries';

// Every write endpoint returns the FULL updated itinerary view, so callers can replace
// their local state with the response instead of patching it by hand.
// `opts` lets Server Components pass serverAuth() headers (the forwarded cookie).
type Opts = Omit<ApiOptions, 'body'>;

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
const base = '/api/itineraries';
// The backend refuses deletes without this body (ConfirmDeletionDto)
const CONFIRMED = { confirmed: true };

export const itinerariesApi = {
  // ---------- ITN-01 / ITN-03 ----------
  listMine: (page = 1, opts?: Opts) =>
    api.get<Paginated<ItinerarySummary>>(base, { ...opts, query: { page } }),
  get: (id: string, opts?: Opts) => api.get<Itinerary>(`${base}/${id}`, opts),
  create: (body: ItineraryInput) => api.post<Itinerary>(base, body),
  update: (id: string, body: Partial<ItineraryInput> & { visibility?: Visibility }) =>
    api.patch<Itinerary>(`${base}/${id}`, body),
  remove: (id: string) => api.delete<{ message: string }>(`${base}/${id}`, CONFIRMED),

  // ---------- ITN-05 / ITN-07 / ITN-08 ----------
  addDay: (id: string, body: DayInput) => api.post<Itinerary>(`${base}/${id}/days`, body),
  updateDay: (id: string, dayId: string, body: Partial<DayInput>) =>
    api.patch<Itinerary>(`${base}/${id}/days/${dayId}`, body),
  removeDay: (id: string, dayId: string) =>
    api.delete<Itinerary>(`${base}/${id}/days/${dayId}`, CONFIRMED),
  reorderDay: (id: string, dayId: string, newPosition: number) =>
    api.patch<Itinerary>(`${base}/${id}/days/reorder`, { dayId, newPosition }),

  // ---------- ITN-10 / ITN-12 ----------
  addActivity: (id: string, dayId: string, body: ActivityInput) =>
    api.post<Itinerary>(`${base}/${id}/days/${dayId}/activities`, body),
  updateActivity: (activityId: string, body: ActivityUpdate) =>
    api.patch<Itinerary>(`/api/activities/${activityId}`, body),
  removeActivity: (activityId: string) =>
    api.delete<Itinerary>(`/api/activities/${activityId}`, CONFIRMED),
  removeImage: (activityId: string, imageId: string) =>
    api.delete<Itinerary>(`/api/activities/${activityId}/images/${imageId}`, CONFIRMED),
  // Multipart, so it cannot go through api.post (which JSON-encodes the body).
  // No Content-Type header: the browser sets the multipart boundary itself.
  uploadImages: async (activityId: string, files: File[]): Promise<Itinerary> => {
    const form = new FormData();
    files.forEach((f) => form.append('images', f));
    const res = await fetch(`${API_BASE}/api/activities/${activityId}/images`, {
      method: 'POST',
      body: form,
      credentials: 'include',
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const m = data?.message;
      throw new ApiError(Array.isArray(m) ? m.join(', ') : m ?? 'Upload failed', res.status, data);
    }
    return data as Itinerary;
  },

  // ---------- ITN-14 / ITN-16 / ITN-18 ----------
  addBudgetEntry: (id: string, dayId: string, body: BudgetEntryInput) =>
    api.post<Itinerary>(`${base}/${id}/days/${dayId}/budgets`, body),
  updateBudgetEntry: (entryId: string, body: Partial<BudgetEntryInput>) =>
    api.patch<Itinerary>(`/api/budgets/${entryId}`, body),
  removeBudgetEntry: (entryId: string) =>
    api.delete<Itinerary>(`/api/budgets/${entryId}`, CONFIRMED),
  addTransportCost: (id: string, body: TransportCostInput) =>
    api.post<Itinerary>(`${base}/${id}/transport-costs`, body),
  updateTransportCost: (costId: string, body: Partial<TransportCostInput>) =>
    api.patch<Itinerary>(`/api/transport-costs/${costId}`, body),
  removeTransportCost: (costId: string) =>
    api.delete<Itinerary>(`/api/transport-costs/${costId}`, CONFIRMED),
  budgetSummary: (id: string, currency?: string, opts?: Opts) =>
    api.get<BudgetSummary>(`${base}/${id}/budget-summary`, { ...opts, query: { currency } }),

  // ---------- ITN-27 / ITN-28 ----------
  bookings: (id: string, opts?: Opts) => api.get<ItineraryBookings>(`${base}/${id}/bookings`, opts),
  linkBooking: (id: string, body: LinkBookingInput) => api.post<Itinerary>(`${base}/${id}/bookings`, body),
  unlinkBooking: (id: string, linkId: string) =>
    api.delete<Itinerary>(`${base}/${id}/bookings/${linkId}`, CONFIRMED),
  pdf: (id: string) => fetchPdf(`${base}/${id}/pdf`),

  // ---------- ITN-20 / ITN-21 (public, no login) ----------
  searchPublic: (params: PublicSearchParams) =>
    api.get<Paginated<PublicItinerarySummary>>(`${base}/public/search`, { query: { ...params } }),
  getPublic: (id: string, currency?: string) =>
    api.get<PublicItinerary>(`${base}/public/${id}`, { query: { currency } }),
  clone: (id: string) => api.post<Itinerary>(`${base}/${id}/clone`),

  reference: () => api.get<ReferenceData>(`${base}/reference`),
};

// Uploaded images are stored as relative URLs; the files are served by the backend
export const imageUrl = (url: string) => (url.startsWith('http') ? url : `${API_BASE}${url}`);
