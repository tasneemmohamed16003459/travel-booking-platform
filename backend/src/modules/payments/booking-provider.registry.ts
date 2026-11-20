import { Injectable, NotFoundException } from '@nestjs/common';
import { BookingLifecycleStatus } from '../../common/booking/booking-lifecycle';
import { BookingType } from './payments.constants';

// Providers must apply this predicate to the atomic booking update, not the payment ledger.
export type PendingBookingFilter = Readonly<{
  status: BookingLifecycleStatus.PENDING_PAYMENT;
}>;

// What the payments module needs to know about a booking, in the platform currency
export interface PayableBooking {
  bookingId: string;
  reference: string;
  userId: string;
  amount: number;
  currency: string;
  // True while the booking is Pending Payment
  awaitingPayment: boolean;
  holdExpiresAt?: Date | null;
  policiesAcceptedAt?: Date | null;
  confirmationMessage?: string;
}

// PAY-02: returned by GET /api/bookings/:type/:id/policies
export interface BookingPolicies {
  bookingType: BookingType;
  bookingId: string;
  reference: string;
  amount: number;
  currency: string;
  policies: Record<string, unknown>;
  accepted: boolean;
  acceptedAt: Date | null;
}

// Each booking module (hotels, flights) implements this and registers itself in onModuleInit.
// That way the payments module can serve both without importing either of them.
export interface BookingPaymentProvider {
  getPayableBooking(bookingId: string): Promise<PayableBooking | null>;
  // Both must throw NotFoundException when the booking does not belong to userId
  getPolicies(bookingId: string, userId: string): Promise<BookingPolicies>;
  acceptPolicies(bookingId: string, userId: string): Promise<BookingPolicies>;
  // Called once Stripe has confirmed the money. Must be safe to call twice.
  // Return false if the booking can no longer be confirmed (for example, its hold expired):
  // the payment is then refunded in full.
  // The optional argument preserves existing callers; providers enforce the same default.
  confirmPaidBooking(
    bookingId: string,
    paymentId: string,
    transitionFilter?: PendingBookingFilter,
  ): Promise<boolean>;
}

@Injectable()
export class BookingProviderRegistry {
  private readonly providers = new Map<BookingType, BookingPaymentProvider>();

  register(type: BookingType, provider: BookingPaymentProvider) {
    this.providers.set(type, provider);
  }

  get(type: BookingType): BookingPaymentProvider {
    const provider = this.providers.get(type);
    if (!provider) throw new NotFoundException(`Payments for ${type} bookings are not available yet`);
    return provider;
  }
}
