// HTL-18: how long an unpaid booking holds its rooms.
export const HOTEL_HOLD_MINUTES = 10;

// How often expired holds are released and finished stays are marked Completed
export const HOLD_SWEEP_INTERVAL_MS = 30 * 1000;

// Limits that keep one request from reserving a huge number of room-nights
export const MAX_STAY_NIGHTS = 30;
export const MAX_ROOMS_PER_BOOKING = 5;
