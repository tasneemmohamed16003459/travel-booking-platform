import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ExchangeRateDocument = HydratedDocument<ExchangeRate>;

// ITN-18: the cached exchange rates. There is one document per base currency, overwritten
// at most once per day. If FXRatesAPI is down, the last saved rates are used instead.
@Schema({ timestamps: true })
export class ExchangeRate {
  @Prop({ required: true, unique: true, uppercase: true })
  base: string;

  // currency code -> how many units of that currency equal 1 unit of base
  @Prop({ type: Map, of: Number, required: true })
  rates: Map<string, number>;

  // The date the provider says the rates are from (shown to the user as "rate date")
  @Prop({ required: true })
  rateDate: Date;

  // When WE last fetched them; used for the "once per day" rule
  @Prop({ required: true })
  fetchedAt: Date;
}

export const ExchangeRateSchema = SchemaFactory.createForClass(ExchangeRate);
