// Shared enums + limits for the Itineraries module (ITN-01, ITN-05, ITN-10, ITN-14, ITN-16).
// Keeping them in ONE file means the schemas and the DTOs can never disagree.

export enum ItineraryVisibility {
  PRIVATE = 'private', // ITN-01: private by default
  PUBLIC = 'public',   // ITN-20 (Phase 2 endpoint, but the field lives in the schema now)
}

// ITN-14: the four budget categories
export enum BudgetCategory {
  FOOD = 'food',
  ACCOMMODATION = 'accommodation',
  LOCAL_TRANSPORT = 'local_transport', // "in-city transport"
  ACTIVITIES = 'activities',
}

// ITN-16: intercity transport modes
export enum TransportMode {
  FLIGHT = 'flight',
  TRAIN = 'train',
  BUS = 'bus',
  CAR = 'car',
  FERRY = 'ferry',
  OTHER = 'other',
}

export const ITINERARY_TITLE_MAX = 100;   // ITN-01
export const ITINERARY_MAX_DAYS = 60;     // ITN-05
export const ACTIVITY_MAX_IMAGES = 5;     // GEN-08 (used by ITN-12 in Phase 2)

// "HH:mm" 24-hour time, e.g. 09:30 or 18:05 (ITN-10 optional activity time)
export const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
