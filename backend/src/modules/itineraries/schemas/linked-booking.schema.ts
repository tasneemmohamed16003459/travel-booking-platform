import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import { BookingType } from '../../payments/payments.constants';

// ITN-27: one of the owner's flight or hotel bookings, linked to a day of the itinerary.
// Only the link is stored. The price, dates and status are read from the booking itself, so
// a cancelled booking stops counting in the budget at once.
@Schema({ _id: true })
export class LinkedBooking {
  _id: Types.ObjectId;

  // _id of one of this itinerary's days
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  dayId: Types.ObjectId;

  @Prop({ type: String, required: true, enum: Object.values(BookingType) })
  bookingType: BookingType;

  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  bookingId: Types.ObjectId;
}
export const LinkedBookingSchema = SchemaFactory.createForClass(LinkedBooking);
