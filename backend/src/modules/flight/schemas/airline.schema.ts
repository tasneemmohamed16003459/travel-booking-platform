import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type AirlineDocument = Airline & Document;

@Schema({ _id: false })
export class BaggagePolicy {
  @Prop({ required: true, default: 7 })
  cabinBaggageAllowanceKg: number;

  @Prop({ required: true, default: 23 })
  checkedBaggageAllowanceKg: number;

  @Prop({ required: true, default: 0 })
  extraBaggageFeePerKg: number;

  @Prop({ default: 32 })
  maxWeightPerBagKg: number;
}
export const BaggagePolicySchema = SchemaFactory.createForClass(BaggagePolicy);

@Schema({ _id: false })
export class CancellationTier {
  @Prop({ required: true })
  hoursBeforeDeparture: number;

  @Prop({ required: true, min: 0, max: 100 })
  refundPercentage: number;

  @Prop({ default: 0 })
  cancellationFee: number;
}
export const CancellationTierSchema = SchemaFactory.createForClass(CancellationTier);

@Schema({ timestamps: true })
export class Airline {
  @Prop({ required: true, unique: true })
  code: string;

  @Prop({ required: true })
  name: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  moderatorId: Types.ObjectId;

  @Prop({ type: BaggagePolicySchema, required: true, default: {} })
  baggagePolicy: BaggagePolicy;

  @Prop({ type: [CancellationTierSchema], default: [] })
  cancellationPolicy: CancellationTier[];
}

export const AirlineSchema = SchemaFactory.createForClass(Airline);