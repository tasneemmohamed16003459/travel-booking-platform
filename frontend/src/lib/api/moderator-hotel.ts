import { api } from './client';
import type {
  CreateRoomInput,
  DateRange,
  HotelPoliciesInput,
  HotelProfileInput,
  HotelReservation,
  MyHotel,
  MyRoom,
  Paginated,
  ReservationFilters,
  RoomCalendar,
  RoomConflicts,
  UpdateRoomInput,
} from '@/types/moderator-hotel';
import type { HotelDetails, ReviewReply } from '@/types/hotels';

// Every request of the hotel moderator dashboard. The backend checks the
// Hotel Moderator role and that the hotel is assigned to the caller on each one.
export const moderatorHotelApi = {
  // HTL-01
  myHotel: () => api.get<MyHotel>('/api/hotels/mine'),

  updateHotel: (id: string, body: HotelProfileInput) => api.patch<MyHotel>(`/api/hotels/${id}`, body),

  // HTL-09, HTL-10
  savePolicies: (id: string, body: HotelPoliciesInput) =>
    api.put<MyHotel>(`/api/hotels/${id}/policies`, body),

  // HTL-26: the public hotel page's reviews, so admin-hidden ones are left out (GEN-10)
  listReviews: (hotelId: string, page = 1) =>
    api.get<HotelDetails>(`/api/hotels/${hotelId}`, { query: { page } }),

  createReply: (reviewId: string, comment: string) =>
    api.post<{ reply: ReviewReply }>(`/api/reviews/${reviewId}/reply`, { comment }),

  updateReply: (reviewId: string, comment: string) =>
    api.patch<{ reply: ReviewReply }>(`/api/reviews/${reviewId}/reply`, { comment }),

  // HTL-03 (the backend caps a page at 10)
  listRooms: (hotelId: string, page = 1, limit = 10) =>
    api.get<Paginated<MyRoom>>(`/api/hotels/${hotelId}/rooms`, { query: { page, limit } }),

  createRoom: (hotelId: string, body: CreateRoomInput) =>
    api.post<MyRoom>(`/api/hotels/${hotelId}/rooms`, body),

  // HTL-05
  updateRoom: (hotelId: string, roomId: string, body: UpdateRoomInput) =>
    api.patch<MyRoom>(`/api/hotels/${hotelId}/rooms/${roomId}`, body),

  // HTL-06: confirmed: true is only sent from the dialog's Confirm button
  deleteRoom: (hotelId: string, roomId: string) =>
    api.delete<{ message: string }>(`/api/hotels/${hotelId}/rooms/${roomId}`, { confirmed: true }),

  setRoomActive: (hotelId: string, roomId: string, isActive: boolean) =>
    api.patch<MyRoom>(`/api/hotels/${hotelId}/rooms/${roomId}/status`, { isActive }),

  // HTL-06: preview of what would stop a block, deactivation or deletion
  roomConflicts: (hotelId: string, roomId: string, range?: DateRange) =>
    api.get<RoomConflicts>(`/api/hotels/${hotelId}/rooms/${roomId}/conflicts`, {
      query: range ? { startDate: range.startDate, endDate: range.endDate } : undefined,
    }),

  // HTL-04
  addAvailability: (hotelId: string, roomId: string, range: DateRange) =>
    api.post<MyRoom>(`/api/hotels/${hotelId}/rooms/${roomId}/availability`, range),

  // HTL-05, HTL-06: each list that is sent replaces the stored one
  replaceRanges: (
    hotelId: string,
    roomId: string,
    body: { availability?: DateRange[]; blockedDates?: DateRange[] },
  ) => api.patch<MyRoom>(`/api/hotels/${hotelId}/rooms/${roomId}/availability`, body),

  // HTL-08
  roomStatuses: (hotelId: string, startDate: string, endDate: string, page = 1) =>
    api.get<Paginated<RoomCalendar>>(`/api/hotels/${hotelId}/availability`, {
      query: { startDate, endDate, page, limit: 10 },
    }),

  // HTL-22
  listReservations: (hotelId: string, filters: ReservationFilters = {}) =>
    api.get<Paginated<HotelReservation>>(`/api/hotels/${hotelId}/reservations`, {
      query: {
        status: filters.status || undefined,
        from: filters.from || undefined,
        to: filters.to || undefined,
        page: filters.page ?? 1,
        limit: 10,
      },
    }),
};
