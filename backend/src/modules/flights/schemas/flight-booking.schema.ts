import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongoSchema, Types } from 'mongoose';
import { BaggagePolicy, CancellationPolicy } from '../../airlines/schemas/airline.schema';
import { CabinClass } from './cabin-inventory.schema';
import { BookingLifecycleStatus as FlightBookingStatus } from '../../../common/booking/booking-lifecycle';
export { BookingLifecycleStatus as FlightBookingStatus } from '../../../common/booking/booking-lifecycle';

export type FlightBookingDocument = HydratedDocument<FlightBooking>;

export enum PassengerType {
  ADULT = 'adult',
  CHILD = 'child',
  INFANT = 'infant',
}

@Schema({ _id: false })
export class BookingPassenger {
  @Prop({ required: true, trim: true }) name: string;
  @Prop({ required: true, enum: PassengerType }) type: PassengerType;
  @Prop({ required: true }) dateOfBirth: Date;
  @Prop({ required: true, trim: true }) passportNumber: string;
  @Prop({ default: 0, min: 0 }) extraBags: number;
  @Prop({ type: [Number], default: [] }) extraBagWeights: number[];
}

@Schema({ _id: false })
export class BookingAirport {
  @Prop({ required: true }) iataCode: string;
  @Prop({ required: true }) name: string;
  @Prop({ required: true }) timezone: string;
}

@Schema({ _id: false })
export class FlightBookingSegment {
  @Prop({ type: Types.ObjectId, ref: 'Flight', required: true }) flight: Types.ObjectId;
  @Prop({ type: Types.ObjectId, ref: 'Airline', required: true }) airline: Types.ObjectId;
  @Prop({ type: Types.ObjectId, ref: 'CabinInventory', required: true }) cabin: Types.ObjectId;
  @Prop({ required: true }) airlineName: string;
  @Prop({ required: true }) flightNumber: string;
  @Prop({ type: String, enum: CabinClass, required: true }) cabinClass: CabinClass;
  @Prop({ type: BookingAirport, required: true }) origin: BookingAirport;
  @Prop({ type: BookingAirport, required: true }) destination: BookingAirport;
  @Prop({ required: true }) departureTime: Date;
  @Prop({ required: true }) arrivalTime: Date;
  @Prop({ required: true }) adultPrice: number;
  @Prop({ required: true }) infantPrice: number;
  @Prop({ required: true }) fareTotal: number;
  @Prop({ required: true }) baggageTotal: number;
  @Prop({ required: true }) totalPrice: number;
  @Prop({ type: BaggagePolicy, required: true }) baggagePolicy: BaggagePolicy;
  @Prop({ type: CancellationPolicy, required: true }) cancellationPolicy: CancellationPolicy;
}

// GEN-11 lifecycle; bounded passenger/segment snapshots preserve the agreed prices and policies.
@Schema({ timestamps: true, collection: 'flightbookings' })
export class FlightBooking {
  @Prop({ type: Types.ObjectId, ref: 'Flight', required: true, index: true })
  flight: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  user: Types.ObjectId;

  @Prop({ required: true, unique: true })
  bookingReference: string;

  @Prop({ type: String, required: true, enum: FlightBookingStatus, default: FlightBookingStatus.PENDING_PAYMENT })
  status: FlightBookingStatus;

  @Prop({ required: true, enum: ['economy', 'premium_economy', 'business', 'first'] })
  cabinClass: string;

  @Prop({ type: [BookingPassenger], default: [] })
  passengers: BookingPassenger[];

  @Prop({ type: [FlightBookingSegment], required: true }) segments: FlightBookingSegment[];
  @Prop({ required: true, min: 1 }) seats: number;
  @Prop({ required: true, min: 0 }) totalPrice: number;
  @Prop({ required: true }) currency: string;
  @Prop({ required: true }) departureTime: Date;
  @Prop({ required: true }) arrivalTime: Date;
  @Prop({ type: Date, default: null }) holdExpiresAt: Date | null;
  @Prop({ type: Date, default: null }) policiesAcceptedAt: Date | null;
  @Prop({ type: MongoSchema.Types.ObjectId, ref: 'Payment' }) paymentId?: Types.ObjectId;
  @Prop() confirmedAt?: Date;
  @Prop() completedAt?: Date;
  @Prop() cancelledAt?: Date;
  @Prop() refundPercentage?: number;
  @Prop() cancellationReason?: string;
  // Retry external Stripe work after committing the inventory transaction.
  @Prop({ default: false }) paymentCleanupPending: boolean;
  @Prop({ default: false }) refundPending: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const FlightBookingSchema = SchemaFactory.createForClass(FlightBooking);
FlightBookingSchema.index({ flight: 1, status: 1 });
FlightBookingSchema.index({ 'segments.flight': 1, status: 1 });
FlightBookingSchema.index({ user: 1, status: 1, departureTime: 1 });
FlightBookingSchema.index({ status: 1, holdExpiresAt: 1 });
