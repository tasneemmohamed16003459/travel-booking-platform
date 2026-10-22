import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { CabinInventory, CabinInventorySchema } from './cabin-inventory.schema';

export type FlightDocument = Flight & Document;

export enum FlightStatus {
  SCHEDULED = 'SCHEDULED',
  DELAYED = 'DELAYED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

@Schema({ timestamps: true })
export class Flight {
  @Prop({ required: true, unique: true })
  flightNumber: string;

  @Prop({ type: Types.ObjectId, ref: 'Airline', required: true })
  airlineId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Airport', required: true })
  departureAirportId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Airport', required: true })
  arrivalAirportId: Types.ObjectId;

  @Prop({ required: true })
  departureTime: Date;

  @Prop({ required: true })
  arrivalTime: Date;

  @Prop({ type: [CabinInventorySchema], required: true, default: [] })
  cabins: CabinInventory[];

  @Prop({ required: true, enum: FlightStatus, default: FlightStatus.SCHEDULED })
  status: FlightStatus;
}

export const FlightSchema = SchemaFactory.createForClass(Flight);