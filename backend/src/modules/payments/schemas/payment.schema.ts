import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';
import { BookingType } from '../payments.constants';

export type PaymentDocument = Payment & Document;

export enum PaymentStatus {
  PENDING = 'Pending',
  SUCCEEDED = 'Succeeded',
  FAILED = 'Failed',
  CANCELLED = 'Cancelled',
  REFUNDED = 'Refunded',
  PARTIALLY_REFUNDED = 'Partially Refunded',
}

// Statuses in which the payment can still be attempted or retried
export const OPEN_PAYMENT_STATUSES = [PaymentStatus.PENDING, PaymentStatus.FAILED];

// PAY-01. No card details are ever stored: Stripe keeps them, and this record only holds the
// PaymentIntent id (section 6.4).
@Schema({ timestamps: true })
export class Payment {
  @Prop({ type: String, required: true, enum: BookingType })
  bookingType: BookingType;

  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  bookingId: Types.ObjectId;

  @Prop({ required: true })
  bookingReference: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  // PAY-04: always the platform currency
  @Prop({ required: true, uppercase: true })
  currency: string;

  @Prop({ required: true, min: 0 })
  amount: number;

  // The integer amount Stripe charges, such as cents
  @Prop({ required: true, min: 1 })
  amountMinor: number;

  @Prop({ required: true, enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @Prop({ required: true, unique: true })
  stripePaymentIntentId: string;

  @Prop({ default: 0 })
  attempts: number;

  @Prop()
  failureReason?: string;

  @Prop()
  paidAt?: Date;

  // Set after the booking callback finishes, so a webhook can recover an interrupted callback.
  @Prop({ type: Date, default: null })
  bookingProcessedAt: Date | null;

  @Prop({ default: 0 })
  refundedAmountMinor: number;
}

export const PaymentSchema = SchemaFactory.createForClass(Payment);

PaymentSchema.index({ bookingType: 1, bookingId: 1 });
// Only one payment per booking can be in progress at a time
PaymentSchema.index(
  { bookingType: 1, bookingId: 1 },
  { unique: true, partialFilterExpression: { status: PaymentStatus.PENDING }, name: 'one_pending_payment' },
);
