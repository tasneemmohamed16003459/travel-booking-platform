import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { TransportMode } from '../itinerary.constants';

// ITN-16: an INTERCITY transport cost (mode, from-city, to-city, amount, currency, day).
// Stored at the itinerary level (not inside a day) because it connects two
// cities; dayId just says which day it happens on.
@Schema({ _id: true, timestamps: true })
export class TransportCost {
  _id: Types.ObjectId;

  @Prop({ type: String, required: true, enum: Object.values(TransportMode) })
  mode: TransportMode;

  @Prop({ required: true, trim: true, lowercase: true })
  fromCityId: string;

  @Prop({ required: true, trim: true, lowercase: true })
  toCityId: string;

  @Prop({ required: true, min: 0 })
  amount: number;

  @Prop({ required: true, uppercase: true, trim: true })
  currency: string;

  // _id of one of this itinerary's days. Phase 2 (ITN-07) decides what
  // happens to this entry when that day is deleted.
  @Prop({ type: Types.ObjectId, required: true })
  dayId: Types.ObjectId;
}
export const TransportCostSchema = SchemaFactory.createForClass(TransportCost);
