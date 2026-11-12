import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type FlightBookingDocument = HydratedDocument<FlightBooking>;

export enum FlightBookingStatus {
  HELD = 'held',
  CONFIRMED = 'confirmed',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
}

export enum PassengerType {
  ADULT = 'adult',
  CHILD = 'child',
  INFANT = 'infant',
}

@Schema({ _id: false })
export class BookingPassenger {
  @Prop({ required: true, trim: true }) name: string;
  @Prop({ required: true, enum: PassengerType }) type: PassengerType;
  @Prop() dateOfBirth?: Date;
  @Prop() passportNumber?: string;
  @Prop({ default: 0, min: 0 }) extraBags: number;
}

// PLACEHOLDER (FLT-29): minimal shape taken from the project description, so the
// passenger export can be built and tested before the flight booking module (FLT-19 to FLT-26)
// exists. Replace it with that module's schema when it is merged; the export reads
// only the fields below, in flights.service.ts (findConfirmedBookings).
@Schema({ timestamps: true, collection: 'flightbookings' })
export class FlightBooking {
  @Prop({ type: Types.ObjectId, ref: 'Flight', required: true, index: true })
  flight: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  user: Types.ObjectId;

  @Prop({ required: true, unique: true })
  bookingReference: string;

  @Prop({ required: true, enum: FlightBookingStatus, default: FlightBookingStatus.HELD })
  status: FlightBookingStatus;

  @Prop({ required: true, enum: ['economy', 'premium_economy', 'business', 'first'] })
  cabinClass: string;

  @Prop({ type: [BookingPassenger], default: [] })
  passengers: BookingPassenger[];
}

export const FlightBookingSchema = SchemaFactory.createForClass(FlightBooking);
FlightBookingSchema.index({ flight: 1, status: 1 });