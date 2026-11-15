import { ConflictException } from '@nestjs/common';
import {
  BookingLifecycleStatus as Status,
  bookingTransitionFilter,
} from './booking-lifecycle';

const allowed = new Set([
  'Pending Payment -> Confirmed',
  'Pending Payment -> Expired',
  'Confirmed -> Completed',
  'Confirmed -> Cancelled',
]);

describe('GEN-11 booking transition graph', () => {
  it.each(
    Object.values(Status).flatMap((from) =>
      Object.values(Status).map((to) => [from, to] as const),
    ),
  )('%s -> %s follows the official lifecycle', (from, to) => {
    if (allowed.has(`${from} -> ${to}`))
      expect(bookingTransitionFilter(from, to)).toEqual({ status: from });
    else
      expect(() => bookingTransitionFilter(from, to)).toThrow(
        ConflictException,
      );
  });
});
