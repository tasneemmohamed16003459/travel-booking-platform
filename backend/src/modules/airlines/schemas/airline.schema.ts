import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type AirlineDocument = HydratedDocument<Airline>;

@Schema({ _id: false })
export class BaggagePolicy {
  @Prop({ default: 1 }) carryOnPieces: number;
  @Prop({ default: 7 }) carryOnMaxKg: number;
  @Prop({ default: 1 }) freeCheckedPieces: number;
  @Prop({ default: 23 }) freeCheckedMaxKg: number;
  @Prop({ default: 0 }) extraBagFee: number;
  @Prop({ default: 2, min: 0 }) maxExtraBags: number;
  @Prop({ default: 0 }) overweightFeePerKg: number;
  @Prop({ default: 'USD' }) currency: string;
}

@Schema({ _id: false })
export class CancellationTier {
  // FLT-09: "cancel at least X days before departure"
  @Prop({ required: true, min: 0 }) daysBeforeDeparture: number;
  @Prop({ required: true, min: 0, max: 100 }) refundPercent: number;
}

@Schema({ _id: false })
export class CancellationPolicy {
  @Prop({ type: [CancellationTier], default: [] }) tiers: CancellationTier[];
  @Prop({ default: false }) nonRefundable: boolean;
}

@Schema({ timestamps: true })
export class Airline {
  @Prop({ required: true, trim: true }) name: string;
  @Prop({ required: true, unique: true, uppercase: true, minlength: 2, maxlength: 3 })
  iataCode: string;
  @Prop() description?: string;
  @Prop() logoUrl?: string;
  @Prop({ required: true }) contactEmail: string;
  @Prop() contactPhone?: string;
  @Prop() country?: string;
  @Prop({ enum: ['active', 'inactive'], default: 'active' }) status: string;
  @Prop({ type: BaggagePolicy, default: () => ({}) }) baggagePolicy: BaggagePolicy;
  @Prop({ type: CancellationPolicy, default: () => ({ tiers: [] }) })
  cancellationPolicy: CancellationPolicy;
}

export const AirlineSchema = SchemaFactory.createForClass(Airline);