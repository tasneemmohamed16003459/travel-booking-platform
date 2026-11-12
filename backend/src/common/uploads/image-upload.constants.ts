// GEN-08: the ONE place the platform's image rules live. Every module that accepts
// images (posts, activities, hotels, airline logos) uses these, so the rules never drift.

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB per image
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png'];

export const MAX_IMAGES_PER_ITEM = 5; // per post, activity or hotel
export const MAX_AIRLINE_LOGOS = 1; // per airline

// Stored on the server's disk, relative to the backend folder (in .gitignore)
export const UPLOAD_ROOT = 'uploads';

// Each feature gets its own folder; the folder is also part of the public URL
export enum UploadFolder {
  ITINERARIES = 'itineraries',
  POSTS = 'posts',
  HOTELS = 'hotels',
  AIRLINES = 'airlines',
}

// Images are served at /api/uploads/<folder>/<filename> (see UploadsController)
export const UPLOAD_URL_PREFIX = '/api/uploads';
