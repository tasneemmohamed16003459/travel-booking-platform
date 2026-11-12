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

// ---------- Phase 2 ----------

// GEN-08: image upload rules for activity images (ITN-12)
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png'];

// Where uploaded activity images are stored on the server, relative to the backend folder,
// and the public URL prefix they are served from (see PublicItinerariesController)
export const IMAGE_UPLOAD_DIR = 'uploads/itineraries';
export const IMAGE_URL_PREFIX = '/api/itineraries/images';

// Budget categories used in the summary (ITN-14). Intercity transport (ITN-16) is
// reported as its own category, separate from the four day-level ones.
export const INTERCITY_TRANSPORT = 'intercity_transport';

// ITN-18: exchange rates are fetched from FXRatesAPI against this base and cached daily
export const FX_BASE_CURRENCY = 'USD';
export const FX_API_URL = 'https://api.fxratesapi.com/latest';

export const DAY_MS = 24 * 60 * 60 * 1000;
