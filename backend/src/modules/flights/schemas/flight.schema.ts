import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type FlightDocument = HydratedDocument<Flight>;

export enum FlightStatus {
  SCHEDULED = 'scheduled',
  DELAYED = 'delayed',
  CANCELLED = 'cancelled',
  DEPARTED = 'departed',
  COMPLETED = 'completed',
}

@Schema({ timestamps: true })
export class Flight {
  @Prop({ type: Types.ObjectId, ref: 'Airline', required: true, index: true })
  airline: Types.ObjectId;

  @Prop({ required: true, uppercase: true, trim: true })
  flightNumber: string;

  @Prop({ type: Types.ObjectId, ref: 'Airport', required: true })
  origin: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Airport', required: true })
  destination: Types.ObjectId;

  // Stored in UTC. Convert to local time with the airport's timezone (GEN-06).
  @Prop({ required: true })
  departureTime: Date;

  @Prop({ required: true })
  arrivalTime: Date;

  @Prop({ enum: FlightStatus, default: FlightStatus.SCHEDULED })
  status: FlightStatus;

  @Prop()
  cancellationReason?: string;

  @Prop()
  cancelledAt?: Date;
}

export const FlightSchema = SchemaFactory.createForClass(Flight);

// Speeds up flight search (route + date)
FlightSchema.index({ origin: 1, destination: 1, departureTime: 1 });
// The same flight number can't be created twice for the same departure
FlightSchema.index(
  { airline: 1, flightNumber: 1, departureTime: 1 },
  { unique: true },
);