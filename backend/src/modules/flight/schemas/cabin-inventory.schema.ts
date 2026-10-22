import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type CabinInventoryDocument = CabinInventory & Document;

export enum CabinClass {
  ECONOMY = 'ECONOMY',
  PREMIUM_ECONOMY = 'PREMIUM_ECONOMY',
  BUSINESS = 'BUSINESS',
  FIRST = 'FIRST',
}

@Schema({ _id: true })
export class CabinInventory {
  @Prop({ required: true, enum: CabinClass })
  cabinClass: CabinClass;

  @Prop({ required: true, min: 0 })
  totalSeats: number;

  @Prop({ required: true, min: 0 })
  availableSeats: number;

  @Prop({ required: true, min: 0 })
  basePrice: number;

  @Prop({ default: 'USD' })
  currency: string;
}

export const CabinInventorySchema = SchemaFactory.createForClass(CabinInventory);