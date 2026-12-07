import { api } from './client';
import type { HotelBase, Paginated } from '@/types/hotels';
import type { PublicItinerarySummary } from '@/types/itineraries';

// BON-02: backend/src/modules/favourites
export type FavouriteType = 'hotel' | 'itinerary';

export type FavouriteItem =
  | {
      type: 'hotel';
      savedAt: string;
      item: Pick<HotelBase, '_id' | 'name' | 'cityId' | 'countryCode' | 'starClass' | 'photos'>;
    }
  | {
      type: 'itinerary';
      savedAt: string;
      item: Pick<PublicItinerarySummary, '_id' | 'title' | 'countries' | 'startDate' | 'dayCount' | 'author'>;
    };

const base = '/api/users/me/favourites';

export const favouritesApi = {
  list: (type: FavouriteType, page = 1) => api.get<Paginated<FavouriteItem>>(base, { query: { type, page } }),
  ids: () => api.get<Record<FavouriteType, string[]>>(`${base}/ids`),
  add: (type: FavouriteType, id: string) => api.post<unknown>(base, { type, id }),
  remove: (type: FavouriteType, id: string) => api.delete<unknown>(`${base}/${type}/${id}`),
};
