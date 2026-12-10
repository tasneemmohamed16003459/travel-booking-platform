export interface HotelCancellationTier {
  daysBeforeCheckIn: number;
  refundPercentage: number;
}

export interface HotelBase {
  _id: string;
  name: string;
  address: string;
  cityId: string;
  countryCode: string;
  description: string;
  photos?: string[];
  starClass: number;
  amenities?: string[];
  checkInTime?: string;
  checkOutTime?: string;
  cancellationPolicy?: HotelCancellationTier[];
  averageRating: number | null;
  reviewCount: number;
}

// One row of GET /api/hotels/search (HTL-11, HTL-12)
export interface HotelSearchItem extends HotelBase {
  lowestPricePerNight: number;
  availableRoomCount: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit?: number;
  totalPages: number;
}

export interface HotelRoom {
  _id: string;
  roomNumber: string;
  type: string;
  beds: number;
  maxOccupancy: number;
  pricePerNight: number;
}

// HTL-26: the hotel's public answer to a review
export interface ReviewReply {
  comment: string;
  createdAt: string;
  editedAt?: string;
}

export interface HotelReview {
  _id: string;
  rating: number;
  comment?: string;
  createdAt?: string;
  userId?: { _id?: string; name?: string } | string;
  reply?: ReviewReply;
}

// GET /api/hotels/:id (HTL-02). availableRooms is only sent when checkIn and checkOut are.
export interface HotelDetails extends HotelBase {
  reviews: Paginated<HotelReview>;
  availableRooms?: HotelRoom[];
}

export interface HotelSearchParams {
  cityId: string;
  checkIn: string;
  checkOut: string;
  guests: number | string;
  minPrice?: number | string;
  maxPrice?: number | string;
  minRating?: number | string;
  sortBy?: string;
  sortOrder?: string;
  page?: number;
}
