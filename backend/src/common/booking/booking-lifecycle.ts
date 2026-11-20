import { ConflictException } from '@nestjs/common';

// GEN-11: one vocabulary and one transition graph for flights, hotels and admin filters.
export enum BookingLifecycleStatus {
  PENDING_PAYMENT = 'Pending Payment',
  CONFIRMED = 'Confirmed',
  COMPLETED = 'Completed',
  CANCELLED = 'Cancelled',
  EXPIRED = 'Expired',
}

const NEXT_STATUSES: Readonly<
  Record<BookingLifecycleStatus, readonly BookingLifecycleStatus[]>
> = {
  [BookingLifecycleStatus.PENDING_PAYMENT]: [
    BookingLifecycleStatus.CONFIRMED,
    BookingLifecycleStatus.EXPIRED,
  ],
  [BookingLifecycleStatus.CONFIRMED]: [
    BookingLifecycleStatus.COMPLETED,
    BookingLifecycleStatus.CANCELLED,
  ],
  [BookingLifecycleStatus.COMPLETED]: [],
  [BookingLifecycleStatus.CANCELLED]: [],
  [BookingLifecycleStatus.EXPIRED]: [],
};

// Use this source-state predicate in the atomic database update, not just in an
// earlier read: payment, expiry and cancellation may arrive on different servers.
export function bookingTransitionFilter<From extends BookingLifecycleStatus>(
  from: From,
  to: BookingLifecycleStatus,
) {
  if (!NEXT_STATUSES[from]?.includes(to)) {
    throw new ConflictException(
      `Booking cannot transition from ${from} to ${to}`,
    );
  }
  return { status: from };
}
