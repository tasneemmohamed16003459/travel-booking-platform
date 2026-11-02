import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';

export type HotelBookingDocument = HotelBooking & Document;

export enum HotelBookingStatus {
  PENDING_PAYMENT = 'Pending Payment',
  CONFIRMED = 'Confirmed',
  COMPLETED = 'Completed',
  CANCELLED = 'Cancelled',
  EXPIRED = 'Expired',
}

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

  // HTL-05: the agreed price is copied here, so editing a room never changes this reservation
  @Prop({ required: true, min: 0 })
  pricePerNight: number;
}
export const HotelBookingRoomSchema = SchemaFactory.createForClass(HotelBookingRoom);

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

  @Prop({ required: true, enum: HotelBookingStatus, default: HotelBookingStatus.PENDING_PAYMENT })
  status: HotelBookingStatus;
}

export const HotelBookingSchema = SchemaFactory.createForClass(HotelBooking);

HotelBookingSchema.index({ 'rooms.roomId': 1, checkIn: 1, checkOut: 1 });
