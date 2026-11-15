import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';
import { HotelCancellationTier, HotelCancellationTierSchema } from './hotel.schema';
import { BookingLifecycleStatus as HotelBookingStatus } from '../../../common/booking/booking-lifecycle';
export { BookingLifecycleStatus as HotelBookingStatus } from '../../../common/booking/booking-lifecycle';

export type HotelBookingDocument = HotelBooking & Document;

// HTL-06: these reservations hold the room, so blocking or deactivating over them is rejected
export const ACTIVE_BOOKING_STATUSES = [
  HotelBookingStatus.PENDING_PAYMENT,
  HotelBookingStatus.CONFIRMED,
];

// HTL-08: these show as Booked. Completed is included so past dates stay accurate.
export const OCCUPYING_BOOKING_STATUSES = [
  ...ACTIVE_BOOKING_STATUSES,
  HotelBookingStatus.COMPLETED,
];

@Schema({ _id: false })
export class HotelBookingRoom {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Room', required: true })
  roomId: Types.ObjectId;

  // HTL-16: guest allocation is fixed for each room in the reservation
  @Prop({ required: true, min: 0 })
  adults: number;

  @Prop({ type: [Number], default: [] })
  childrenAges: number[];

  // HTL-05: the agreed price is copied here, so editing a room never changes this reservation
  @Prop({ required: true, min: 0 })
  pricePerNight: number;
}
export const HotelBookingRoomSchema = SchemaFactory.createForClass(HotelBookingRoom);

// PAY-02: the hotel's policies as they were when the booking was made. Later policy edits
// by the moderator do not change what this guest accepted or how their refund is calculated.
@Schema({ _id: false })
export class HotelBookingPolicySnapshot {
  @Prop({ required: true })
  checkInTime: string;

  @Prop({ required: true })
  checkOutTime: string;

  @Prop({ type: [HotelCancellationTierSchema], default: [] })
  cancellationPolicy: HotelCancellationTier[];
}
export const HotelBookingPolicySnapshotSchema = SchemaFactory.createForClass(
  HotelBookingPolicySnapshot,
);

// Read by the room rules (HTL-05, HTL-06, HTL-08, HTL-11). Written by the booking flow (HTL-16).
// One booking can hold several rooms of the same hotel for the same stay.
@Schema({ timestamps: true })
export class HotelBooking {
  @Prop({ required: true, unique: true })
  reference: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Hotel', required: true })
  hotelId: Types.ObjectId;

  @Prop({ type: [HotelBookingRoomSchema], required: true })
  rooms: HotelBookingRoom[];

  // Stay covers checkIn up to, but not including, checkOut, like Room.availability
  @Prop({ required: true })
  checkIn: Date;

  @Prop({ required: true })
  checkOut: Date;

  @Prop({ type: String, required: true, enum: HotelBookingStatus, default: HotelBookingStatus.PENDING_PAYMENT })
  status: HotelBookingStatus;

  // The fields below are written by the booking flow (HTL-16 to HTL-21, PAY-01 to PAY-04)

  @Prop({ required: true, min: 1 })
  guests: number;

  @Prop({ required: true, min: 1 })
  nights: number;

  // PAY-04: fixed when the booking is made, in the single platform currency
  @Prop({ required: true, min: 0 })
  totalPrice: number;

  @Prop({ required: true, uppercase: true })
  currency: string;

  // HTL-18: a Pending Payment booking holds its rooms only until this time
  @Prop({ type: Date, default: null })
  holdExpiresAt: Date | null;

  @Prop({ type: HotelBookingPolicySnapshotSchema, required: true })
  policySnapshot: HotelBookingPolicySnapshot;

  // PAY-02: when the guest accepted the policies. Payment is refused until this is set.
  @Prop({ type: Date, default: null })
  policiesAcceptedAt: Date | null;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Payment' })
  paymentId?: Types.ObjectId;

  @Prop()
  confirmedAt?: Date;

  @Prop()
  completedAt?: Date;

  @Prop()
  cancelledAt?: Date;

  // HTL-21: the refund tier that applied when the guest cancelled
  @Prop({ min: 0, max: 100 })
  refundPercentage?: number;
}

export const HotelBookingSchema = SchemaFactory.createForClass(HotelBooking);

HotelBookingSchema.index({ 'rooms.roomId': 1, checkIn: 1, checkOut: 1 });
// HTL-18: lets the clean-up job find holds whose time has run out
HotelBookingSchema.index({ status: 1, holdExpiresAt: 1 });
// HTL-20, HTL-22
HotelBookingSchema.index({ userId: 1, createdAt: -1 });
HotelBookingSchema.index({ hotelId: 1, checkIn: 1 });
