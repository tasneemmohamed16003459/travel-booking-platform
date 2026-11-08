import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';

export type HotelRoomNightDocument = HotelRoomNight & Document;

// HTL-18: one document per room per night that a Pending Payment or Confirmed booking holds.
// The unique index makes MongoDB itself reject a second booking of the same room-night,
// even when two guests send their requests at the same moment.
@Schema({ timestamps: true })
export class HotelRoomNight {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Room', required: true })
  roomId: Types.ObjectId;

  // UTC midnight of the night
  @Prop({ required: true })
  night: Date;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'HotelBooking', required: true })
  bookingId: Types.ObjectId;
}

export const HotelRoomNightSchema = SchemaFactory.createForClass(HotelRoomNight);

HotelRoomNightSchema.index({ roomId: 1, night: 1 }, { unique: true });
HotelRoomNightSchema.index({ bookingId: 1 });
