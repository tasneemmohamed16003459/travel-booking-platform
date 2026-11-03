import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CabinInventoryDocument = HydratedDocument<CabinInventory>;

export enum CabinClass {
  ECONOMY = 'economy',
  PREMIUM_ECONOMY = 'premium_economy',
  BUSINESS = 'business',
  FIRST = 'first',
}

@Schema({ timestamps: true })
export class CabinInventory {
  @Prop({ type: Types.ObjectId, ref: 'Flight', required: true, index: true })
  flight: Types.ObjectId;

  @Prop({ required: true, enum: CabinClass })
  cabinClass: CabinClass;

  @Prop({ required: true, min: 1 })
  totalSeats: number;

  // Valen's holds decrement this atomically with findOneAndUpdate + $gte.
  // Set to totalSeats on creation; never accept it from the client.
  @Prop({ required: true, min: 0 })
  availableSeats: number;

  @Prop({ required: true, min: 0 })
  adultPrice: number;

  @Prop({ min: 0 })
  childPrice?: number;

  @Prop({ min: 0 })
  infantPrice?: number;

  @Prop({ default: 'USD' })
  currency: string;
}

export const CabinInventorySchema = SchemaFactory.createForClass(CabinInventory);

// One document per cabin class per flight
CabinInventorySchema.index({ flight: 1, cabinClass: 1 }, { unique: true });