import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';
import { BookingType } from '../payments.constants';

export type RefundDocument = Refund & Document;

export enum RefundStatus {
  PENDING = 'Pending',
  REFUNDED = 'Refunded',
  FAILED = 'Failed',
}

// PAY-03
@Schema({ timestamps: true })
export class Refund {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Payment', required: true })
  paymentId: Types.ObjectId;

  @Prop({ type: String, required: true, enum: BookingType })
  bookingType: BookingType;

  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  bookingId: Types.ObjectId;

  @Prop({ required: true })
  bookingReference: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  // PAY-04: same currency as the payment, which is the platform currency
  @Prop({ required: true, uppercase: true })
  currency: string;

  @Prop({ required: true, min: 0 })
  amount: number;

  @Prop({ required: true, min: 0 })
  amountMinor: number;

  // The share of the payment refunded under the policy that applied
  @Prop({ required: true, min: 0, max: 100 })
  percentage: number;

  @Prop({ required: true })
  reason: string;

  @Prop({ required: true, enum: RefundStatus, default: RefundStatus.PENDING })
  status: RefundStatus;

  @Prop()
  stripeRefundId?: string;

  @Prop()
  failureReason?: string;
}

export const RefundSchema = SchemaFactory.createForClass(Refund);

// A booking is refunded at most once, so a double cancel can never pay out twice
RefundSchema.index({ bookingType: 1, bookingId: 1 }, { unique: true });
RefundSchema.index({ stripeRefundId: 1 }, { sparse: true });
