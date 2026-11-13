import { Injectable } from '@nestjs/common';
import { Types } from 'mongoose';
import { BookingType } from '../payments/payments.constants';

// GEN-11: the booking states shared by flight bookings and hotel reservations
export enum BookingLifecycleStatus {
  PENDING_PAYMENT = 'Pending Payment',
  CONFIRMED = 'Confirmed',
  COMPLETED = 'Completed',
  CANCELLED = 'Cancelled',
  EXPIRED = 'Expired',
}

export interface BookingListFilter {
  status?: BookingLifecycleStatus;
  // Trip start date range (hotel check-in, flight departure)
  from?: Date;
  to?: Date;
}

// ACC-17: one row of the admin booking list, the same shape for every booking type
export interface DirectoryBooking {
  type: BookingType;
  bookingId: string;
  reference: string;
  status: string;
  user: unknown; // { _id, name, email }
  startDate: Date;
  endDate: Date | null;
  totalPrice: number;
  currency: string;
  createdAt: Date;
  details: Record<string, unknown>;
}

// Each booking module (hotels now, flights later) implements this and registers itself in
// onModuleInit, the same way as Farah's BookingProviderRegistry for payments.
// That way ACC-12 and ACC-17 work for every booking type without importing the booking modules.
export interface BookingSource {
  // ACC-17: newest first (createdAt descending), skipping `skip` and returning at most `limit`
  list(filter: BookingListFilter, skip: number, limit: number): Promise<{ items: DirectoryBooking[]; total: number }>;
  // ACC-12: Confirmed bookings of this user whose trip has not finished yet
  countUpcomingConfirmed(userId: Types.ObjectId): Promise<number>;
}

@Injectable()
export class BookingDirectory {
  private readonly sources = new Map<BookingType, BookingSource>();

  register(type: BookingType, source: BookingSource) {
    this.sources.set(type, source);
  }

  availableTypes(): BookingType[] {
    return [...this.sources.keys()];
  }

  // ACC-17: one page of bookings of one type, or of every registered type merged by date
  async list(type: BookingType | undefined, filter: BookingListFilter, skip: number, limit: number) {
    if (type) {
      const source = this.sources.get(type);
      return source ? source.list(filter, skip, limit) : { items: [], total: 0 };
    }

    // Each source returns its newest skip+limit bookings; the page is cut from the merged list
    const results = await Promise.all(
      [...this.sources.values()].map((source) => source.list(filter, 0, skip + limit)),
    );
    const merged = results
      .flatMap((result) => result.items)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return {
      items: merged.slice(skip, skip + limit),
      total: results.reduce((sum, result) => sum + result.total, 0),
    };
  }

  // ACC-12: total across every registered booking type
  async countUpcomingConfirmed(userId: Types.ObjectId): Promise<number> {
    const counts = await Promise.all(
      [...this.sources.values()].map((source) => source.countUpcomingConfirmed(userId)),
    );
    return counts.reduce((sum, count) => sum + count, 0);
  }
}