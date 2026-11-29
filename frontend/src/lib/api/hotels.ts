import { api } from './client';
import type {
  HotelDetails,
  HotelReview,
  HotelSearchItem,
  HotelSearchParams,
  Paginated,
} from '@/types/hotels';

type RawList<T> = Partial<Paginated<T>> & { data?: T[] };

function toList<T>(raw?: RawList<T>): Paginated<T> {
  const items = raw?.items ?? raw?.data ?? [];
  return {
    items,
    total: raw?.total ?? items.length,
    page: raw?.page ?? 1,
    limit: raw?.limit,
    totalPages: raw?.totalPages ?? 1,
  };
}

export const hotelsApi = {
  // HTL-11, HTL-12. The backend rejects unknown query keys, so only send what it accepts.
  search: async (params: HotelSearchParams) =>
    toList(
      await api.get<RawList<HotelSearchItem>>('/api/hotels/search', {
        query: { ...params },
      }),
    ),

  // HTL-02, HTL-24. page applies to the reviews list; dates add availableRooms.
  get: async (
    id: string,
    query: { checkIn?: string; checkOut?: string; page?: number } = {},
  ): Promise<HotelDetails> => {
    const raw = await api.get<
      Omit<HotelDetails, 'reviews'> & { reviews?: RawList<HotelReview> }
    >(`/api/hotels/${id}`, { query });
    return { ...raw, reviews: toList(raw?.reviews) };
  },
};
